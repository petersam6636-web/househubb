import {
  isStrongPassword,
  PASSWORD_REQUIREMENTS,
} from "@/lib/passwordValidation";

type PasswordStrengthFeedbackProps = {
  password: string;
  existingPassword?: boolean;
};

export default function PasswordStrengthFeedback({
  password,
  existingPassword = false,
}: PasswordStrengthFeedbackProps) {
  if (existingPassword) return null;

  const isStrong = isStrongPassword(password);

  return (
    <div className="mt-1.5 space-y-0.5 text-[10px] leading-4">
      {password.length > 0 && (
        <p
          aria-live="polite"
          className={
            isStrong
              ? "font-medium text-emerald-300"
              : "font-medium text-rose-300"
          }
        >
          {isStrong ? "Strong password" : "Weak password"}
        </p>
      )}
      <p className="text-slate-500">{PASSWORD_REQUIREMENTS}</p>
    </div>
  );
}
