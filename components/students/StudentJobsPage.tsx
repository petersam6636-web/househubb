"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
  RefreshCw,
  Users,
} from "lucide-react";

import Header from "@/components/Header";
import JobFilterMenu, {
  type JobFilterOption,
} from "@/components/jobs/JobFilterMenu";
import useApp from "@/lib/useApp";
import {
  fetchProjectForUser,
  getErrorMessage,
} from "@/lib/projectService";
import type { ProjectWithRelations } from "@/types";

type StudentJobFilter = "daily" | "part-time";

type AssignedStudentJob = {
  id: string;
  jobType: StudentJobFilter;
  jobName: string;
  description: string | null;
  level: string;
  semester: string;
  days: string[];
  startTime: string | null;
  endTime: string | null;
  assignedAt: string;
};

const filterOptions: readonly JobFilterOption<StudentJobFilter>[] = [
  {
    id: "daily",
    label: "Daily jobs",
    icon: CalendarDays,
    accent: "blue",
  },
  {
    id: "part-time",
    label: "Part-time jobs",
    icon: BriefcaseBusiness,
    accent: "cyan",
  },
];

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatTime(value: string | null) {
  if (!value) return "Not set";

  const date = new Date(`2000-01-01T${value}`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function StudentJobsContent() {
  const searchParams = useSearchParams();
  const studentId = searchParams.get("studentId");
  const projectId = searchParams.get("projectId");
  const { projects, setProjects, authenticatedId } = useApp();
  const [activeFilter, setActiveFilter] =
    useState<StudentJobFilter>("daily");
  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const cachedProject =
    projects.find((item) => item.id === projectId) ?? null;
  const project =
    cachedProject?.id === projectId
      ? cachedProject
      : loadedProject?.id === projectId
        ? loadedProject
        : null;
  const student =
    project?.students.find((item) => item.id === studentId) ?? null;

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!projectId) {
        setLoadError("This project link is missing a project ID.");
        setIsLoading(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view this student's jobs.");
        setIsLoading(false);
        return;
      }

      if (cachedProject) {
        setLoadedProject(cachedProject);
        setLoadError(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await fetchProjectForUser(
          authenticatedId,
          projectId
        );

        if (!result) {
          throw new Error("This project could not be found.");
        }

        if (cancelled) return;

        setLoadedProject(result);
        setProjects((currentProjects) => [
          ...currentProjects.filter((item) => item.id !== result.id),
          result,
        ]);
      } catch (error) {
        console.error("Unable to load student job assignments.", error);

        if (!cancelled) {
          setLoadError(
            getErrorMessage(
              error,
              "Unable to load student job assignments."
            )
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadProject();

    return () => {
      cancelled = true;
    };
  }, [
    authenticatedId,
    cachedProject,
    projectId,
    reloadKey,
    setProjects,
  ]);

  const assignedJobs = useMemo<AssignedStudentJob[]>(() => {
    if (!project || !student) return [];

    const dailyJobs = (student.semester_jobs ?? [])
      .filter((assignment) => assignment.job_type === "daily")
      .map((assignment) => {
        const job = project.daily_jobs.find(
          (item) => item.id === assignment.psemester_job_id
        );

        return {
          id: `daily-${assignment.id}`,
          jobType: "daily" as const,
          jobName: job?.job_name ?? "Daily job",
          description: job?.description ?? null,
          level: assignment.level,
          semester: assignment.semester,
          days: [],
          startTime: job?.start_time ?? null,
          endTime: job?.end_time ?? null,
          assignedAt: assignment.created_at,
        };
      });

    const partTimeJobs = (student.part_time_jobs ?? [])
      .filter((assignment) => assignment.job_type === "part_time")
      .map((assignment) => {
        const job = project.part_time_jobs.find(
          (item) => item.id === assignment.part_time_job_id
        );

        return {
          id: `part-time-${assignment.id}`,
          jobType: "part-time" as const,
          jobName: job?.job_name ?? "Part-time job",
          description: job?.description ?? null,
          level: assignment.level,
          semester: assignment.semester,
          days:
            job?.job_day
              .split("/")
              .map((day) => day.trim())
              .filter(Boolean) ?? [],
          startTime: job?.start_time ?? null,
          endTime: job?.end_time ?? null,
          assignedAt: assignment.created_at,
        };
      });

    return [...dailyJobs, ...partTimeJobs].sort(
      (first, second) =>
        new Date(second.assignedAt).getTime() -
        new Date(first.assignedAt).getTime()
    );
  }, [project, student]);

  const visibleJobs = assignedJobs.filter(
    (job) => job.jobType === activeFilter
  );
  const backHref =
    studentId && projectId
      ? `/home/students/view?id=${encodeURIComponent(
          studentId
        )}&projectId=${encodeURIComponent(projectId)}`
      : "/home/students";
  const activeLabel =
    activeFilter === "daily" ? "Daily jobs" : "Part-time jobs";
  const currentDailyJob = assignedJobs.find(
    (job) => job.jobType === "daily"
  );
  const currentPartTimeJob = assignedJobs.find(
    (job) => job.jobType === "part-time"
  );

  if (isLoading && !project) {
    return (
      <>
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
          Loading student jobs...
        </main>
      </>
    );
  }

  if (!studentId || !projectId || !project || !student || loadError) {
    return (
      <>
        <Header />
        <main className="mx-auto w-full max-w-6xl px-3 py-6 text-white sm:px-5 sm:py-8 lg:px-8">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
          >
            <ArrowLeft size={15} />
            Back
          </Link>
          <section className="mt-6 rounded-[28px] border border-white/[0.07] bg-[#0b1424] p-6 text-center sm:p-8">
            <Users className="mx-auto mb-4 text-blue-400" size={30} />
            <h1 className="text-lg font-semibold text-white">
              {loadError
                ? "Unable to load student jobs"
                : "Student jobs unavailable"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {loadError ??
                "The selected student or project could not be found."}
            </p>
            {loadError && (
              <button
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                <RefreshCw size={14} />
                Try again
              </button>
            )}
          </section>
        </main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl space-y-5 px-3 py-5 text-white sm:px-5 sm:py-7 lg:px-8">
        <Link
          href={backHref}
          className="group inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
        >
          <ArrowLeft
            size={15}
            className="transition group-hover:-translate-x-0.5"
          />
          Back to student dashboard
        </Link>

        <section className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0b1424]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.18),transparent_55%)]" />
          <div className="absolute -right-20 -top-24 size-64 rounded-full bg-blue-500/[0.07] blur-3xl" />

          <div className="relative flex flex-col gap-5 p-4 sm:flex-row sm:items-start sm:p-6 lg:p-8">
            <div className="relative size-24 shrink-0 overflow-hidden rounded-3xl border border-blue-400/20 bg-blue-500/10 sm:size-28">
              {student.profile_image ? (
                <img
                  src={student.profile_image}
                  alt={student.full_name}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-3xl font-bold text-blue-300">
                  {getInitials(student.full_name)}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-blue-400/20 bg-blue-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-blue-300">
                  Student jobs
                </span>
                {student.index_number && (
                  <span className="rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
                    {student.index_number}
                  </span>
                )}
              </div>
              <h1 className="break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {student.full_name}
              </h1>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    label: "Current daily job",
                    job: currentDailyJob,
                    icon: CalendarDays,
                    accent:
                      "border-blue-400/[0.14] bg-blue-500/[0.06] text-blue-300",
                  },
                  {
                    label: "Current part-time job",
                    job: currentPartTimeJob,
                    icon: BriefcaseBusiness,
                    accent:
                      "border-cyan-400/[0.14] bg-cyan-500/[0.06] text-cyan-300",
                  },
                ].map(({ label, job, icon: Icon, accent }) => (
                  <div
                    key={label}
                    className={`min-w-0 rounded-2xl border p-3 ${accent}`}
                  >
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
                      <Icon size={12} />
                      {label}
                    </p>
                    <p className="mt-2 truncate text-sm font-semibold text-slate-100">
                      {job?.jobName ??
                        (label === "Current daily job"
                          ? "No daily job assigned"
                          : "No part-time job assigned")}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {job
                        ? `Assigned ${formatDate(job.assignedAt)}`
                        : "Assignment date unavailable"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[24px] border border-white/[0.07] bg-[#0b1424] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3 sm:p-4">
            <div>
              <h2 className="text-sm font-semibold text-white">
                {activeLabel}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Current and previous {activeFilter} job assignments.
              </p>
              <p className="mt-2 text-[10px] font-medium text-slate-500">
                {visibleJobs.length} assignments
              </p>
            </div>
            <JobFilterMenu
              activeFilter={activeFilter}
              options={filterOptions}
              onChange={setActiveFilter}
            />
          </div>

          {visibleJobs.length > 0 ? (
            <>
              <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-white/[0.07] md:block">
                <table className="w-full min-w-[880px] border-collapse text-left">
                  <thead className="bg-white/[0.03]">
                    <tr className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Job</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Assigned</th>
                      <th className="px-4 py-3">Level · semester</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleJobs.map((job) => (
                      <tr
                        key={job.id}
                        className="border-t border-white/[0.06] transition-colors hover:bg-white/[0.02]"
                      >
                        <td className="max-w-64 px-4 py-3">
                          <p
                            className="truncate text-xs font-semibold text-slate-200"
                            title={job.jobName}
                          >
                            {job.jobName}
                          </p>
                          <p
                            className="mt-1 truncate text-[10px] text-slate-500"
                            title={job.description || "No description added"}
                          >
                            {job.description || "No description added"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-medium ${
                              job.jobType === "daily"
                                ? "border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300"
                                : "border-cyan-400/[0.12] bg-cyan-500/[0.08] text-cyan-300"
                            }`}
                          >
                            {job.jobType === "daily" ? (
                              <CalendarDays size={11} />
                            ) : (
                              <BriefcaseBusiness size={11} />
                            )}
                            {job.jobType === "daily" ? "Daily" : "Part-time"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                          {formatDate(job.assignedAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                          {job.level} · {job.semester}
                        </td>
                        <td className="px-4 py-3 text-xs capitalize text-slate-400">
                          {job.days.join(", ") || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                          {formatTime(job.startTime)} –{" "}
                          {formatTime(job.endTime)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:hidden">
                {visibleJobs.map((job) => (
                <article
                  key={job.id}
                  className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#0b1220] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.12)] sm:p-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300">
                      {job.jobType === "daily" ? (
                        <CalendarDays size={17} />
                      ) : (
                        <BriefcaseBusiness size={17} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-sm font-semibold text-slate-100">
                        {job.jobName}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {job.description || "No description added"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-blue-400/[0.12] bg-blue-500/[0.08] px-2.5 py-1 text-[10px] font-medium capitalize text-blue-300">
                      {job.jobType}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="text-[10px] text-slate-500">
                        Assigned
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-200">
                        {formatDate(job.assignedAt)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="text-[10px] text-slate-500">
                        Level · Semester
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-200">
                        {job.level} · {job.semester}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
                        <Clock3 size={12} />
                        Start time
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-200">
                        {formatTime(job.startTime)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
                        <Clock3 size={12} />
                        End time
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-200">
                        {formatTime(job.endTime)}
                      </p>
                    </div>
                  </div>

                  {job.days.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {job.days.map((day) => (
                        <span
                          key={day}
                          className="rounded-lg border border-cyan-400/[0.12] bg-cyan-500/[0.08] px-2.5 py-1.5 text-[10px] font-medium capitalize text-cyan-200"
                        >
                          {day}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#0b1220] px-6 py-10 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300">
                <BriefcaseBusiness size={19} />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-200">
                No {activeFilter} jobs assigned
              </h3>
              <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">
                Assignments of this type will appear here when they are recorded.
              </p>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function StudentJobsFallback() {
  return (
    <>
      <Header />
      <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
        Loading student jobs...
      </main>
    </>
  );
}

export default function StudentJobsPage() {
  return (
    <Suspense fallback={<StudentJobsFallback />}>
      <StudentJobsContent />
    </Suspense>
  );
}
