import { NextResponse } from "next/server";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { MessageAttachment } from "@/types";

const INSERT_BATCH_SIZE = 500;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isMessageAttachment(value: unknown): value is MessageAttachment {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.path === "string" &&
    typeof value.type === "string" &&
    typeof value.size === "number" &&
    (value.url === undefined || typeof value.url === "string")
  );
}

function isSerializedAttachments(value: unknown): value is string | null {
  if (value === null || value === undefined) return true;
  if (typeof value !== "string") return false;

  try {
    const attachments: unknown = JSON.parse(value);
    return (
      Array.isArray(attachments) &&
      attachments.every(isMessageAttachment)
    );
  } catch {
    return false;
  }
}

function parseAttachmentPaths(value: string | null) {
  if (!value) return [];

  try {
    const attachments: unknown = JSON.parse(value);
    if (!Array.isArray(attachments)) return [];
    return attachments
      .filter(isMessageAttachment)
      .map((attachment) => attachment.path)
      .filter((path) => !/^https?:\/\//i.test(path));
  } catch {
    return [];
  }
}

async function ensureReadRowsForUser(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
  messageIds: string[]
) {
  if (messageIds.length === 0) return;

  const { data: existingRows, error: existingError } = await admin
    .from("MessageRead")
    .select("message_id")
    .eq("user_id", userId)
    .in("message_id", messageIds);

  if (existingError) throw existingError;

  const existingIds = new Set(
    (existingRows ?? []).map((row) => row.message_id)
  );
  const missingIds = messageIds.filter((messageId) => !existingIds.has(messageId));

  for (let offset = 0; offset < missingIds.length; offset += INSERT_BATCH_SIZE) {
    const rows = missingIds
      .slice(offset, offset + INSERT_BATCH_SIZE)
      .map((message_id) => ({ message_id, user_id: userId, is_read: false }));
    const { error } = await admin
      .from("MessageRead")
      .upsert(rows, {
        onConflict: "message_id,user_id",
        ignoreDuplicates: true,
      });
    if (error) throw error;
  }
}

async function getAllAuthUserIds(
  admin: ReturnType<typeof createSupabaseAdminClient>
) {
  const userIds: string[] = [];

  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error) throw error;
    userIds.push(...data.users.map((authUser) => authUser.id));
    if (data.users.length < 1000) break;
  }

  return userIds;
}

async function ensureReadRowsForAllUsers(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  messageId: string
) {
  const userIds = await getAllAuthUserIds(admin);

  for (let offset = 0; offset < userIds.length; offset += INSERT_BATCH_SIZE) {
    const rows = userIds
      .slice(offset, offset + INSERT_BATCH_SIZE)
      .map((user_id) => ({ message_id: messageId, user_id, is_read: false }));
    if (rows.length === 0) continue;

    const { error } = await admin
      .from("MessageRead")
      .upsert(rows, {
        onConflict: "message_id,user_id",
        ignoreDuplicates: true,
      });
    if (error) throw error;
  }
}

async function removeUploadedAttachments(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  files: string | null,
  documents: string | null
) {
  const filePaths = parseAttachmentPaths(files);
  const documentPaths = parseAttachmentPaths(documents);
  const cleanup = await Promise.all([
    ...(filePaths.length
      ? [admin.storage.from("files").remove(filePaths)]
      : []),
    ...(documentPaths.length
      ? [admin.storage.from("docu").remove(documentPaths)]
      : []),
  ]);
  cleanup.forEach(({ error }) => {
    if (error) {
      console.error("Unable to clean up uploaded announcement files.", error);
    }
  });
}

async function getAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    return {
      user: null,
      response: NextResponse.json({ error: error.message }, { status: 500 }),
    };
  }

  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Sign in to view announcements." },
        { status: 401 }
      ),
    };
  }

  return { user, response: null };
}

