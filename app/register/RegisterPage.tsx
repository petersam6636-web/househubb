
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import gsap from 'gsap'
import {useGSAP} from '@gsap/react';
import { supabase } from "@/lib/supabase-client";
import PasswordStrengthFeedback from "@/components/PasswordStrengthFeedback";
import PasswordVisibilityToggle from "@/components/PasswordVisibilityToggle";
import { getAdminPath } from "@/lib/adminAccess";
import { getSafeAuthReturnPath } from "@/lib/authRedirect";
import {
  isStrongPassword,
  PASSWORD_REQUIREMENTS,
  STRONG_PASSWORD_PATTERN,
} from "@/lib/passwordValidation";

type AuthMode = "signin" | "signup";
type PendingAction = "email" | null;

function getPostAuthPath() {
  const nextPath = new URLSearchParams(window.location.search).get("next");

  return getSafeAuthReturnPath(nextPath) ?? "/home";
}

export default function RegisterPage() {
  const router = useRouter();
  const pageRef = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState<"error" | "success">("error");



  const setError = (message: string) => {
    setFeedbackType("error");
    setFeedback(message);
  };

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback("");
    if (mode === "signup" && !isStrongPassword(password)) {
      setError(PASSWORD_REQUIREMENTS);
      return;
    }

    setPendingAction("email");

    try {
      const postAuthPath = getPostAuthPath();

      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setError(error.message);
          return;
        }

        if (!data.user) {
          setError("Sign in succeeded, but no user account was returned.");
          return;
        }

        router.replace(
          getAdminPath(data.user.id) ??
            `/home/project?next=${encodeURIComponent(postAuthPath)}`
        );
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: new URL(
            postAuthPath,
            window.location.origin
          ).toString(),
        },
      });

      if (error) {
        setError(error.message);
        return;
      }

      if (data.session) {
        const adminPath = data.user ? getAdminPath(data.user.id) : null;
        router.replace(
          adminPath ??
            `/home/project?next=${encodeURIComponent(postAuthPath)}`
        );
        return;
      }

      setFeedbackType("success");
      setFeedback(
        "Check your email for a confirmation link. After confirming, you will return to finish connecting your account."
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to complete your request.");
    } finally {
      setPendingAction(null);
    }
  };

  const switchMode = () => {
    setMode((currentMode) => (currentMode === "signin" ? "signup" : "signin"));
    setIsPasswordVisible(false);
    setFeedback("");
  };

  const isPending = pendingAction !== null;

  useGSAP(() => {
    gsap.fromTo(".register-card", {
      scale: 0.96,
      opacity: 0,
    }, {
      scale: 1,
      opacity: 1,
      duration: 0.2,
      ease: "power2.out",
    });
  }, { scope: pageRef, dependencies: [mode] });

  return (
    <main ref={pageRef} className="register-page">
      <section className="register-card" aria-labelledby="auth-heading">
        <div className="register-brand">
          <Link href="/home" className="register-brand-link" aria-label="HouseHub home">
            <Image
              src="/househub_logo.png"
              alt=""
              width={48}
              height={48}
              priority
            />
            <span>HouseHub</span>
          </Link>
        </div>

        <header className="form-heading">
          <p className="form-eyebrow">WELCOME HOME</p>
          <h1 id="auth-heading">
            {mode === "signin" ? "Sign in to " : "Create your "}
            <span>{mode === "signin" ? "HouseHub" : "account"}</span>
          </h1>
          <p>
            {mode === "signin"
              ? "Your home, thoughtfully connected."
              : "A simpler way to manage your home."}
          </p>
        </header>

        <form className="auth-form" onSubmit={handleEmailSubmit}>
          <div className="form-field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="form-field">
            <div className="password-label-row">
              <label htmlFor="password">Password</label>
            </div>
            <div className="password-input-wrap">
              <input
                id="password"
                type={isPasswordVisible ? "text" : "password"}
                name="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={mode === "signup" ? 8 : 6}
                pattern={
                  mode === "signup"
                    ? STRONG_PASSWORD_PATTERN.source
                    : undefined
                }
                title={mode === "signup" ? PASSWORD_REQUIREMENTS : undefined}
                required
                disabled={isPending}
              />
              <PasswordVisibilityToggle
                visible={isPasswordVisible}
                onToggle={() => setIsPasswordVisible((visible) => !visible)}
                disabled={isPending}
                className="register-password-toggle"
              />
            </div>
            <PasswordStrengthFeedback
              password={password}
              existingPassword={mode === "signin"}
            />
          </div>

          {feedback && (
            <p
              className={`auth-feedback ${feedbackType === "success" ? "auth-success" : "auth-error"}`}
              role={feedbackType === "error" ? "alert" : "status"}
            >
              {feedback}
            </p>
          )}

          <button className="submit-button" type="submit" disabled={isPending}>
            {pendingAction === "email"
              ? "Please wait..."
              : mode === "signin"
                ? "Sign in"
                : "Sign up"}
          </button>
        </form>

        <p className="auth-switch">
          {mode === "signin" ? "New to HouseHub?" : "Already have an account?"}
          <button type="button" onClick={switchMode} disabled={isPending}>
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </section>
    </main>
  );
}
