import type { createSupabaseServerClient } from "@/lib/supabase-server";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof createSupabaseServerClient>
>;

export async function isProjectOwnerOrLinkedUser(
  supabase: ServerSupabaseClient,
  userId: string,
  projectOwnerId: string
) {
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
