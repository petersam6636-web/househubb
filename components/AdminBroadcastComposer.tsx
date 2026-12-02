
"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import {
  Megaphone,
  Send,
  Paperclip,
  Image as ImageIcon,
  FileText,
  X,
  LoaderCircle,
  ShieldCheck,
  Download,
  Plus,
  Check,
  AlertCircle,
  Clock3,
} from "lucide-react";

import {supabase} from "@/lib/supabase-client";
import type { Message, MessageAttachment } from "@/types";

type AttachmentKind = "image" | "document";
type Bucket = "files" | "docu";

interface PendingAttachment {
  id: string;
  file: File;
  kind: AttachmentKind;
  previewUrl: string | null;
}

interface UploadedStorageObject {
  bucket: Bucket;
  path: string;
}

interface UploadResult {
  files: MessageAttachment[];
  documents: MessageAttachment[];
}

const MAX_FILE_SIZE = 12 * 1024 * 1024;
const MAX_ATTACHMENTS = 8;

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif"];

const DOCUMENT_EXTENSIONS = [
  "pdf", "doc", "docx", "txt", "csv",
  "xls", "xlsx", "ppt", "pptx",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getExtension(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Just now";

  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function normalizeAttachments(value: unknown): MessageAttachment[] {
  if (!Array.isArray(value)) return [];

  return value.filter((item): item is MessageAttachment => {
    if (!isRecord(item)) return false;

    return (
      typeof item.name === "string" &&
      typeof item.path === "string" &&
      typeof item.type === "string" &&
      typeof item.size === "number"
    );
  });
}

function normalizeMessage(value: unknown): Message | null {
  if (!isRecord(value)) return null;

  const files = normalizeAttachments(value.files);
  const documents = normalizeAttachments(value.documents);

  const context =
    typeof value.context === "string" ? value.context : null;

  // Do not discard messages that contain only an attachment.
  if (!context?.trim() && files.length === 0 && documents.length === 0) {
    return null;
  }

  return {
    id: String(value.id ?? crypto.randomUUID()),
    sender_id: (typeof value.sender_id === "string"
      ? value.sender_id
      : "") as Message["sender_id"],
    context,
    files,
    documents,
    created_at:
      typeof value.created_at === "string"
        ? value.created_at
        : new Date().toISOString(),
    is_read: typeof value.is_read === "boolean" ? value.is_read : false,
  };
}

function storageKey(bucket: Bucket, path: string): string {
  return `${bucket}:${path}`;
}

export default function AdminBroadcastComposer() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [context, setContext] = useState("");

  const [selectedAttachments, setSelectedAttachments] = useState<
    PendingAttachment[]
  >([]);

  const [attachmentUrls, setAttachmentUrls] = useState<
    Record<string, string>
  >({});

  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const feedRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);

  /* ---------------------------------------------------------------------- */
  /*                         LOAD EXISTING MESSAGES                         */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    let active = true;

    async function loadMessages() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const response = await fetch("/api/messages", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to load messages.");
        }

        const result: unknown = await response.json();

        let rows: unknown[] = [];

        if (Array.isArray(result)) {
          rows = result;
        } else if (isRecord(result)) {
          if (Array.isArray(result.messages)) {
            rows = result.messages;
          } else if (Array.isArray(result.data)) {
            rows = result.data;
          }
        }

        const normalized = rows
          .map(normalizeMessage)
          .filter((item): item is Message => item !== null)
          .sort(
            (a, b) =>
              new Date(a.created_at).getTime() -
              new Date(b.created_at).getTime()
          );

        if (active) setMessages(normalized);
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load messages."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadMessages();

    return () => {
      active = false;
    };
  }, []);

  /* ---------------------------------------------------------------------- */
  /*                         SCROLL TO NEW MESSAGE                          */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    const feed = feedRef.current;

    if (!feed) return;

    const frame = requestAnimationFrame(() => {
      feed.scrollTo({
        top: feed.scrollHeight,
        behavior: "smooth",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [messages.length]);

  /* ---------------------------------------------------------------------- */
  /*                       CREATE PRIVATE FILE URLS                         */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    let active = true;

    async function loadUrls() {
      const requests = messages.flatMap((message) => [
        ...(message.files ?? []).map(async (file) => {
          const { data, error } = await supabase.storage
            .from("files")
            .createSignedUrl(file.path, 60 * 60);

          if (error || !data?.signedUrl) return null;

          return {
            key: storageKey("files", file.path),
            url: data.signedUrl,
          };
        }),

        ...(message.documents ?? []).map(async (file) => {
          const { data, error } = await supabase.storage
            .from("docu")
            .createSignedUrl(file.path, 60 * 60);

          if (error || !data?.signedUrl) return null;

          return {
            key: storageKey("docu", file.path),
            url: data.signedUrl,
          };
        }),
      ]);

      const results = await Promise.all(requests);

      if (!active) return;

      const urls: Record<string, string> = {};

      results.forEach((result) => {
        if (result) urls[result.key] = result.url;
      });

      setAttachmentUrls(urls);
    }

    if (messages.length > 0) {
      void loadUrls();
    } else {
      setAttachmentUrls({});
    }

    return () => {
      active = false;
    };
  }, [messages]);

  /* ---------------------------------------------------------------------- */
  /*                         SELECT IMAGE OR DOCUMENT                       */
  /* ---------------------------------------------------------------------- */

  function openPicker(kind: AttachmentKind) {
    setPickerOpen(false);

    if (kind === "image") {
      imageInputRef.current?.click();
    } else {
      documentInputRef.current?.click();
    }
  }

  function handleFileSelection(
    event: ChangeEvent<HTMLInputElement>,
    kind: AttachmentKind
  ) {
    const selected = Array.from(event.target.files ?? []);

    event.target.value = "";

    if (selected.length === 0) return;

    const accepted: PendingAttachment[] = [];
    const errors: string[] = [];

    for (const file of selected) {
      const extension = getExtension(file.name);

      const valid =
        kind === "image"
          ? IMAGE_EXTENSIONS.includes(extension) &&
            file.type.startsWith("image/")
          : DOCUMENT_EXTENSIONS.includes(extension);

      if (!valid) {
        errors.push(`${file.name} is not a supported ${kind}.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name} exceeds the 12 MB limit.`);
        continue;
      }

      accepted.push({
        id: crypto.randomUUID(),
        file,
        kind,
        previewUrl:
          kind === "image" ? URL.createObjectURL(file) : null,
      });
    }

    if (selectedAttachments.length + accepted.length > MAX_ATTACHMENTS) {
      accepted.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });

      setErrorMessage(`You can attach a maximum of ${MAX_ATTACHMENTS} files.`);
      return;
    }

    if (accepted.length > 0) {
      setSelectedAttachments((previous) => [...previous, ...accepted]);
    }

    setErrorMessage(errors.length ? errors.join(" ") : null);
    setSent(false);
  }

  function removeAttachment(id: string) {
    const attachment = selectedAttachments.find((item) => item.id === id);

    if (attachment?.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }

    setSelectedAttachments((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  /* ---------------------------------------------------------------------- */
  /*                             UPLOAD FILES                                */
  /* ---------------------------------------------------------------------- */

  async function uploadAttachments(
    uploadedObjects: UploadedStorageObject[]
  ): Promise<UploadResult> {
    const files: MessageAttachment[] = [];
    const documents: MessageAttachment[] = [];

    for (const attachment of selectedAttachments) {
      const bucket: Bucket =
        attachment.kind === "image" ? "files" : "docu";

      const safeName = attachment.file.name.replace(/[^\w.-]/g, "_");

      const path = `messages/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

      const { error } = await supabase.storage.from(bucket).upload(
        path,
        attachment.file,
        {
          upsert: false,
          cacheControl: "3600",
          contentType: attachment.file.type,
        }
      );

      if (error) {
        throw new Error(`Upload failed for ${attachment.file.name}: ${error.message}`);
      }

      uploadedObjects.push({ bucket, path });

      const metadata: MessageAttachment = {
        name: attachment.file.name,
        path,
        type: attachment.file.type,
        size: attachment.file.size,
      };

      if (bucket === "files") {
        files.push(metadata);
      } else {
        documents.push(metadata);
      }
    }

    return { files, documents };
  }

  async function removeUploadedFiles(objects: UploadedStorageObject[]) {
    const buckets: Bucket[] = ["files", "docu"];

    await Promise.all(
      buckets.map(async (bucket) => {
        const paths = objects
          .filter((item) => item.bucket === bucket)
          .map((item) => item.path);

        if (paths.length > 0) {
          const { error } = await supabase.storage
            .from(bucket)
            .remove(paths);

          if (error) {
            console.error("Failed to clean up uploaded files:", error);
          }
        }
      })
    );
  }

  /* ---------------------------------------------------------------------- */
  /*                              SEND MESSAGE                               */
  /* ---------------------------------------------------------------------- */

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const messageText = context.trim();

    if (
      (!messageText && selectedAttachments.length === 0) ||
      isSending
    ) {
      return;
    }

    setIsSending(true);
    setErrorMessage(null);
    setSent(false);

    const uploadedObjects: UploadedStorageObject[] = [];

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Please sign in before sending a message.");
      }

      const uploaded = await uploadAttachments(uploadedObjects);

      // IMPORTANT: Send the two database columns separately.
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: messageText || null,
          files: uploaded.files.length ? uploaded.files : null,
          documents: uploaded.documents.length
            ? uploaded.documents
            : null,
        }),
      });

      const result: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const serverError =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to send your message.";

        throw new Error(serverError);
      }

      const fallbackMessage: Message = {
        id: crypto.randomUUID(),
        sender_id: authData.user.id,
        context: messageText || null,
        files: uploaded.files,
        documents: uploaded.documents,
        created_at: new Date().toISOString(),
        is_read: false,
      };

      const returnedMessage =
        isRecord(result) && isRecord(result.message)
          ? result.message
          : isRecord(result) && isRecord(result.data)
            ? result.data
            : null;

      const newMessage = returnedMessage
        ? normalizeMessage({
            ...fallbackMessage,
            ...returnedMessage,
          }) ?? fallbackMessage
        : fallbackMessage;

      setMessages((previous) => [...previous, newMessage]);

      selectedAttachments.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });

      setContext("");
      setSelectedAttachments([]);
      setSent(true);
    } catch (error) {
      console.error("Unable to send message:", error);

      // Clean up files if their database record could not be saved.
      await removeUploadedFiles(uploadedObjects);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to send your message."
      );
    } finally {
      setIsSending(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*                                   UI                                    */
  /* ---------------------------------------------------------------------- */

  return (
    <section className="flex h-[calc(100dvh-4rem)] min-h-[32rem] w-full flex-col">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-3 sm:px-6 lg:px-8">

        {/* HEADER */}

        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] py-5">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl border border-blue-400/20 text-blue-400">
              <Megaphone size={21} />
            </div>

            <div>
              <h1 className="text-base font-bold text-white sm:text-lg">
                Announcements
              </h1>

              <p className="mt-1 text-xs text-slate-400">
                Share important updates with your users
              </p>
            </div>
          </div>

          <span className="hidden items-center gap-2 rounded-full border border-blue-400/15 px-3 py-2 text-[11px] text-blue-300 sm:flex">
            <ShieldCheck size={14} />
            Admin broadcast
          </span>
        </header>

        {/* MESSAGE FEED */}

        <main className="flex min-h-0 flex-1 flex-col py-5">
          <div className="mb-4 flex shrink-0 items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Published messages
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Your announcement history
              </p>
            </div>

            <span className="text-xs text-slate-500">
              {messages.length} messages
            </span>
          </div>

          <div
            ref={feedRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]"
          >
            {isLoading ? (
              <div className="flex h-full items-center justify-center gap-3 text-sm text-slate-400">
                <LoaderCircle className="animate-spin text-blue-400" size={18} />
                Loading messages...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full min-h-64 flex-col items-center justify-center px-5 text-center">
                <div className="flex size-16 items-center justify-center rounded-2xl border border-white/[0.08] text-slate-500">
                  <Megaphone size={27} />
                </div>

                <h3 className="mt-5 text-sm font-semibold text-slate-200">
                  No messages yet
                </h3>

                <p className="mt-2 max-w-sm text-xs leading-6 text-slate-500">
                  Your announcement feed is empty. Write your first message
                  below.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 pb-5 lg:grid-cols-2">
                {messages.map((message) => (
                  <article
                    key={message.id}
                    className="min-w-0 rounded-2xl border border-white/[0.08] p-4 transition hover:border-blue-400/25 sm:p-5"
                  >
                    {/* MESSAGE HEADER */}

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="flex size-9 items-center justify-center rounded-xl border border-blue-400/15 text-blue-400">
                          <Megaphone size={16} />
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-white">
                            HouseHub Admin
                          </p>

                          <p className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-500">
                            <Clock3 size={11} />
                            {formatDate(message.created_at)}
                          </p>
                        </div>
                      </div>

                      <span className="rounded-full border border-blue-400/15 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-blue-300">
                        Announcement
                      </span>
                    </div>

                    {/* IMAGES FIRST */}

                    {(message.files ?? []).length > 0 && (
                      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {(message.files ?? []).map((file) => {
                          const url = attachmentUrls[
                            storageKey("files", file.path)
                          ];

                          return (
                            <div
                              key={file.path}
                              className="group relative min-w-0 overflow-hidden rounded-xl border border-white/[0.08]"
                            >
                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block"
                                >
                                  <img
                                    src={url}
                                    alt={file.name}
                                    loading="lazy"
                                    className="h-52 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                                  />
                                </a>
                              ) : (
                                <div className="flex h-40 items-center justify-center text-slate-500">
                                  <LoaderCircle
                                    size={20}
                                    className="animate-spin"
                                  />
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-2 px-3 py-2">
                                <p className="truncate text-[11px] text-slate-400">
                                  {file.name}
                                </p>

                                <ImageIcon
                                  size={14}
                                  className="shrink-0 text-blue-300"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* TEXT UNDER THE IMAGE */}

                    {message.context?.trim() && (
                      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-300">
                        {message.context}
                      </p>
                    )}

                    {/* DOCUMENTS UNDER THE MESSAGE */}

                    {(message.documents ?? []).length > 0 && (
                      <div className="mt-4 flex flex-col gap-2">
                        {(message.documents ?? []).map((document) => {
                          const url = attachmentUrls[
                            storageKey("docu", document.path)
                          ];

                          return (
                            <div
                              key={document.path}
                              className="flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.08] p-3"
                            >
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/15 text-blue-300">
                                <FileText size={18} />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-slate-200">
                                  {document.name}
                                </p>

                                <p className="mt-1 text-[10px] text-slate-500">
                                  {formatSize(document.size)}
                                </p>
                              </div>

                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={document.name}
                                  aria-label={`Download ${document.name}`}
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
                          );
                        })}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          {loadError && (
            <p className="mt-3 flex items-center gap-2 text-xs text-rose-300">
              <AlertCircle size={14} />
              {loadError}
            </p>
          )}
        </main>

        {/* MESSAGE COMPOSER */}

        <footer className="relative shrink-0 border-t border-white/[0.08] py-4">
          <form onSubmit={(event) => void handleSubmit(event)}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Write an announcement
                </h3>

                <p className="mt-1 text-[11px] text-slate-500">
                  Attach images, documents or write a message.
                </p>
              </div>

              <ShieldCheck size={16} className="text-blue-400" />
            </div>

            {/* SELECTED ATTACHMENTS */}

            {selectedAttachments.length > 0 && (
              <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {selectedAttachments.map((item) => (
                  <div
                    key={item.id}
                    className="flex min-w-0 items-center gap-3 rounded-xl border border-blue-400/20 p-2.5"
                  >
                    {item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="size-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-blue-400/15 text-blue-300">
                        <FileText size={19} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-200">
                        {item.file.name}
                      </p>

                      <p className="mt-1 text-[10px] text-slate-500">
                        {formatSize(item.file.size)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeAttachment(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* TEXT INPUT */}

            <div className="rounded-2xl border border-white/[0.10] transition-colors focus-within:border-blue-400/40">
              <textarea
                value={context}
                onChange={(event) => {
                  setContext(event.target.value);
                  setErrorMessage(null);
                  setSent(false);

                  const textarea = event.currentTarget;
                  textarea.style.height = "auto";
                  textarea.style.height = `${Math.min(
                    Math.max(textarea.scrollHeight, 80),
                    180
                  )}px`;
                }}
                placeholder="Write an important update for your users..."
                rows={2}
                className="block max-h-44 min-h-20 w-full resize-none bg-transparent px-4 py-4 text-sm leading-6 text-white outline-none placeholder:text-slate-500"
              />

              <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-3 py-3 sm:px-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerOpen((previous) => !previous)}
                    aria-label="Add attachment"
                    aria-expanded={pickerOpen}
                    className="flex size-10 items-center justify-center rounded-xl border border-white/[0.08] text-slate-400 transition hover:border-blue-400/30 hover:text-blue-300"
                  >
                    <Paperclip size={17} />
                  </button>

                  <span className="hidden text-[10px] text-slate-500 sm:block">
                    Add image or document
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={
                    isSending ||
                    (!context.trim() && selectedAttachments.length === 0)
                  }
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSending ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Send size={15} />
                  )}

                  {isSending ? "Sending..." : "Publish"}
                </button>
              </div>
            </div>

            {/* IMAGE INPUT */}

            <input
              ref={imageInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,image/*"
              multiple
              className="hidden"
              onChange={(event) => handleFileSelection(event, "image")}
            />

            {/* DOCUMENT INPUT */}

            <input
              ref={documentInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx,.ppt,.pptx"
              multiple
              className="hidden"
              onChange={(event) => handleFileSelection(event, "document")}
            />
          </form>

          {/* ATTACHMENT POPUP */}

          {pickerOpen && (
            <>
              <button
                type="button"
                aria-label="Close attachment picker"
                onClick={() => setPickerOpen(false)}
                className="fixed inset-0 z-40 cursor-default"
              />

              <div className="absolute bottom-[calc(100%-0.5rem)] left-0 z-50 w-64 rounded-2xl border border-white/[0.12] bg-[#0B1220] p-2 shadow-2xl">
                <div className="flex items-center justify-between px-3 py-2">
                  <p className="text-xs font-semibold text-white">
                    Add attachment
                  </p>

                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="text-slate-500 hover:text-white"
                  >
                    <X size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openPicker("image")}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-blue-400/[0.08]"
                >
                  <ImageIcon size={20} className="text-blue-300" />

                  <div className="flex-1">
                    <p className="text-xs font-semibold text-white">
                      Select image
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Uploaded to files
                    </p>
                  </div>

                  <Plus size={15} className="text-slate-500" />
                </button>

                <button
                  type="button"
                  onClick={() => openPicker("document")}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-blue-400/[0.08]"
                >
                  <FileText size={20} className="text-blue-300" />

                  <div className="flex-1">
                    <p className="text-xs font-semibold text-white">
                      Select document
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Uploaded to docu
                    </p>
                  </div>

                  <Plus size={15} className="text-slate-500" />
                </button>

                <p className="px-3 pb-2 pt-1 text-[10px] text-slate-500">
                  Maximum 12 MB per file.
                </p>
              </div>
            </>
          )}

          {/* STATUS */}

          {errorMessage && (
            <p
              role="alert"
              className="mt-3 flex items-center gap-2 text-xs text-rose-300"
            >
              <AlertCircle size={14} />
              {errorMessage}
            </p>
          )}

          {sent && (
            <p
              role="status"
              className="mt-3 flex items-center gap-2 text-xs text-blue-300"
            >
              <Check size={14} />
              Message published successfully.
            </p>
          )}
        </footer>
      </div>
    </section>
  );
}
