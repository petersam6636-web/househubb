"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  LoaderCircle,
  Mail,
  Megaphone,
} from "lucide-react";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import useApp from "@/lib/useApp";
import {
  normalizeMessage,
  parseMessageAttachments,
} from "@/lib/messageData";
import { supabase } from "@/lib/supabase-client";
import type { Message, MessageAttachment, MessageWithReadState } from "@/types";

type InboxMessage = Omit<MessageWithReadState, "files" | "documents"> & {
  files: MessageAttachment[];
  documents: MessageAttachment[];
};

type AttachmentBucket = "files" | "docu";

function normalizeInboxMessage(value: unknown): InboxMessage | null {
  const message = normalizeMessage(value);
  if (!message || message.sender_id !== ADMIN_USER_ID) return null;

  const { files, documents, ...fields } = message;
  return {
    ...fields,
    is_read:
      typeof value === "object" &&
      value !== null &&
      "is_read" in value &&
      typeof value.is_read === "boolean"
        ? value.is_read
        : false,
    files: parseMessageAttachments(files),
    documents: parseMessageAttachments(documents),
  };
}

function getRecordId(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string"
  ) {
    return value.id;
  }
  return null;
}

function mergeMessages(...groups: InboxMessage[][]) {
  const messagesById = new Map<string, InboxMessage>();
  for (const group of groups) {
    for (const message of group) {
      messagesById.set(message.id, message);
    }
  }
  return Array.from(messagesById.values()).sort(
    (first, second) =>
      new Date(second.created_at).getTime() -
      new Date(first.created_at).getTime()
  );
}

function storageKey(bucket: AttachmentBucket, path: string) {
  return `${bucket}:${path}`;
}

async function getResponseError(response: Response, fallback: string) {
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    return `${fallback} (${response.status}).`;
  }

  return typeof result === "object" &&
    result !== null &&
    "error" in result &&
    typeof result.error === "string"
    ? result.error
    : `${fallback} (${response.status}).`;
}

function formatMessageDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isPdf(attachment: MessageAttachment) {
  return (
    attachment.type === "application/pdf" ||
    attachment.name.toLowerCase().endsWith(".pdf")
  );
}

