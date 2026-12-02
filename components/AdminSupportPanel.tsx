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

export default function AdminSupportPanel() {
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
    <section className="mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-emerald-300/10 bg-[#0b171c] shadow-[0_28px_90px_rgba(0,0,0,0.4)]">
      <header className="flex items-center gap-3 border-b border-white/[0.07] bg-[#102127] px-5 py-4 sm:px-7">
        <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
          <Megaphone size={23} />
          <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#102127] bg-emerald-400" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-white">
            HouseHub announcements
          </h1>
          <p className="mt-0.5 text-xs text-emerald-200/70">
            Broadcast to all users
          </p>
        </div>
        <div className="hidden items-center gap-1.5 rounded-full border border-emerald-300/10 bg-emerald-400/[0.06] px-3 py-1.5 text-[10px] font-medium text-emerald-200 sm:flex">
          <ShieldCheck size={13} />
          Secure
        </div>
      </header>

      <div className="space-y-6 bg-[radial-gradient(ellipse_at_top,rgba(16,54,49,0.35),transparent_65%)] px-5 py-7 sm:px-8 sm:py-9">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-emerald-300/15 bg-emerald-400/[0.08] text-emerald-300">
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
          className="rounded-2xl border border-white/[0.07] bg-[#0a1418]/90 p-4 sm:p-5"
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
              setContext(event.target.value);
              setSent(false);
              setErrorMessage(null);
            }}
            placeholder="Write an announcement for your users..."
            rows={6}
            required
            className="min-h-36 w-full resize-y rounded-xl border border-white/[0.08] bg-[#071015] px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-300/40 focus:ring-2 focus:ring-emerald-400/10"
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
              className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-400/[0.06] px-3 py-2.5 text-xs text-emerald-200"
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
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-[#06231c] shadow-[0_8px_24px_rgba(16,185,129,0.16)] transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1418] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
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
          className="mx-auto flex min-h-10 w-fit items-center rounded-xl px-4 text-xs font-medium text-emerald-200/80 transition hover:bg-emerald-400/[0.06] hover:text-emerald-100"
        >
          View the announcement feed
        </Link>
      </div>
    </section>
  );
}
