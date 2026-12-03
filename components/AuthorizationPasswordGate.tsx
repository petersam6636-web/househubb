"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import PasswordStrengthFeedback from "@/components/PasswordStrengthFeedback";
import PasswordVisibilityToggle from "@/components/PasswordVisibilityToggle";
import { getErrorMessage } from "@/lib/errorMessage";
import { hashAuthorizationPassword } from "@/lib/authorizationPassword";
import { loadAuthorizationPasswordWithRetry } from "@/lib/authorizationPasswordCheck";
import {
  isStrongPassword,
  PASSWORD_REQUIREMENTS,
  STRONG_PASSWORD_PATTERN,
} from "@/lib/passwordValidation";
import { supabase } from "@/lib/supabase-client";

type AuthorizationPasswordGateProps = {
  onReadinessChange: (ready: boolean) => void;
};

type GateState = "signed-out" | "checking" | "setup" | "ready" | "error";

function getPasswordCheckKey(userId: string) {
  return `househub:authorization-password-checked:${userId}`;
}

function hasPasswordCheck(userId: string) {
  try {
    return sessionStorage.getItem(getPasswordCheckKey(userId)) === "true";
  } catch (error) {
    console.error("Unable to read the link-password session check.", error);
    return false;
  }
}

function rememberPasswordCheck(userId: string) {
  try {
    sessionStorage.setItem(getPasswordCheckKey(userId), "true");
  } catch (error) {
    console.error("Unable to remember the link-password session check.", error);
  }
}

function clearPasswordCheck(userId: string) {
  try {
    sessionStorage.removeItem(getPasswordCheckKey(userId));
  } catch (error) {
    console.error("Unable to clear the link-password session check.", error);
  }
}

