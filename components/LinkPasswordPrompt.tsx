"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import PasswordStrengthFeedback from "@/components/PasswordStrengthFeedback";
import PasswordVisibilityToggle from "@/components/PasswordVisibilityToggle";
import { verifyAuthorizationPassword } from "@/lib/authorizationPassword";
import { getErrorMessage } from "@/lib/errorMessage";
import { supabase } from "@/lib/supabase-client";
import useApp from "@/lib/useApp";

type LinkPasswordPromptProps = {
  returnTo: string;
  backHref: string;
  expectedUserId?: string;
  onAuthorized: (userId: string) => void;
};

type PromptState = "checking" | "ready" | "error";

export default function LinkPasswordPrompt({
  returnTo,
  backHref,
  expectedUserId,
  onAuthorized,
}: LinkPasswordPromptProps) {
  const router = useRouter();
  const { authorizationPasswordReady } = useApp();
  const [state, setState] = useState<PromptState>("checking");
  const [userId, setUserId] = useState<string | null>(null);
  const [storedPassword, setStoredPassword] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadAuthorizationPassword() {
      setState("checking");
      setErrorMessage(null);

      const { data, error } = await supabase.auth.getUser();
      if (error && error.name !== "AuthSessionMissingError") throw error;

      if (!data.user) {
        router.replace(`/home/auth?next=${encodeURIComponent(returnTo)}`);
        return;
      }

      if (expectedUserId && data.user.id !== expectedUserId) {
        throw new Error(
          "Sign in to the account that owns this QR code to view it."
        );
      }

      if (!authorizationPasswordReady) return;

      const { data: passwordData, error: passwordError } = await supabase
        .from("password")
        .select("password")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (passwordError) throw passwordError;
      if (!passwordData?.password) {
        throw new Error(
          "Create your link password before continuing. Sign out and sign in again if setup was just completed."
        );
      }

      if (cancelled) return;
      setUserId(data.user.id);
      setStoredPassword(passwordData.password);
      setState("ready");
    }

    void loadAuthorizationPassword().catch((error: unknown) => {
      if (cancelled) return;
      setErrorMessage(
        getErrorMessage(error, "Unable to check your link password.")
      );
      setState("error");
    });

    return () => {
      cancelled = true;
    };
  }, [authorizationPasswordReady, expectedUserId, returnTo, retry, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!userId || !storedPassword) {
      setErrorMessage("Your link password could not be loaded. Please try again.");
      return;
    }

    setIsVerifying(true);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (data.user?.id !== userId) {
        throw new Error("Your sign-in session changed. Please start again.");
      }

      const matches = await verifyAuthorizationPassword(password, storedPassword);
      if (!matches) {
        setErrorMessage("That link password does not match. Please try again.");
        return;
      }

      setPassword("");
      onAuthorized(userId);
    } catch (error) {
      setErrorMessage(
        getErrorMessage(error, "Unable to verify your link password.")
      );
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1400] flex items-center justify-center overflow-y-auto bg-[#0B1220]/85 px-4 py-6 backdrop-blur-md">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-password-title"
        className="w-full max-w-md rounded-[28px] border border-blue-300/[0.14] bg-gradient-to-b from-[#101d32] to-[#080d18] p-6 text-white shadow-[0_30px_120px_rgba(0,0,0,0.65)] sm:p-8"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-blue-300/20 bg-blue-500/10 text-blue-200">
          {state === "checking" || isVerifying ? (
            <LoaderCircle size={23} className="animate-spin" />
          ) : state === "error" ? (
            <AlertCircle size={23} className="text-rose-300" />
          ) : (
            <KeyRound size={23} />
          )}
        </div>

        <p className="mt-5 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-300">
          Link security
        </p>
        <h1
          id="link-password-title"
          className="mt-2 text-center text-xl font-bold tracking-tight sm:text-2xl"
        >
          {state === "checking"
            ? "Checking your account"
            : state === "error"
              ? "Unable to verify your account"
              : "Confirm it’s you"}
        </h1>
        <p className="mt-3 text-center text-sm leading-6 text-slate-400">
          Enter your link authorization password to continue. This is separate
          from the password for an individual project.
        </p>

        {state === "ready" && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block text-left text-xs font-medium text-slate-300">
              Link authorization password
              <div className="relative mt-2">
                <input
                  type={isPasswordVisible ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={isVerifying}
                  className="min-h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 pr-12 text-sm text-white outline-none transition focus:border-blue-400/50 focus:ring-2 focus:ring-blue-400/10 disabled:opacity-60"
                  placeholder="Enter your link password"
                />
                <PasswordVisibilityToggle
                  visible={isPasswordVisible}
                  onToggle={() =>
                    setIsPasswordVisible((visible) => !visible)
                  }
                  disabled={isVerifying}
                  label="link authorization password"
                />
              </div>
              <PasswordStrengthFeedback
                password={password}
                existingPassword
              />
            </label>
            {errorMessage && (
              <p
                role="alert"
                className="rounded-xl border border-rose-300/15 bg-rose-400/[0.07] px-3 py-2.5 text-xs leading-5 text-rose-200"
              >
                {errorMessage}
              </p>
            )}
            <button
              type="submit"
              disabled={isVerifying || !password}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
            >
              {isVerifying ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <ShieldCheck size={17} />
              )}
              {isVerifying ? "Verifying..." : "Continue securely"}
            </button>
          </form>
        )}

        {state === "error" && (
          <div className="mt-6">
            {errorMessage && (
              <p
                role="alert"
                className="mb-4 rounded-xl border border-rose-300/15 bg-rose-400/[0.07] px-3 py-2.5 text-xs leading-5 text-rose-200"
              >
                {errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => setRetry((current) => current + 1)}
              className="min-h-12 w-full rounded-xl border border-white/10 bg-white/[0.04] text-sm font-semibold text-white transition hover:bg-white/[0.08]"
            >
              Try again
            </button>
          </div>
        )}

        <Link
          href={backHref}
          className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
        >
          <ArrowLeft size={15} />
          Back
        </Link>
      </section>
    </div>
  );
}
