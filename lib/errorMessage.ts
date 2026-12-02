function getText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function getErrorMessage(_error: unknown, fallback: string): string {
  const safeMessage = getText(fallback) ?? "Something went wrong.";

  return /try again/i.test(safeMessage)
    ? safeMessage
    : `${safeMessage} Please try again later.`;
}