export default function MessageFeed() {
  const { authenticatedId } = useApp();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>(
    {}
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingRead, setIsMarkingRead] = useState<string | null>(null);
  const [expandedMessageId, setExpandedMessageId] = useState<string | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [realtimeError, setRealtimeError] = useState<string | null>(null);

  useEffect(() => {
    if (!authenticatedId) return;

    let active = true;

    async function loadMessages() {
      try {
        const response = await fetch("/api/messages", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(
            await getResponseError(response, "Announcements could not load")
          );
        }

        const result: unknown = await response.json();
        if (
          typeof result !== "object" ||
          result === null ||
          !("messages" in result) ||
          !Array.isArray(result.messages)
        ) {
          throw new Error("The announcement response was invalid.");
        }

        const loadedMessages = result.messages
          .map(normalizeInboxMessage)
          .filter((message): message is InboxMessage => message !== null);

        if (active) {
          setMessages((current) => mergeMessages(loadedMessages, current));
        }
      } catch (error) {
        console.error("Unable to load announcements.", error);
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Announcements could not be loaded."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    const channel = supabase
      .channel("broadcast-messages-feed")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${ADMIN_USER_ID}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = getRecordId(payload.old);
            if (deletedId) {
              setMessages((current) =>
                current.filter((message) => message.id !== deletedId)
              );
            }
            return;
          }

          const message = normalizeInboxMessage(payload.new);
          if (!message) {
            console.error("Received an invalid realtime announcement.", payload);
            return;
          }

          setMessages((current) => mergeMessages(current, [message]));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "MessageRead",
          filter: `user_id=eq.${authenticatedId}`,
        },
        (payload) => {
          const readRow =
            payload.eventType === "DELETE" ? payload.old : payload.new;
          if (
            typeof readRow !== "object" ||
            readRow === null ||
            !("message_id" in readRow) ||
            typeof readRow.message_id !== "string"
          ) {
            return;
          }

          setMessages((current) =>
            current.map((message) =>
              message.id === readRow.message_id
                ? {
                    ...message,
                    is_read:
                      payload.eventType === "DELETE"
                        ? false
                        : "is_read" in readRow && readRow.is_read === true,
                  }
                : message
            )
          );
        }
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          const message =
            error?.message ?? `Announcement live updates failed (${status}).`;
          console.error("Announcement realtime subscription failed.", error);
          if (active) setRealtimeError(message);
        } else if (status === "SUBSCRIBED" && active) {
          setRealtimeError(null);
        }
      });

    void loadMessages();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [authenticatedId]);

  useEffect(() => {
    let active = true;

    async function loadAttachmentUrls() {
      const requests = messages.flatMap((message) => [
        ...message.files.map(async (file) => {
          const key = storageKey("files", file.path);
          if (/^https?:\/\//i.test(file.path)) {
            return { key, url: file.url ?? file.path };
          }

          const { data, error } = await supabase.storage
            .from("files")
            .createSignedUrl(file.path, 60 * 60);
          if (error || !data?.signedUrl) {
            if (file.url) return { key, url: file.url };
            throw new Error(
              `Unable to open ${file.name}: ${error?.message ?? "No file URL was returned."}`
            );
          }
          return { key, url: data.signedUrl };
        }),
        ...message.documents.map(async (file) => {
          const key = storageKey("docu", file.path);
          if (/^https?:\/\//i.test(file.path)) {
            return { key, url: file.url ?? file.path };
          }

          const { data, error } = await supabase.storage
            .from("docu")
            .createSignedUrl(file.path, 60 * 60);
          if (error || !data?.signedUrl) {
            if (file.url) return { key, url: file.url };
            throw new Error(
              `Unable to open ${file.name}: ${error?.message ?? "No file URL was returned."}`
            );
          }
          return { key, url: data.signedUrl };
        }),
      ]);

      try {
        const results = await Promise.all(requests);
        if (!active) return;

        const urls: Record<string, string> = {};
        results.forEach(({ key, url }) => {
          urls[key] = url;
        });
        setAttachmentUrls(urls);
      } catch (error) {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Unable to load announcement attachments."
          );
        }
      }
    }

    if (messages.length > 0) {
      void loadAttachmentUrls();
    } else {
      setAttachmentUrls({});
    }

    return () => {
      active = false;
    };
  }, [messages]);

  async function markAsRead(messageId: string) {
    setIsMarkingRead(messageId);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [messageId] }),
      });

      if (!response.ok) {
        throw new Error(
          await getResponseError(response, "Unable to mark the message as read")
        );
      }

      setMessages((current) =>
        current.map((message) =>
          message.id === messageId ? { ...message, is_read: true } : message
        )
      );
    } catch (error) {
      console.error("Unable to mark the announcement as read.", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to mark the message as read."
      );
    } finally {
      setIsMarkingRead(null);
    }
  }

  function toggleMessage(message: InboxMessage) {
    const closing = expandedMessageId === message.id;
    setExpandedMessageId(closing ? null : message.id);

    if (!closing && !message.is_read && isMarkingRead !== message.id) {
      void markAsRead(message.id);
    }
  }

  return (
    <main className="relative min-h-[calc(100dvh-72px)] overflow-hidden bg-[#0B1220] px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="pointer-events-none absolute -right-36 -top-32 size-[30rem] rounded-full bg-blue-500/[0.06] blur-[140px]" />
      <div className="pointer-events-none absolute -left-40 top-[34rem] size-[25rem] rounded-full bg-sky-500/[0.035] blur-[130px]" />

      <div className="relative mx-auto w-full max-w-3xl">
        <header className="mb-7 flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.08] text-blue-300">
            <Mail size={20} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-blue-300">
              HouseHub
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Inbox
            </h1>
          </div>
        </header>

        {errorMessage && (
          <p
            role="alert"
            className="mb-4 rounded-2xl border border-rose-300/15 bg-rose-400/[0.06] p-4 text-sm text-rose-200"
          >
            {errorMessage}
          </p>
        )}

        {realtimeError && (
          <p
            role="status"
            className="mb-4 rounded-2xl border border-amber-300/15 bg-amber-400/[0.06] p-4 text-xs leading-5 text-amber-100"
          >
            Live inbox updates are unavailable: {realtimeError}
          </p>
        )}

        {isLoading ? (
          <div className="flex min-h-40 items-center justify-center rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#101B2D] to-[#0B1220] text-sm text-slate-400">
            <LoaderCircle
              size={18}
              className="mr-2 animate-spin text-blue-300"
            />
            Loading inbox...
          </div>
        ) : errorMessage && messages.length === 0 ? null : messages.length === 0 ? (
          <section className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#101B2D] to-[#0B1220] px-5 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.03] text-slate-400">
              <Mail size={20} />
            </div>
            <h2 className="mt-4 text-sm font-semibold text-white">
              Your inbox is empty
            </h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              New HouseHub announcements will appear here.
            </p>
          </section>
        ) : (
          <ul className="space-y-3">
            {messages.map((message) => {
              const isExpanded = expandedMessageId === message.id;
              const preview =
                message.context?.trim() ||
                (message.files.length > 0
                  ? `${message.files.length} image${message.files.length === 1 ? "" : "s"}`
                  : `${message.documents.length} document${message.documents.length === 1 ? "" : "s"}`);

              return (
                <li
                  key={message.id}
                  className={`overflow-hidden rounded-2xl border bg-gradient-to-br from-[#101B2D] to-[#0B1220] transition ${
                    message.is_read
                      ? "border-white/[0.07]"
                      : "border-blue-400/20 shadow-[0_12px_36px_rgba(37,99,235,0.08)]"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleMessage(message)}
                    className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-white/[0.025] sm:px-5"
                  >
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                        message.is_read
                          ? "bg-white/[0.04] text-slate-400"
                          : "bg-blue-500/10 text-blue-300"
                      }`}
                    >
                      <Megaphone size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          HouseHub announcement
                        </span>
                        {!message.is_read && (
                          <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-blue-200">
                            Unread
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block truncate text-xs text-slate-400">
                        {preview}
                      </span>
                    </span>
                    <span className="hidden shrink-0 text-[11px] text-slate-500 sm:block">
                      {formatMessageDate(message.created_at)}
                    </span>
                    {isMarkingRead === message.id ? (
                      <LoaderCircle
                        size={16}
                        className="shrink-0 animate-spin text-blue-300"
                      />
                    ) : isExpanded ? (
                      <ChevronUp size={17} className="shrink-0 text-slate-500" />
                    ) : (
                      <ChevronDown
                        size={17}
                        className="shrink-0 text-slate-500"
                      />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="border-t border-white/[0.06] px-4 py-4 sm:px-5">
                      <p className="mb-2 text-[10px] text-slate-500 sm:hidden">
                        {formatMessageDate(message.created_at)}
                      </p>

                      {message.context?.trim() && (
                        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">
                          {message.context}
                        </p>
                      )}

                      {message.files.length > 0 && (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {message.files.map((file) => {
                            const url =
                              attachmentUrls[storageKey("files", file.path)];
                            return (
                              <div
                                key={file.path}
                                className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B1424]/70"
                              >
                                {url ? (
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <img
                                      src={url}
                                      alt={file.name}
                                      loading="lazy"
                                      className="max-h-80 w-full object-contain"
                                    />
                                  </a>
                                ) : (
                                  <div className="flex h-40 items-center justify-center text-blue-300">
                                    <LoaderCircle
                                      size={20}
                                      className="animate-spin"
                                    />
                                  </div>
                                )}
                                <p className="truncate border-t border-white/[0.06] px-3 py-2 text-[11px] text-slate-400">
                                  {file.name}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {message.documents.length > 0 && (
                        <div className="mt-3 space-y-3">
                          {message.documents.map((document) => {
                            const url =
                              attachmentUrls[storageKey("docu", document.path)];
                            return (
                              <div
                                key={document.path}
                                className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B1424]/70"
                              >
                                <div className="flex items-center gap-3 p-3">
                                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/15 text-blue-300">
                                    <FileText size={18} />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-xs font-medium text-slate-200">
                                      {document.name}
                                    </span>
                                    <span className="mt-1 block text-[10px] text-slate-500">
                                      {formatFileSize(document.size)}
                                    </span>
                                  </span>
                                  {url ? (
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download={document.name}
                                      aria-label={`Open ${document.name}`}
                                      className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-blue-400/10 hover:text-blue-300"
                                    >
                                      <Download size={16} />
                                    </a>
                                  ) : (
                                    <LoaderCircle
                                      size={15}
                                      className="animate-spin text-slate-500"
                                    />
                                  )}
                                </div>
                                {url && isPdf(document) && (
                                  <iframe
                                    src={url}
                                    title={document.name}
                                    className="h-80 w-full border-t border-white/[0.06] bg-white"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
