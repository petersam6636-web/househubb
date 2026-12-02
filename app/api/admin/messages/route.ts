import { NextResponse } from "next/server";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error(
      "Unable to verify the admin before sending a support message.",
      userError
    );
    return NextResponse.json(
      { error: "Unable to verify your account. Please try again." },
      { status: 500 }
    );
  }

  if (!user || user.id !== ADMIN_USER_ID) {
    return NextResponse.json(
      { error: "You are not authorized to send this support message." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The message request was invalid." },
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
      { error: "Write a message before sending." },
      { status: 400 }
    );
  }

  const { error: insertError } = await supabase.from("messages").insert({
    sender_id: ADMIN_USER_ID,
    context: body.context.trim(),
  });

  if (insertError) {
    console.error("Unable to save the admin support message.", insertError);
    return NextResponse.json(
      { error: "Your message could not be saved. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ sent: true }, { status: 201 });
}
