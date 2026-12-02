import { Suspense } from "react";
import { redirect } from "next/navigation";
import Loading from "@/components/Loading";
import { getAdminPath } from "@/lib/adminAccess";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import Project from "./ProjectPages";

export default function ProjectPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProjectPageContent />
    </Suspense>
  );
}

async function ProjectPageContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (user) {
    const adminPath = getAdminPath(user.id);
    if (adminPath) {
      redirect(adminPath);
    }
  }

  return <Project />;
}