export default function AuthorizationPasswordGate({
  onReadinessChange,
}: AuthorizationPasswordGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [state, setState] = useState<GateState>("signed-out");
  const userIdRef = useRef<string | null>(null);
  const [authCheckRun, setAuthCheckRun] = useState(0);
  const [retry, setRetry] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const isAuthenticationPage =
    pathname === "/home/auth" ||
    pathname === "/home/register" ||
    pathname === "/home/resetpassword" ||
    pathname.startsWith("/home/forget");
  const isOpen =
    !isAuthenticationPage &&
    state !== "signed-out" &&
    state !== "ready";

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (state !== "error") return;

    const retryWhenOnline = () => {
      setRetry((current) => current + 1);
    };

    window.addEventListener("online", retryWhenOnline);
    return () => {
      window.removeEventListener("online", retryWhenOnline);
    };
  }, [state]);

  useEffect(() => {
    let mounted = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUserId = session?.user.id ?? null;

      if (event === "INITIAL_SESSION") {
        if (userIdRef.current !== null) return;
        userIdRef.current = nextUserId;
        setUserId(nextUserId);
        if (!nextUserId) {
          setState("signed-out");
          onReadinessChange(false);
          return;
        }

        const alreadyChecked = hasPasswordCheck(nextUserId);
        setState(alreadyChecked ? "ready" : "checking");
        onReadinessChange(alreadyChecked);
        if (!alreadyChecked) {
          setAuthCheckRun((current) => current + 1);
        }
        return;
      }

      if (event === "SIGNED_OUT") {
        if (userIdRef.current) {
          clearPasswordCheck(userIdRef.current);
        }
        userIdRef.current = null;
        setUserId(null);
        setState("signed-out");
        setPassword("");
        setConfirmation("");
        setIsPasswordVisible(false);
        setIsConfirmationVisible(false);
        setFormError(null);
        onReadinessChange(false);
        return;
      }

      if (
        (event !== "SIGNED_IN" && event !== "SIGNED_UP") ||
        !nextUserId
      ) {
        return;
      }

      clearPasswordCheck(nextUserId);
      userIdRef.current = nextUserId;
      setUserId(nextUserId);
      setState("checking");
      setPassword("");
      setConfirmation("");
      setIsPasswordVisible(false);
      setIsConfirmationVisible(false);
      setFormError(null);
      onReadinessChange(false);
      setAuthCheckRun((current) => current + 1);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [onReadinessChange]);

  useEffect(() => {
    let cancelled = false;

    async function checkPassword() {
      if (!userId) {
        setState("signed-out");
        onReadinessChange(false);
        return;
      }

      if (authCheckRun === 0) {
        setState("ready");
        onReadinessChange(true);
        return;
      }

      setState("checking");
      onReadinessChange(false);
      setFormError(null);

      const result = await loadAuthorizationPasswordWithRetry(
        () =>
          supabase
            .from("password")
            .select("id")
            .eq("user_id", userId)
            .maybeSingle(),
        () => cancelled
      );

      if (cancelled || result.cancelled) return;
      const { data } = result;

      setState(data ? "ready" : "setup");
      onReadinessChange(Boolean(data));
      if (data) {
        rememberPasswordCheck(userId);
      } else {
        clearPasswordCheck(userId);
      }
    }

    void checkPassword().catch((error: unknown) => {
      if (cancelled) return;
      setFormError(
        getErrorMessage(error, "Unable to check your authorization settings.")
      );
      if (userId) {
        clearPasswordCheck(userId);
      }
      setState("error");
    });

    return () => {
      cancelled = true;
    };
  }, [authCheckRun, onReadinessChange, retry, userId]);

  async function handleSavePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!isStrongPassword(password)) {
      setFormError(PASSWORD_REQUIREMENTS);
      return;
    }
    if (password !== confirmation) {
      setFormError("The passwords do not match. Please check and try again.");
      return;
    }
    if (!userId) {
      setFormError("Your sign-in session has expired. Please sign in again.");
      return;
    }

    setIsSaving(true);
    try {
      const passwordHash = await hashAuthorizationPassword(password);
      const { error } = await supabase
        .from("password")
        .insert({ user_id: userId, password: passwordHash });

      if (error) {
        if (error.code === "23505") {
          const { data, error: lookupError } = await supabase
            .from("password")
            .select("id")
            .eq("user_id", userId)
            .maybeSingle();

          if (lookupError) throw lookupError;
          if (data) {
            rememberPasswordCheck(userId);
            setState("ready");
            onReadinessChange(true);
            return;
          }
        }
        throw error;
      }

      rememberPasswordCheck(userId);
      setState("ready");
      onReadinessChange(true);
    } catch (error) {
      setFormError(
        getErrorMessage(error, "Unable to save your authorization password.")
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRetry() {
    if (isRetrying) return;

    setIsRetrying(true);
    setFormError(null);
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      const sessionExpired =
        error?.name === "AuthSessionMissingError" ||
        error?.status === 401;

      if (sessionExpired || (!error && !user)) {
        router.replace(
          `/home/auth?next=${encodeURIComponent(pathname)}`
        );
        return;
      }

      if (error) throw error;
      if (!user) {
        router.replace(
          `/home/auth?next=${encodeURIComponent(pathname)}`
        );
        return;
      }

      if (user.id !== userId) {
        if (userId) clearPasswordCheck(userId);
        userIdRef.current = user.id;
        setUserId(user.id);
        setState("checking");
        onReadinessChange(false);
        setAuthCheckRun((current) => current + 1);
        return;
      }

      setRetry((current) => current + 1);
    } catch (error) {
      setFormError(
        getErrorMessage(
          error,
          "Unable to confirm your sign-in. Please try again."
        )
      );
    } finally {
      setIsRetrying(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center overflow-y-auto bg-[#03060c]/85 px-4 py-6 backdrop-blur-md">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="authorization-password-title"
        className="w-full max-w-md rounded-[28px] border border-blue-300/[0.14] bg-gradient-to-b from-[#101d32] to-[#080d18] p-6 text-white shadow-[0_30px_120px_rgba(0,0,0,0.65)] sm:p-8"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-blue-300/20 bg-blue-500/10 text-blue-200">
          {state === "checking" || isSaving || isRetrying ? (
            <LoaderCircle size={23} className="animate-spin" />
          ) : state === "error" ? (
            <AlertCircle size={23} className="text-rose-300" />
          ) : (
            <KeyRound size={23} />
          )}
        </div>

        <p className="mt-5 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-300">
          Account security
        </p>
        <h1
          id="authorization-password-title"
          className="mt-2 text-center text-xl font-bold tracking-tight sm:text-2xl"
        >
          {state === "checking"
            ? "Checking your security"
            : state === "error"
              ? "We couldn't verify your security settings"
              : "Create your link password"}
        </h1>
        <p className="mt-3 text-center text-sm leading-6 text-slate-400">
          {state === "setup"
            ? "Create a password used only to approve account links. It is separate from any password used to access or change data inside a project."
            : state === "error"
              ? "Your settings haven't been changed. We couldn't complete this security check, so we can't continue until it succeeds. Check your connection, then try again."
              : "Please wait while we check your account."}
        </p>

        {state === "setup" && (
          <form onSubmit={handleSavePassword} className="mt-6 space-y-4">
            <label className="block text-left text-xs font-medium text-slate-300">
              Link authorization password
              <div className="relative mt-2">
                <input
                  type={isPasswordVisible ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={8}
                  pattern={STRONG_PASSWORD_PATTERN.source}
                  title={PASSWORD_REQUIREMENTS}
                  required
                  disabled={isSaving}
                  className="min-h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/50 focus:ring-2 focus:ring-blue-400/10 disabled:opacity-60"
                  placeholder="At least 8 characters"
                />
                <PasswordVisibilityToggle
                  visible={isPasswordVisible}
                  onToggle={() =>
                    setIsPasswordVisible((visible) => !visible)
                  }
                  disabled={isSaving}
                  label="link authorization password"
                />
              </div>
              <PasswordStrengthFeedback password={password} />
            </label>
            <label className="block text-left text-xs font-medium text-slate-300">
              Confirm link authorization password
              <div className="relative mt-2">
                <input
                  type={isConfirmationVisible ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  minLength={8}
                  pattern={STRONG_PASSWORD_PATTERN.source}
                  title={PASSWORD_REQUIREMENTS}
                  required
                  disabled={isSaving}
                  className="min-h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/50 focus:ring-2 focus:ring-blue-400/10 disabled:opacity-60"
                  placeholder="Enter it again"
                />
                <PasswordVisibilityToggle
                  visible={isConfirmationVisible}
                  onToggle={() =>
                    setIsConfirmationVisible((visible) => !visible)
                  }
                  disabled={isSaving}
                  label="confirmation password"
                />
              </div>
            </label>

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-300/15 bg-rose-400/[0.07] px-3 py-2.5 text-xs leading-5 text-rose-200"
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
            >
              <ShieldCheck size={17} />
              {isSaving ? "Saving securely..." : "Save link password"}
            </button>
          </form>
        )}

        {state === "error" && (
          <div className="mt-6">
            {formError && (
              <p
                role="alert"
                className="mb-4 rounded-xl border border-rose-300/15 bg-rose-400/[0.07] px-3 py-2.5 text-xs leading-5 text-rose-200"
              >
                {formError}
              </p>
            )}
            <button
              type="button"
              onClick={() => void handleRetry()}
              disabled={isRetrying}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
            >
              {isRetrying ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <ShieldCheck size={17} />
              )}
              {isRetrying ? "Checking your sign-in..." : "Try again"}
            </button>
            <p className="mt-3 text-center text-xs leading-5 text-slate-500">
              This check protects your account links and can’t be skipped.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
