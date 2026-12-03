"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, X } from "lucide-react";

import {
  fetchProjectSchedulingFieldsForUser,
  getErrorMessage,
} from "@/lib/projectService";
import { isScheduleDateDue } from "@/lib/jobScheduling";
import { supabase } from "@/lib/supabase-client";
import useApp from "@/lib/useApp";
import type { DailyJob, PartTimeJob } from "@/types";

type JobType = "daily" | "part-time";

type JobCreateModalProps = {
  jobType: JobType;
  projectId: string;
  scheduledDays: string[];
  scheduledNextRunAt?: string | null;
  onClose: () => void;
  onCreated: (job: DailyJob | PartTimeJob) => void;
};

type JobFormValues = {
  job_name: string;
  description: string;
  level: string;
  semester: string;
  start_time: string;
  end_time: string;
};

function createInitialValues(): JobFormValues {
  return {
    job_name: "",
    description: "",
    level: "",
    semester: "All",
    start_time: "",
    end_time: "",
  };
}

function formatScheduleDate(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  let date: Date;

  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    date = new Date(Number(year), Number(month) - 1, Number(day));

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

const inputClass =
  "h-11 w-full rounded-xl border border-white/[0.08] bg-[#080D18] px-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500/50";

export default function JobCreateModal({
  jobType,
  projectId,
  scheduledDays,
  scheduledNextRunAt,
  onClose,
  onCreated,
}: JobCreateModalProps) {
  const { authenticatedId } = useApp();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<JobFormValues>(createInitialValues);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<string | null>(null);

  const isDaily = jobType === "daily";
  const jobLabel = isDaily ? "daily job" : "part-time job";
  const nextRunAt = blockedUntil ?? scheduledNextRunAt ?? null;
  const isScheduleLocked =
    Boolean(nextRunAt) && !isScheduleDateDue(nextRunAt);
  const formattedNextRunDate = nextRunAt
    ? formatScheduleDate(nextRunAt)
    : null;
  const canContinue =
    form.job_name.trim().length > 0 && form.level.trim().length > 0;
  const canSubmit = form.semester.trim().length > 0;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  const updateField = <K extends keyof JobFormValues>(
    field: K,
    value: JobFormValues[K]
  ) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isScheduleLocked) return;

    if (step === 0) {
      if (!canContinue) return;
      setStep(1);
      return;
    }

    if (!canSubmit || isSubmitting) return;

    if (!authenticatedId) {
      setError("Sign in again before creating a job.");
      return;
    }

    setIsSubmitting(true);

    try {
      const currentSchedule =
        await fetchProjectSchedulingFieldsForUser(
          authenticatedId,
          projectId
        );

      if (!currentSchedule) {
        throw new Error("This project could not be found.");
      }

      const latestNextRunAt = isDaily
        ? currentSchedule.daily_next_ran_at
        : currentSchedule.part_time_next_run_at;

      if (
        latestNextRunAt &&
        !isScheduleDateDue(latestNextRunAt)
      ) {
        setBlockedUntil(latestNextRunAt);
        return;
      }

      const table = isDaily ? "daily_jobs" : "part_time_jobs";
      const { data: existingJobs, error: existingJobsError } =
        await supabase
          .from(table)
          .select("job_name")
          .eq("project_id", projectId);

      if (existingJobsError) throw existingJobsError;

      const normalizedJobName = form.job_name.trim().toLocaleLowerCase();
      const duplicate = existingJobs?.some(
        (job) =>
          job.job_name?.trim().toLocaleLowerCase() ===
          normalizedJobName
      );

      if (duplicate) {
        setError(
          `A ${jobLabel} named "${form.job_name.trim()}" already exists. Choose a different name.`
        );
        return;
      }

      if (isDaily) {
        const jobDetails = {
          project_id: projectId,
          job_name: form.job_name.trim(),
          description: form.description.trim() || null,
          level: form.level.trim(),
          semester: form.semester.trim(),
          start_time: form.start_time || null,
          end_time: form.end_time || null,
        };
        const { data, error: insertError } = await supabase
          .from("daily_jobs")
          .insert(jobDetails)
          .select("id, created_at")
          .single();

        if (insertError) throw insertError;
        if (!data) throw new Error("The new daily job was not returned.");

        const createdJob: DailyJob = {
          ...jobDetails,
          id: data.id,
          created_at: data.created_at,
        };

        onCreated(createdJob);
      } else {
        const jobDetails = {
          project_id: projectId,
          job_name: form.job_name.trim(),
          description: form.description.trim() || null,
          level: form.level.trim(),
          semester: form.semester.trim(),
          job_day: scheduledDays.slice(0, 2).join("/"),
          start_time: form.start_time || null,
          end_time: form.end_time || null,
        };
        const { data, error: insertError } = await supabase
          .from("part_time_jobs")
          .insert(jobDetails)
          .select("id, created_at")
          .single();

        if (insertError) throw insertError;
        if (!data) throw new Error("The new part-time job was not returned.");

        const createdJob: PartTimeJob = {
          ...jobDetails,
          id: data.id,
          created_at: data.created_at,
        };

        onCreated(createdJob);
      }

      onClose();
    } catch (submitError) {
      console.error("Unable to create job.", submitError);
      setError(getErrorMessage(submitError, "Unable to create this job."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-job-title"
        className="w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.1] bg-[#0B1220] shadow-2xl shadow-black/50"
        style={{ animation: "jobModalIn 200ms ease-out both" }}
      >
        <style>{`
          @keyframes jobModalIn {
            from { opacity: 0; transform: scale(0); }
            to { opacity: 1; transform: scale(1); }
          }
        `}</style>

        <div className="flex items-center justify-between border-b border-white/[0.07] p-5">
          <div>
            <h2
              id="create-job-title"
              className="text-lg font-bold text-white"
            >
              {isScheduleLocked
                ? `${jobLabel} already scheduled`
                : `Create ${jobLabel}`}
            </h2>
            {!isScheduleLocked && (
              <p className="mt-1 text-xs text-slate-400">
                Step {step + 1} of 2
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close create job dialog"
            className="rounded-xl border border-white/[0.07] bg-[#080D18] p-2 text-slate-400 transition hover:text-white disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        {isScheduleLocked ? (
          <div className="space-y-4 p-5">
            <div className="flex items-start gap-3 rounded-2xl border border-amber-400/15 bg-amber-500/[0.05] p-4">
              <AlertCircle
                size={18}
                className="mt-0.5 shrink-0 text-amber-300"
              />
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  {jobLabel} scheduling is already active
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  You can add another {jobLabel} after the next
                  schedule date
                  {formattedNextRunDate
                    ? ` (${formattedNextRunDate})`
                    : " is corrected"}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-white/[0.08] bg-[#080D18] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:text-white"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div
              key={step}
              className="space-y-4 p-5"
              style={{ animation: "jobModalIn 200ms ease-out both" }}
            >
            {step === 0 ? (
              <>
                <div>
                  <label
                    htmlFor="job-name"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Job name
                  </label>
                  <input
                    id="job-name"
                    required
                    value={form.job_name}
                    onChange={(event) =>
                      updateField("job_name", event.target.value)
                    }
                    placeholder="Enter a job name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-description"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Description
                  </label>
                  <textarea
                    id="job-description"
                    rows={2}
                    value={form.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    placeholder="Add a short description (optional)"
                    className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#080D18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500/50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-level"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Level
                  </label>
                  <select
                    id="job-level"
                    required
                    value={form.level}
                    onChange={(event) =>
                      updateField("level", event.target.value)
                    }
                    className={`${inputClass} [color-scheme:dark]`}
                  >
                    <option value="">Select a level</option>
                    <option value="100">100</option>
                    <option value="200">200</option>
                    <option value="300">300</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="job-semester"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Semester
                  </label>
                  <input
                    id="job-semester"
                    required
                    value={form.semester}
                    onChange={(event) =>
                      updateField("semester", event.target.value)
                    }
                    placeholder="All"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-start-time"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    Start time
                  </label>
                  <input
                    id="job-start-time"
                    type="time"
                    value={form.start_time}
                    onChange={(event) =>
                      updateField("start_time", event.target.value)
                    }
                    className={`${inputClass} [color-scheme:dark]`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="job-end-time"
                    className="mb-2 block text-xs font-medium text-slate-300"
                  >
                    End time
                  </label>
                  <input
                    id="job-end-time"
                    type="time"
                    value={form.end_time}
                    onChange={(event) =>
                      updateField("end_time", event.target.value)
                    }
                    className={`${inputClass} [color-scheme:dark]`}
                  />
                </div>
              </>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] p-3 text-xs text-red-300">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              {step === 0 ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-white/[0.08] bg-[#080D18] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:text-white"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(0);
                  }}
                  disabled={isSubmitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#080D18] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:text-white disabled:opacity-40"
                >
                  <ArrowLeft size={15} />
                  Back
                </button>
              )}

              {step === 0 ? (
                <button
                  type="submit"
                  disabled={!canContinue}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continue
                  <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSubmit || isSubmitting}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? "Creating..." : `Create ${jobLabel}`}
                </button>
              )}
            </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
