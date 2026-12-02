"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Megaphone, MessageCircle } from "lucide-react";

type BroadcastMessage = {
  id: string;
  context: string;
  created_at: string;
};

function isBroadcastMessage(value: unknown): value is BroadcastMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "context" in value &&
    typeof value.context === "string" &&
    "created_at" in value &&
    typeof value.created_at === "string"
  );
}

function formatMessageDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function MessageFeed() {
  const [messages, setMessages] = useState<BroadcastMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMessages() {
      try {
        const response = await fetch("/api/messages");
        const result: unknown = await response.json();

        if (!response.ok) {
          const serverError =
            typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof result.error === "string"
              ? result.error
              : "Announcements could not be loaded.";
          throw new Error(serverError);
        }

        if (
          typeof result !== "object" ||
          result === null ||
          !("messages" in result) ||
          !Array.isArray(result.messages)
        ) {
          throw new Error("The announcement response was invalid.");
        }

        const validMessages = result.messages.filter(isBroadcastMessage);
        if (validMessages.length !== result.messages.length) {
          throw new Error("The announcement response was invalid.");
        }

        if (active) {
          setMessages(validMessages);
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

    void loadMessages();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-[calc(100dvh-72px)] bg-[#05070D] px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-7 flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/15 bg-emerald-400/[0.08] text-emerald-300">
            <Megaphone size={20} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-emerald-300">
              HouseHub
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Announcements
            </h1>
          </div>
        </header>

        {isLoading ? (
          <div className="flex min-h-40 items-center justify-center rounded-2xl border border-white/[0.07] bg-[#0B1424] text-sm text-slate-400">
            <LoaderCircle
              size={18}
              className="mr-2 animate-spin text-emerald-300"
            />
            Loading announcements...
          </div>
        ) : errorMessage ? (
          <p
            role="alert"
            className="rounded-2xl border border-rose-300/15 bg-rose-400/[0.06] p-5 text-sm text-rose-200"
          >
            {errorMessage}
          </p>
        ) : messages.length === 0 ? (
          <section className="rounded-2xl border border-white/[0.07] bg-[#0B1424] px-5 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.03] text-slate-400">
              <MessageCircle size={20} />
            </div>
            <h2 className="mt-4 text-sm font-semibold text-white">
              No announcements yet
            </h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              New messages from HouseHub will appear here.
            </p>
          </section>
        ) : (
          <ul className="space-y-4">
            {messages.map((message) => (
              <li
                key={message.id}
                className="rounded-2xl border border-emerald-300/10 bg-gradient-to-br from-[#102127] to-[#0B1424] p-5 shadow-[0_16px_45px_rgba(0,0,0,0.18)] sm:p-6"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/[0.09] text-emerald-300">
                    <Megaphone size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <h2 className="text-sm font-semibold text-white">
                        HouseHub announcement
                      </h2>
                      <time
                        dateTime={message.created_at}
                        className="text-[11px] text-slate-500"
                      >
                        {formatMessageDate(message.created_at)}
                      </time>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">
                      {message.context}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
