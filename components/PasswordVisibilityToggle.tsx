"use client";

import { Eye, EyeOff } from "lucide-react";

type PasswordVisibilityToggleProps = {
  visible: boolean;
  onToggle: () => void;
  disabled?: boolean;
  label?: string;
  className?: string;
};

export default function PasswordVisibilityToggle({
  visible,
  onToggle,
  disabled = false,
  label = "password",
  className = "",
}: PasswordVisibilityToggleProps) {
  const Icon = visible ? EyeOff : Eye;

  return (
    <button
      type="button"
      aria-label={`${visible ? "Hide" : "Show"} ${label}`}
      aria-pressed={visible}
      disabled={disabled}
      onClick={onToggle}
      className={`absolute right-2 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}
