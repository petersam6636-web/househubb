export const ADMIN_USER_ID = "91e17d39-4ed9-450a-b61f-5aad56749856";

export function getAdminPath(userId: string) {
  return userId === ADMIN_USER_ID
    ? `/home/admins?id=${encodeURIComponent(ADMIN_USER_ID)}`
    : null;
}
