import { NextResponse } from "next/server";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function GET() {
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
      { error: "Unable to verify your account. Please try again." },
      { status: 500 }
    );
  }

  if (!user) {
    return NextResponse.json(
      { error: "Sign in to view announcements." },
      { status: 401 }
    );
  }

  const { data: messages, error } = await supabase
    .from("messages")
    .select("id, context, created_at")
    .eq("sender_id", ADMIN_USER_ID)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load broadcast messages.", error);
    return NextResponse.json(
      { error: "Announcements could not be loaded. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ messages });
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
      { error: "Unable to verify your account. Please try again." },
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
      { error: "The announcement could not be published. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ sent: true }, { status: 201 });
}
