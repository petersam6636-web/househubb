import { Suspense } from "react";
import { redirect } from "next/navigation";
import Loading from "@/components/Loading";
import Header from "@/components/Header";
import MessageFeed from "@/components/MessageFeed";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export default function MessagesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <MessagesPageContent />
    </Suspense>
  );
}

async function MessagesPageContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    redirect("/home/auth?next=%2Fhome%2Fmessages");
  }

  return (
    <>
      <Header />
      <MessageFeed />
    </>
  );
}
