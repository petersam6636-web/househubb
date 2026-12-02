import { Suspense } from "react";
import { redirect } from "next/navigation";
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

  const { data: admin, error: adminError } = await supabase
    .from("Admins")
    .select("admin_id")
    .eq("id", user.id)
    .maybeSingle();

  if (adminError) {
    throw adminError;
  }

  if (
    !admin?.admin_id ||
    (id !== undefined && (typeof id !== "string" || id !== admin.admin_id))
  ) {
    redirect("/home");
  }

  return (
    <main className="min-h-dvh p-8">
      <h1 className="text-2xl font-semibold">Admin</h1>
    </main>
  );
}
