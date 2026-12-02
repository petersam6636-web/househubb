import type { ProjectWithRelations } from "@/types";
import { supabase } from "@/lib/supabase-client";
export { getErrorMessage } from "@/lib/errorMessage";

const projectRelations = `
  id,
  title,
  school_name,
  location,
  logo_image,
  daily_time,
  part_time,
  part_time_next_run_at,
  daily_next_ran_at,
  start_date,
  link,
  academic_year,
  user_id,
  created_at,
  students:student_details(
    *,
    amounts(*),
    transactions(*),
    products(*),
    fees:student_fees(*),
    messages:student_messages(*),
    feedback:student_feedback(*),
    semester_jobs:student_semester_jobs(*),
    part_time_jobs:students_part_time_jobs(*)
  ),
  daily_jobs(*),
  part_time_jobs(*)
`;

export type ProjectSchedulingFields = {
  id: string;
  academic_year: string;
  daily_time: string | null;
  daily_next_ran_at: string | null;
  part_time: string | null;
  part_time_next_run_at: string | null;
};

export async function getProjectOwnerIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("link_user")
    .select("link_user_id")
    .eq("user_id", userId)
    .eq("block", false);

  if (error) throw error;

  return [
    ...new Set([
      userId,
      ...(data ?? [])
        .map((link) => link.link_user_id)
        .filter((linkedUserId) => Boolean(linkedUserId)),
    ]),
  ];
}

export async function isProjectManager(
  userId: string,
  projectOwnerId: string
): Promise<boolean> {
  if (userId === projectOwnerId) return true;

  const { data, error } = await supabase
    .from("link_user")
    .select("block")
    .eq("user_id", userId)
    .eq("link_user_id", projectOwnerId)
    .eq("block", false)
    .maybeSingle();

  if (error) throw error;

  return data !== null;
}

export async function fetchProjectsForUser(
  userId: string
): Promise<ProjectWithRelations[]> {
  const projectOwnerIds = await getProjectOwnerIds(userId);
  const { data, error } = await supabase
    .from("projects")
    .select(projectRelations)
    .in("user_id", projectOwnerIds)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []) as ProjectWithRelations[];
}

export async function fetchProjectForUser(
  userId: string,
  projectId: string
): Promise<ProjectWithRelations | null> {
  const projectOwnerIds = await getProjectOwnerIds(userId);
  const { data, error } = await supabase
    .from("projects")
    .select(projectRelations)
    .in("user_id", projectOwnerIds)
    .eq("id", projectId)
    .maybeSingle();

  if (error) throw error;

  return data as ProjectWithRelations | null;
}

export async function fetchProjectSchedulingFieldsForUser(
  userId: string,
  projectId: string
): Promise<ProjectSchedulingFields | null> {
  const projectOwnerIds = await getProjectOwnerIds(userId);
  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, academic_year, daily_time, daily_next_ran_at, part_time, part_time_next_run_at"
    )
    .in("user_id", projectOwnerIds)
    .eq("id", projectId)
    .maybeSingle();

  if (error) throw error;

  return data;
}
