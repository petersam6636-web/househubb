import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import { createSupabaseServerClient } from "@/lib/supabase-server";

type AdminPageProps = {
  searchParams: Promise<{
    id?: string | string[];
  }>;
};

export default function AdminPage({ searchParams }: AdminPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh p-8">
          <p>Loading admin...</p>
        </main>
      }
    >
      <AdminPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminPageContent({ searchParams }: AdminPageProps) {
  const { id } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    redirect("/home");
  }

  if (
    user.id !== ADMIN_USER_ID ||
    typeof id !== "string" ||
    id !== ADMIN_USER_ID
  ) {
    redirect("/home");
  }

  return (
    <main className="min-h-dvh p-8">
      <h1 className="text-2xl font-semibold">Admin</h1>
    </main>
  );
}
