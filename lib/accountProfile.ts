import type { User } from "@supabase/supabase-js";

export type AccountProfile = {
  id: string;
  name: string;
  email: string;
  avatar: string;
  provider: string;
};

export function getAccountProfile(user: User): AccountProfile {
  return {
    id: user.id,
    name:
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split("@")[0] ||
      "HouseHub User",
    email: user.email || "",
    avatar:
      user.user_metadata?.avatar_url ||
      user.user_metadata?.picture ||
      "",
    provider:
      typeof user.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : "HouseHub",
  };
}
