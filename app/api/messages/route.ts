import { NextResponse } from "next/server";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "Unable to verify the user before loading announcements.",
      userError
    );
    return NextResponse.json(
      { error: userError.message },
      { status: 500 }
    );
  }

  if (!user) {
    return NextResponse.json(
      { error: "Sign in to view announcements." },
      { status: 401 }
    );
  }

  if (new URL(request.url).searchParams.get("unreadCount") === "true") {
    const { count, error } = await supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("sender_id", ADMIN_USER_ID)
      .eq("is_read", false);

    if (error) {
      console.error("Unable to count unread broadcast messages.", error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ unreadCount: count ?? 0 });
  }

  const { data: messages, error } = await supabase
    .from("messages")
    .select("id, sender_id, context, created_at, is_read")
    .eq("sender_id", ADMIN_USER_ID)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load broadcast messages.", error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ messages });
}

export async function PATCH(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "Unable to verify the user before marking messages read.",
      userError
    );
    return NextResponse.json(
      { error: userError.message },
      { status: 500 }
    );
  }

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
    typeof body !== "object" ||
    body === null ||
    !("ids" in body) ||
    !isStringArray(body.ids) ||
    body.ids.length === 0
  ) {
    return NextResponse.json(
      { error: "Select at least one announcement to mark as read." },
      { status: 400 }
    );
  }

  const ids = Array.from(new Set(body.ids));
  const { error } = await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("sender_id", ADMIN_USER_ID)
    .eq("is_read", false)
    .in("id", ids);

  if (error) {
    console.error("Unable to mark broadcast messages as read.", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ read: true });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "Unable to verify the admin before publishing an announcement.",
      userError
    );
    return NextResponse.json(
      { error: userError.message },
      { status: 500 }
    );
  }

  if (!user || user.id !== ADMIN_USER_ID) {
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

  if (
    typeof body !== "object" ||
    body === null ||
    !("context" in body) ||
    typeof body.context !== "string" ||
    !body.context.trim()
  ) {
    return NextResponse.json(
      { error: "Write an announcement before publishing." },
      { status: 400 }
    );
  }

  const { error: insertError } = await supabase.from("messages").insert({
    sender_id: ADMIN_USER_ID,
    context: body.context.trim(),
  });

  if (insertError) {
    console.error("Unable to save the announcement.", insertError);
    return NextResponse.json(
      { error: insertError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ sent: true }, { status: 201 });
}
