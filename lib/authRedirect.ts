const linkPathPattern =
  /^\/home\/link\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const qrPathPattern =
  /^\/home\/link\?id=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const findStudentPathPattern =
  /^\/home\/find\?id=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getSafeAuthReturnPath(value: string | null) {
  if (
    value &&
    (value === "/home/messages" ||
      linkPathPattern.test(value) ||
      qrPathPattern.test(value) ||
      findStudentPathPattern.test(value))
  ) {
    return value;
  }

  return null;
}
