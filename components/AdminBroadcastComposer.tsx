"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  LoaderCircle,
  Megaphone,
  Send,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

export default function AdminBroadcastComposer() {
  const [context, setContext] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = context.trim();

    if (!message || isSending) return;

    setIsSending(true);
    setErrorMessage(null);
    setSent(false);

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context: message }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const messageFromServer =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "The announcement could not be published. Please try again.";
        throw new Error(messageFromServer);
      }

      setContext("");
      setSent(true);
    } catch (error) {
      console.error("Unable to publish the announcement.", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The announcement could not be published. Please try again."
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section className="flex min-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-[28px] border border-blue-400/10 bg-[#080F1B] shadow-[0_28px_90px_rgba(0,0,0,0.4)]">
      <header className="flex items-center gap-3 border-b border-white/[0.07] bg-[#0B1424] px-5 py-4 sm:px-7">
        <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-blue-300">
          <Megaphone size={23} />
          <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#0B1424] bg-blue-400" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-white">
            HouseHub announcements
          </h1>
          <p className="mt-0.5 text-xs text-blue-200/70">
            Broadcast to all users
          </p>
        </div>
        <div className="hidden items-center gap-1.5 rounded-full border border-blue-300/10 bg-blue-400/[0.06] px-3 py-1.5 text-[10px] font-medium text-blue-200 sm:flex">
          <ShieldCheck size={13} className="text-blue-300" />
          Secure
        </div>
      </header>

      <div className="flex w-full flex-1 flex-col items-center bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.12),transparent_65%)] px-4 py-8 sm:px-8 sm:py-12">
        <div className="mx-auto w-full max-w-3xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.08] text-blue-300">
            <Megaphone size={25} />
          </div>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            Share an announcement
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Write a message for all users to read. This is a broadcast, not a
            live chat.
          </p>
        </div>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-8 w-full max-w-5xl rounded-2xl border border-white/[0.07] bg-[#0B1424]/95 p-4 shadow-[0_18px_55px_rgba(0,0,0,0.2)] sm:p-6"
        >
          <label
            htmlFor="announcement-message"
            className="mb-2 block text-xs font-semibold text-slate-200"
          >
            Announcement
          </label>
          <textarea
            id="announcement-message"
            value={context}
            onChange={(event) => {
              const textarea = event.currentTarget;
              textarea.style.height = "auto";
              textarea.style.height = `${Math.max(
                128,
                textarea.scrollHeight
              )}px`;
              setContext(event.target.value);
              setSent(false);
              setErrorMessage(null);
            }}
            placeholder="Write an announcement for your users..."
            rows={1}
            required
            className="mx-auto block min-h-32 w-full max-w-4xl resize-none rounded-xl border border-white/[0.08] bg-[#080F1B] px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-400/10"
          />

          {errorMessage && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-rose-300/15 bg-rose-400/[0.06] px-3 py-2.5 text-xs leading-5 text-rose-200"
            >
              {errorMessage}
            </p>
          )}

          {sent && (
            <p
              role="status"
              className="mt-3 flex items-center gap-2 rounded-xl border border-blue-300/15 bg-blue-400/[0.06] px-3 py-2.5 text-xs text-blue-200"
            >
              <Check size={15} />
              Announcement published for all users.
            </p>
          )}

          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-5 text-slate-500">
              Everyone with an account can view this announcement.
            </p>
            <button
              type="submit"
              disabled={isSending || !context.trim()}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(37,99,235,0.2)] transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1424] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isSending ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}
              {isSending ? "Publishing..." : "Publish announcement"}
            </button>
          </div>
        </form>

        <Link
          href="/home/messages"
          className="mx-auto mt-4 flex min-h-10 w-fit items-center rounded-xl px-4 text-xs font-medium text-blue-200/80 transition hover:bg-blue-400/[0.06] hover:text-blue-100"
        >
          View the announcement feed
        </Link>
      </div>
    </section>
  );
}
