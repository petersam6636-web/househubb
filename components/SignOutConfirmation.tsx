"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, LoaderCircle, LogOut, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/errorMessage";
import { supabase } from "@/lib/supabase-client";

type Props = {
  children?: ReactNode;
  className: string;
  redirectTo?: string;
};

export default function SignOutConfirmation({
  children = "Sign out",
  className,
  redirectTo = "/",
}: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSigningOut) setIsOpen(false);
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen, isSigningOut]);

  async function handleSignOut() {
    if (isSigningOut) return;

    setIsSigningOut(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      router.replace(redirectTo);
      router.refresh();
    } catch (error) {
      console.error("Unable to sign out.", error);
      setErrorMessage(
        getErrorMessage(error, "Unable to sign out. Please try again.")
      );
      setIsSigningOut(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setErrorMessage(null);
          setIsOpen(true);
        }}
        className={className}
      >
        {children}
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSigningOut) {
                setIsOpen(false);
              }
            }}
          >
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="sign-out-title"
              aria-describedby="sign-out-description"
              className="w-full max-w-sm rounded-3xl border border-white/[0.09] bg-[#0B1424] p-6 text-white shadow-[0_28px_90px_rgba(0,0,0,0.65)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-red-400/15 bg-red-500/[0.08] text-red-300">
                  <LogOut size={19} />
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isSigningOut}
                  aria-label="Close sign-out confirmation"
                  className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:text-white disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>

              <h2
                id="sign-out-title"
                className="mt-5 text-lg font-semibold tracking-tight"
              >
                Sign out of HouseHub?
              </h2>
              <p
                id="sign-out-description"
                className="mt-2 text-sm leading-6 text-slate-400"
              >
                You can sign back in whenever you are ready.
              </p>

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-4 flex gap-2 rounded-xl border border-red-400/15 bg-red-500/[0.06] p-3 text-xs leading-5 text-red-300"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {errorMessage}
                </p>
              )}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isSigningOut}
                  className="min-h-11 flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-sm font-medium text-slate-300 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={isSigningOut}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-500/90 px-4 text-sm font-semibold text-white transition hover:bg-red-400 disabled:cursor-wait disabled:opacity-60"
                >
                  {isSigningOut && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}
                  {isSigningOut ? "Signing out..." : "Sign out"}
                </button>
              </div>
            </section>
          </div>,
          document.body
        )}
    </>
  );
}
