import type { Message, MessageAttachment } from "@/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMessageAttachment(value: unknown): value is MessageAttachment {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.path === "string" &&
    typeof value.type === "string" &&
    typeof value.size === "number" &&
    (value.url === undefined || typeof value.url === "string")
  );
}

function getLegacyAttachment(value: string): MessageAttachment {
  const name = value.split("/").pop()?.split("?")[0] || "Attachment";
  const isImage = /\.(png|jpe?g|webp|gif)(?:$|\?)/i.test(value);

  return {
    name,
    path: value,
    type: isImage ? "image/*" : "application/octet-stream",
    size: 0,
    url: value,
  };
}

export function parseMessageAttachments(value: unknown): MessageAttachment[] {
  if (Array.isArray(value)) {
    return value.filter(isMessageAttachment);
  }

  if (typeof value !== "string" || !value.trim()) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return /^https?:\/\//i.test(value)
      ? [getLegacyAttachment(value)]
      : [];
  }

  return Array.isArray(parsed) ? parsed.filter(isMessageAttachment) : [];
}

export function serializeMessageAttachments(
  attachments: MessageAttachment[]
): string | null {
  return attachments.length > 0 ? JSON.stringify(attachments) : null;
}

export function normalizeMessage(value: unknown): Message | null {
  if (!isRecord(value)) return null;

  const files = parseMessageAttachments(value.files);
  const documents = parseMessageAttachments(value.documents);
  const context =
    typeof value.context === "string" ? value.context : null;

  if (!context?.trim() && files.length === 0 && documents.length === 0) {
    return null;
  }

  return {
    id:
      typeof value.id === "string" && value.id
        ? value.id
        : crypto.randomUUID(),
    sender_id: typeof value.sender_id === "string" ? value.sender_id : "",
    context,
    files: serializeMessageAttachments(files),
    documents: serializeMessageAttachments(documents),
    created_at:
      typeof value.created_at === "string"
        ? value.created_at
        : new Date().toISOString(),
    is_read: typeof value.is_read === "boolean" ? value.is_read : false,
  };
}
