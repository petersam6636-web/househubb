export function getAdminPath(adminId: string) {
  return `/home/admins?id=${encodeURIComponent(adminId)}`;
}
