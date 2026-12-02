"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";

import PasswordVisibilityToggle from "@/components/PasswordVisibilityToggle";
import { getErrorMessage } from "@/lib/errorMessage";
import { supabase } from "@/lib/supabase-client";

type FoundStudent = {
  id: string;
  full_name: string;
  index_number: string | null;
  profile_image: string | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function FindPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get("id") ?? searchParams.get("projectId");
  const [fullName, setFullName] = useState("");
  const [emergencyNumber, setEmergencyNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [foundStudents, setFoundStudents] = useState<FoundStudent[]>([]);
  const [isResultsOpen, setIsResultsOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  async function handleFindStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFoundStudents([]);
    setIsResultsOpen(false);

    if (!projectId || !uuidPattern.test(projectId)) {
      setErrorMessage("This project link is invalid or unavailable.");
      return;
    }

    if (!fullName.trim() || !emergencyNumber.trim() || !password) {
      setErrorMessage("Enter your name, emergency number, and student password.");
      return;
    }

    setIsSearching(true);
    try {
      const { data, error } = await supabase
        .from("student_details")
        .select("id, full_name, index_number, profile_image")
        .eq("project_id", projectId)
        .eq("full_name", fullName.trim())
        .eq("emergency_number", emergencyNumber.trim())
        .eq("password", password);

      if (error) throw error;

      if (!data?.length) {
        setErrorMessage(
          "We could not find a student matching those details in this project."
        );
        return;
      }

      setFoundStudents(data);
      setIsResultsOpen(true);
      setPassword("");
      setIsPasswordVisible(false);
    } catch (error) {
      console.error("Unable to find student results.", error);
      setErrorMessage(
        getErrorMessage(error, "Unable to search this project's students.")
      );
    } finally {
      setIsSearching(false);
    }
  }

  async function openStudentResults(student: FoundStudent) {
    if (!projectId) return;

    try {
      const access = {
        projectId,
        studentId: student.id,
        createdAt: Date.now(),
      };
      sessionStorage.setItem(
        `househub:shared-student:${projectId}:${student.id}`,
        JSON.stringify(access)
      );
      setIsResultsOpen(false);
      router.push(
        `/home/shared-student?projectId=${encodeURIComponent(
          projectId
        )}&studentId=${encodeURIComponent(student.id)}`
      );
    } catch (error) {
      console.error("Unable to open the student results page.", error);
      setErrorMessage(
        getErrorMessage(error, "Unable to open the student results page.")
      );
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0b1220] px-4 py-4 text-white">
      <div className="mx-auto w-full max-w-6xl">
        <section className="mx-auto w-full max-w-md rounded-[26px] border border-blue-400/[0.12] bg-gradient-to-br from-[#11203A] via-[#0B1424] to-[#080D18] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.28)] sm:p-6">
          <Link
            href="/home/settings"
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition hover:border-blue-400/25 hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={14} />
            Settings
          </Link>

          <div className="mx-auto mt-3 flex size-12 items-center justify-center rounded-2xl border border-blue-300/15 bg-blue-500/[0.08] text-blue-300">
            <GraduationCap size={21} />
          </div>
          <p className="mt-3 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">
            Student results
          </p>
          <h1 className="mt-1.5 text-center text-xl font-bold tracking-tight sm:text-2xl">
            Find your student record
          </h1>
          <p className="mt-1.5 text-center text-xs leading-5 text-slate-400 sm:text-sm">
            Enter the same details registered with your housemaster. Your
            information is checked only in the selected project.
          </p>

          <form onSubmit={handleFindStudent} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="student-full-name"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Student name
              </label>
              <input
                id="student-full-name"
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
                disabled={isSearching}
                placeholder="Enter your registered name"
                className="h-11 w-full rounded-xl border border-white/[0.08] bg-[#080F1B] px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="student-emergency-number"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Emergency number
              </label>
              <input
                id="student-emergency-number"
                type="tel"
                autoComplete="tel"
                value={emergencyNumber}
                onChange={(event) => setEmergencyNumber(event.target.value)}
                required
                disabled={isSearching}
                placeholder="Enter your registered emergency number"
                className="h-11 w-full rounded-xl border border-white/[0.08] bg-[#080F1B] px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="student-find-password"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Student password
              </label>
              <div className="relative">
                <input
                  id="student-find-password"
                  type={isPasswordVisible ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={isSearching}
                  placeholder="Enter your student password"
                  className="h-11 w-full rounded-xl border border-white/[0.08] bg-[#080F1B] px-4 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 disabled:opacity-60"
                />
                <PasswordVisibilityToggle
                  visible={isPasswordVisible}
                  onToggle={() =>
                    setIsPasswordVisible((visible) => !visible)
                  }
                  disabled={isSearching}
                  label="student password"
                />
              </div>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-xl border border-rose-300/15 bg-rose-400/[0.06] px-3.5 py-3 text-xs leading-5 text-rose-200"
              >
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
            >
              {isSearching ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Search size={17} />
              )}
              {isSearching ? "Finding your record..." : "Find my record"}
            </button>
          </form>

        </section>
      </div>
      {isResultsOpen && foundStudents.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-match-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setIsResultsOpen(false)}
        >
          <section
            className="relative max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-blue-400/15 bg-[#0B1424] p-5 text-white shadow-2xl shadow-black/50 sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsResultsOpen(false)}
              aria-label="Close student matches"
              className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
            >
              <X size={17} />
            </button>
            <div className="pr-10">
              <h2 id="student-match-title" className="text-lg font-semibold">
                {foundStudents.length === 1
                  ? "Student record found"
                  : `${foundStudents.length} matching student records`}
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                {foundStudents.length > 1
                  ? "Check each profile photo and select the student whose record you need."
                  : "Confirm this is your record to continue."}
              </p>
            </div>
            <div className="mt-4 space-y-2.5">
              {foundStudents.map((student) => (
                <article
                  key={student.id}
                  className="flex items-center gap-3 rounded-2xl border border-blue-400/15 bg-white/[0.025] p-3"
                >
                  {student.profile_image ? (
                    <button
                      type="button"
                      onClick={() => setImagePreview(student.profile_image)}
                      aria-label={`View ${student.full_name}'s photo larger`}
                      className="size-14 shrink-0 overflow-hidden rounded-xl border border-white/10"
                    >
                      <img
                        src={student.profile_image}
                        alt={`${student.full_name} profile`}
                        className="size-full object-cover"
                      />
                    </button>
                  ) : (
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-blue-300/15 bg-blue-500/10 text-blue-200">
                      <GraduationCap size={22} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {student.full_name}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {student.index_number || "Index number not provided"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openStudentResults(student)}
                    aria-label={`Open ${student.full_name}'s record`}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition hover:bg-blue-500"
                  >
                    Open <ArrowRight size={14} />
                  </button>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
      {imagePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Student profile photo preview"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setImagePreview(null)}
        >
          <button
            type="button"
            aria-label="Close enlarged photo"
            onClick={() => setImagePreview(null)}
            className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full border border-white/15 bg-[#0B1424] text-xl text-white"
          >
            <X size={19} />
          </button>
          <img
            src={imagePreview}
            alt="Enlarged student profile"
            className="max-h-[85dvh] max-w-[90vw] rounded-2xl object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </main>
  );
}