export async function GET(request: Request) {
  const { user, response } = await getAuthenticatedUser();
  if (response) return response;
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to view announcements." },
      { status: 401 }
    );
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Inbox setup is incomplete.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const { data: messageRows, error: messagesError } = await admin
    .from("messages")
    .select("id, sender_id, context, files, documents, created_at")
    .eq("sender_id", ADMIN_USER_ID)
    .order("created_at", { ascending: false });

  if (messagesError) {
    console.error("Unable to load broadcast messages.", messagesError);
    return NextResponse.json(
      { error: messagesError.message },
      { status: 500 }
    );
  }

  const messageIds = (messageRows ?? []).map((message) => message.id);
  try {
    await ensureReadRowsForUser(admin, user.id, messageIds);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to initialize inbox.";
    console.error("Unable to create the user's announcement receipts.", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }

  if (new URL(request.url).searchParams.get("unreadCount") === "true") {
    if (messageIds.length === 0) {
      return NextResponse.json({ unreadCount: 0 });
    }

    const { count, error } = await admin
      .from("MessageRead")
      .select("message_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false)
      .in("message_id", messageIds);

    if (error) {
      console.error("Unable to count unread message receipts.", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ unreadCount: count ?? 0 });
  }

  if (messageIds.length === 0) {
    return NextResponse.json({ messages: [] });
  }

  const { data: readRows, error: readsError } = await admin
    .from("MessageRead")
    .select("message_id, is_read")
    .eq("user_id", user.id)
    .in("message_id", messageIds);

  if (readsError) {
    console.error("Unable to load the user's message read states.", readsError);
    return NextResponse.json({ error: readsError.message }, { status: 500 });
  }

  const readStateByMessageId = new Map(
    (readRows ?? []).map((row) => [row.message_id, row.is_read])
  );
  const messages = (messageRows ?? []).map((message) => ({
    ...message,
    is_read: readStateByMessageId.get(message.id) ?? false,
  }));

  return NextResponse.json({ messages });
}

export async function PATCH(request: Request) {
  const { user, response } = await getAuthenticatedUser();
  if (response) return response;
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to mark announcements as read." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The read-status request was invalid." },
      { status: 400 }
    );
  }

  if (
    !isRecord(body) ||
    !("ids" in body) ||
    !isStringArray(body.ids) ||
    body.ids.length === 0
  ) {
    return NextResponse.json(
      { error: "Select at least one announcement to mark as read." },
      { status: 400 }
    );
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Inbox setup is incomplete.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const ids = Array.from(new Set(body.ids));
  const { data: messageRows, error: messagesError } = await admin
    .from("messages")
    .select("id")
    .eq("sender_id", ADMIN_USER_ID)
    .in("id", ids);

  if (messagesError) {
    console.error("Unable to verify announcements before marking read.", messagesError);
    return NextResponse.json({ error: messagesError.message }, { status: 500 });
  }

  const validIds = (messageRows ?? []).map((message) => message.id);
  if (validIds.length === 0) {
    return NextResponse.json(
      { error: "No matching announcements were found." },
      { status: 404 }
    );
  }

  try {
    await ensureReadRowsForUser(admin, user.id, validIds);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to initialize inbox.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const { error } = await admin
    .from("MessageRead")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .in("message_id", validIds);

  if (error) {
    console.error("Unable to mark the user's announcements as read.", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ read: true });
}

export async function POST(request: Request) {
  const { user, response } = await getAuthenticatedUser();
  if (response) return response;
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to publish announcements." },
      { status: 401 }
    );
  }

  if (user.id !== ADMIN_USER_ID) {
    return NextResponse.json(
      { error: "You are not authorized to publish announcements." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The announcement request was invalid." },
      { status: 400 }
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "The announcement request was invalid." },
      { status: 400 }
    );
  }

  const context = body.context;
  const files = body.files ?? null;
  const documents = body.documents ?? null;

  if (
    (context !== null && context !== undefined && typeof context !== "string") ||
    !isSerializedAttachments(files) ||
    !isSerializedAttachments(documents) ||
    (!(typeof context === "string" && context.trim()) &&
      !containsSerializedAttachments(files) &&
      !containsSerializedAttachments(documents))
  ) {
    return NextResponse.json(
      { error: "Add a message, image, or document before publishing." },
      { status: 400 }
    );
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Inbox setup is incomplete.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const { data: message, error: insertError } = await admin
    .from("messages")
    .insert({
      sender_id: ADMIN_USER_ID,
      context:
        typeof context === "string" && context.trim()
          ? context.trim()
          : null,
      files,
      documents,
    })
    .select("id, sender_id, context, files, documents, created_at")
    .single();

  if (insertError) {
    console.error("Unable to save the announcement.", insertError);
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  try {
    await ensureReadRowsForAllUsers(admin, message.id);
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Could not create user read rows.";
    console.error("Unable to deliver the announcement to every user.", error);

    const { error: deleteError } = await admin
      .from("messages")
      .delete()
      .eq("id", message.id);
    if (deleteError) {
      console.error("Unable to roll back an undelivered announcement.", deleteError);
    }

    await removeUploadedAttachments(admin, files, documents);

    return NextResponse.json(
      { error: `Announcement was not delivered: ${reason}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ sent: true, message }, { status: 201 });
}

function containsSerializedAttachments(value: string | null) {
  if (!value) return false;

  try {
    const attachments: unknown = JSON.parse(value);
    return Array.isArray(attachments) && attachments.length > 0;
  } catch {
    return false;
  }
}
