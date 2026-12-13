"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CalendarClock,
  CheckCircle2,
  LoaderCircle,
  Users,
  X,
} from "lucide-react";

import {
  fetchProjectForUser,
  getErrorMessage,
} from "@/lib/projectService";
import {
  isScheduleDateDue,
  scheduleProjectJobs,
} from "@/lib/jobScheduling";
import useApp from "@/lib/useApp";
import type { ProjectWithRelations } from "@/types";

type JobType = "daily" | "part_time";
type FlowStage = "choose" | "confirm" | "running" | "done";

type JobSchedulingModalProps = {
  project: ProjectWithRelations;
  onClose: () => void;
};

function getNextEligibleDate(
  project: ProjectWithRelations,
  jobType: JobType
) {
  return jobType === "daily"
    ? project.daily_next_ran_at ?? null
    : project.part_time_next_run_at;
}

function parseScheduleDate(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  return dateOnly
    ? new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3])
      )
    : new Date(value);
}

function formatDate(value: string) {
  const date = parseScheduleDate(value);

  if (Number.isNaN(date.getTime())) return "an unavailable date";

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
  });
}

function formatTimeLeft(milliseconds: number) {
  if (milliseconds <= 0) return "Available now";

  const totalSeconds = Math.ceil(milliseconds / 1_000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return [
    days > 0 ? `${days}d` : null,
    hours > 0 ? `${hours}h` : null,
    minutes > 0 ? `${minutes}m` : null,
    seconds > 0 ? `${seconds}s` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

function getScheduleErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.trim()
  ) {
    return error.message;
  }

  return getErrorMessage(
    error,
    "Unable to schedule jobs for this project."
  );
}

export default function JobSchedulingModal({
  project,
  onClose,
}: JobSchedulingModalProps) {
  const { authenticatedId, setProjects } = useApp();
  const [stage, setStage] = useState<FlowStage>("choose");
  const [selectedJobType, setSelectedJobType] =
    useState<JobType | null>(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [scheduleResult, setScheduleResult] = useState<{
    assignedCount: number;
    nextEligibleAt: string | null;
    warning: string | null;
  } | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (stage !== "confirm" && stage !== "done") return;

    const timerId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [stage]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && stage !== "running") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, stage]);

  const selectedTypeName =
    selectedJobType === "daily" ? "daily" : "part-time";
  const selectedJobs =
    selectedJobType === "daily"
      ? project.daily_jobs
      : project.part_time_jobs;
  const existingAssignments = selectedJobType
    ? project.students.filter((student) =>
        selectedJobType === "daily"
          ? (student.semester_jobs ?? []).some(
              (assignment) => assignment.job_type === "daily"
            )
          : student.part_time_jobs.some(
              (assignment) => assignment.job_type === "part_time"
            )
      ).length
    : 0;
  const unassignedStudentCount =
    selectedJobType === null
      ? 0
      : Math.max(project.students.length - existingAssignments, 0);
  const allStudentsAssigned =
    project.students.length > 0 && unassignedStudentCount === 0;
  const projectNextEligibleAt =
    selectedJobType === null
      ? null
      : getNextEligibleDate(project, selectedJobType);
  const missingCooldownColumn =
    selectedJobType === "daily"
      ? project.daily_next_ran_at === undefined
      : selectedJobType === "part_time" &&
        project.part_time_next_run_at === undefined;
  const nextEligibleAt =
    scheduleResult?.nextEligibleAt ?? projectNextEligibleAt;
  const nextEligibleTime = nextEligibleAt
    ? parseScheduleDate(nextEligibleAt).getTime()
    : null;
  const hasInvalidScheduleDate =
    nextEligibleAt !== null &&
    nextEligibleAt !== undefined &&
    (nextEligibleTime === null ||
      !Number.isFinite(nextEligibleTime));
  const nextScheduleDateIsDue =
    nextEligibleAt !== null &&
    nextEligibleAt !== undefined &&
    isScheduleDateDue(nextEligibleAt, new Date(now));
  const canScheduleNewCycle =
    Boolean(nextEligibleAt) && nextScheduleDateIsDue;
  const studentsToScheduleCount = canScheduleNewCycle
    ? project.students.length
    : unassignedStudentCount;
  const millisecondsLeft =
    nextEligibleAt &&
    !nextScheduleDateIsDue &&
    nextEligibleTime !== null &&
    Number.isFinite(nextEligibleTime)
      ? Math.max(nextEligibleTime - now, 0)
      : 0;
  const canSchedule =
    selectedJobs.length > 0 &&
    project.students.length > 0 &&
    (unassignedStudentCount > 0 || canScheduleNewCycle) &&
    !missingCooldownColumn &&
    !hasInvalidScheduleDate &&
    millisecondsLeft === 0;

  const chooseJobType = (jobType: JobType) => {
    setSelectedJobType(jobType);
    setScheduleResult(null);
    setError(null);
    setProgress(0);
    setStage("confirm");
  };

  const handleSchedule = async () => {
    if (!selectedJobType || isScheduling || !canSchedule) return;

    if (!authenticatedId) {
      setError("Sign in again before scheduling project jobs.");
      return;
    }

    setIsScheduling(true);
    setError(null);
    setProgress(12);
    setStage("running");

    try {
      const result = await scheduleProjectJobs(
        project.id,
        selectedJobType,
        true
      );

      if (result.next_eligible_at) {
        setProjects((currentProjects) =>
          currentProjects.map((currentProject) =>
            currentProject.id === project.id
              ? selectedJobType === "daily"
                ? {
                    ...currentProject,
                    daily_next_ran_at: result.next_eligible_at,
                  }
                : {
                    ...currentProject,
                    part_time_next_run_at: result.next_eligible_at,
                  }
              : currentProject
          )
        );
      }

      if (result.cooldown_active) {
        setScheduleResult({
          assignedCount: 0,
          nextEligibleAt: result.next_eligible_at,
          warning: null,
        });
        setError(
          `This project can schedule ${selectedTypeName} jobs again on ${formatDate(
            result.next_eligible_at ?? ""
          )}.`
        );
        setStage("confirm");
        return;
      }

      if (result.no_jobs || result.no_students) {
        setScheduleResult({
          assignedCount: 0,
          nextEligibleAt: result.next_eligible_at,
          warning: result.no_jobs
            ? "Add jobs to this project before scheduling."
            : "Add students to this project before scheduling.",
        });
        setProgress(100);
        setStage("done");
        return;
      }

      setProgress(68);
      let refreshWarning = result.warning ?? null;

      try {
        const refreshedProject = await fetchProjectForUser(
          authenticatedId,
          project.id
        );

        if (!refreshedProject) {
          throw new Error("The project could not be refreshed.");
        }

        setProjects((currentProjects) => [
          ...currentProjects.filter(
            (currentProject) =>
              currentProject.id !== refreshedProject.id
          ),
          refreshedProject,
        ]);
      } catch (refreshError) {
        console.error(
          "Unable to refresh the scheduled project.",
          refreshError
        );
        refreshWarning = [
          refreshWarning,
          `Jobs were scheduled, but the dashboard could not refresh: ${getErrorMessage(
            refreshError,
            "refresh failed"
          )}`,
        ]
          .filter(Boolean)
          .join(" ");
      }

      setScheduleResult({
        assignedCount: result.assigned_count,
        nextEligibleAt: result.next_eligible_at,
        warning: refreshWarning,
      });
      setProgress(100);
      setStage("done");
    } catch (scheduleError) {
      console.error("Unable to schedule project jobs.", scheduleError);
      setError(getScheduleErrorMessage(scheduleError));
      setProgress(0);
      setStage("confirm");
    } finally {
      setIsScheduling(false);
    }
  };

  const progressStyle = {
    width: `${progress}%`,
  } satisfies CSSProperties;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-jobs-title"
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/[0.1] bg-[#0B1220] shadow-2xl shadow-black/50"
        style={{ animation: "jobScheduleModalIn 200ms ease-out both" }}
      >
        <style>{`
          @keyframes jobScheduleModalIn {
            from { opacity: 0; transform: scale(0); }
            to { opacity: 1; transform: scale(1); }
          }
        `}</style>

        <div className="flex items-center justify-between border-b border-white/[0.07] p-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
              {stage === "choose"
                ? "Job assignment"
                : stage === "confirm"
                  ? "Review schedule"
                  : stage === "running"
                    ? "Scheduling jobs"
                    : "Schedule complete"}
            </p>
            <h2
              id="schedule-jobs-title"
              className="mt-1 text-lg font-bold text-white"
            >
              Schedule jobs
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isScheduling}
            aria-label="Close job scheduling"
            className="rounded-xl border border-white/[0.07] bg-[#080D18] p-2 text-slate-400 transition hover:text-white disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <div
          key={stage}
          className="space-y-5 p-5"
          style={{ animation: "jobScheduleModalIn 200ms ease-out both" }}
        >
          {stage === "choose" && (
            <>
              <p className="text-sm leading-6 text-slate-400">
                Choose which jobs you want to share among this
                project&apos;s students.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => chooseJobType("daily")}
                  className="group flex min-h-28 flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.07] bg-[#0B1424] p-4 text-center outline-none transition hover:border-blue-400/25 hover:bg-blue-500/[0.06] focus-visible:ring-0"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-400 transition-colors group-hover:bg-blue-500/[0.14]">
                    <CalendarDays size={19} />
                  </span>
                  <span className="text-sm font-semibold text-slate-200 group-hover:text-white">
                    Daily jobs
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => chooseJobType("part_time")}
                  className="group flex min-h-28 flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.07] bg-[#0B1424] p-4 text-center outline-none transition hover:border-cyan-400/25 hover:bg-cyan-500/[0.05] focus-visible:ring-0"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/[0.12] bg-cyan-500/[0.08] text-cyan-300 transition-colors group-hover:bg-cyan-500/[0.14]">
                    <BriefcaseBusiness size={19} />
                  </span>
                  <span className="text-sm font-semibold text-slate-200 group-hover:text-white">
                    Part-time jobs
                  </span>
                </button>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-blue-400/10 bg-blue-500/[0.04] p-3">
                <Users
                  size={14}
                  className="mt-0.5 shrink-0 text-blue-300"
                />
                <p className="text-[11px] leading-5 text-slate-400">
                  Jobs are balanced across students. Existing
                  assignments are preserved, and only students
                  without an assignment of this type receive one.
                </p>
              </div>
            </>
          )}

          {stage === "confirm" && selectedJobType && (
            <>
              <div className="rounded-2xl border border-blue-400/10 bg-blue-500/[0.05] p-4">
                <p className="text-sm font-semibold text-white">
                  This will schedule {selectedTypeName} jobs for
                  students in {project.title}.
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  {canScheduleNewCycle
                    ? `This new schedule will assign a fresh ${selectedTypeName} job to every student. Previous assignments will remain in the history.`
                    : `Each student without an existing ${selectedTypeName} assignment will receive one job. Existing assignments will not be changed.`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="text-[10px] text-slate-500">
                    {selectedTypeName} jobs
                  </p>
                  <p className="mt-1 text-xl font-bold text-white">
                    {selectedJobs.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="text-[10px] text-slate-500">
                    Students to assign
                  </p>
                  <p className="mt-1 text-xl font-bold text-white">
                    {studentsToScheduleCount}
                  </p>
                </div>
              </div>

              <div
                className={`rounded-2xl border p-3 ${
                  millisecondsLeft > 0 || hasInvalidScheduleDate
                    ? "border-amber-400/15 bg-amber-500/[0.05]"
                    : "border-emerald-400/15 bg-emerald-500/[0.05]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <CalendarClock
                    size={15}
                    className={
                      millisecondsLeft > 0 || hasInvalidScheduleDate
                        ? "text-amber-300"
                        : "text-emerald-300"
                    }
                  />
                  <p className="text-xs font-semibold text-slate-200">
                    {missingCooldownColumn
                      ? `${selectedTypeName} cooldown is not configured`
                      : hasInvalidScheduleDate
                      ? "Schedule date needs attention"
                      : millisecondsLeft > 0
                          ? `Available again in ${formatTimeLeft(millisecondsLeft)}`
                          : allStudentsAssigned && !canScheduleNewCycle
                            ? "All students have an assignment"
                        : "Available now"}
                  </p>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  {missingCooldownColumn
                    ? `Add the ${
                        selectedJobType === "daily"
                          ? "daily_next_ran_at"
                          : "part_time_next_run_at"
                      } timestamp column in Supabase to enable the ${
                        selectedJobType === "daily" ? "31-day" : "3-day"
                      } cooldown.`
                    : nextEligibleAt
                      ? `${allStudentsAssigned && !canScheduleNewCycle ? "All students are assigned. " : ""}${canScheduleNewCycle ? "Eligible since: " : "Next schedule: "}${formatDate(nextEligibleAt)}`
                      : allStudentsAssigned
                        ? "No next schedule date is saved yet."
                    : "No cooldown is set yet; this first schedule is available now."}
                </p>
              </div>

              {(selectedJobs.length === 0 ||
                project.students.length === 0) && (
                <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs leading-5 text-slate-400">
                  {selectedJobs.length === 0
                    ? `Add ${selectedTypeName} jobs to this project before scheduling.`
                    : "Add students to this project before scheduling."}
                </p>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] p-3 text-xs text-red-300">
                  <AlertCircle
                    size={16}
                    className="mt-0.5 shrink-0"
                  />
                  {error}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setScheduleResult(null);
                    setStage("choose");
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#080D18] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:text-white"
                >
                  <ArrowLeft size={15} />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void handleSchedule()}
                  disabled={!canSchedule || isScheduling}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Schedule
                  <ArrowRight size={15} />
                </button>
              </div>
            </>
          )}

          {stage === "running" && (
            <div className="space-y-5 py-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.08] text-blue-300">
                <LoaderCircle size={25} className="animate-spin" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Balancing jobs across students
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  Saving assignments and updating the next schedule
                  date for this project.
                </p>
              </div>
              <div>
                <div
                  role="progressbar"
                  aria-label="Scheduling progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  className="h-2 overflow-hidden rounded-full bg-white/[0.07]"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-300 transition-[width] duration-500 ease-out"
                    style={progressStyle}
                  />
                </div>
                <p className="mt-2 text-[10px] text-slate-500">
                  {progress}% complete
                </p>
              </div>
            </div>
          )}

          {stage === "done" && scheduleResult && (
            <div className="space-y-5 py-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/15 bg-emerald-500/[0.08] text-emerald-300">
                <CheckCircle2 size={26} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Scheduling finished
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  {scheduleResult.assignedCount > 0
                    ? `${scheduleResult.assignedCount} student${
                        scheduleResult.assignedCount === 1 ? "" : "s"
                      } received a ${selectedTypeName} job.`
                    : "No new assignments were needed."}
                </p>
              </div>

              <div
                role="progressbar"
                aria-label="Scheduling progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={100}
                className="h-2 overflow-hidden rounded-full bg-white/[0.07]"
              >
                <div className="h-full w-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-300" />
              </div>

              {scheduleResult.nextEligibleAt && (
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-left">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Next schedule
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-200">
                      {formatTimeLeft(millisecondsLeft)}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {formatDate(scheduleResult.nextEligibleAt)}
                  </p>
                </div>
              )}

              {scheduleResult.warning && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-400/15 bg-amber-500/[0.05] p-3 text-left text-xs leading-5 text-amber-200">
                  <AlertCircle
                    size={15}
                    className="mt-0.5 shrink-0"
                  />
                  {scheduleResult.warning}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                Finish
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
