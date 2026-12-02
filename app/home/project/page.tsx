import { Suspense } from "react";
import { redirect } from "next/navigation";
import Loading from "@/components/Loading";
import { getAdminPath } from "@/lib/adminAccess";
import { getSafeAuthReturnPath } from "@/lib/authRedirect";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import Project from "./ProjectPages";

type ProjectPageProps = {
  searchParams: Promise<{
    next?: string | string[];
  }>;
};

export default function ProjectPage({ searchParams }: ProjectPageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <ProjectPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectPageContent({ searchParams }: ProjectPageProps) {
  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? null : params.next ?? null;
  const returnTo =
    nextPath === "/home" ? "/home" : getSafeAuthReturnPath(nextPath);
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (user) {
    const { data: admin, error: adminError } = await supabase
      .from("Admins")
      .select("admin_id")
      .eq("id", user.id)
      .maybeSingle();

    if (adminError) {
      throw adminError;
    }

    if (admin?.admin_id) {
      redirect(getAdminPath(admin.admin_id));
    }

    if (returnTo) {
      redirect(returnTo);
    }
  }

  return <Project />;
}
