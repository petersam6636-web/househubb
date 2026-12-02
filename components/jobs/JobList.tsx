"use client";

import { useState } from "react";
import {
  CalendarDays,
  Clock3,
  Users,
  ChevronDown,
  BriefcaseBusiness,
} from "lucide-react";

import type {
  DailyJob,
  PartTimeJob,
} from "@/types";
import DeleteConfirmationMenu from "@/components/DeleteConfirmationMenu";

type JobListProps = {
  jobs: (DailyJob | PartTimeJob)[];
  jobType: "daily" | "part-time";
  assignmentCounts: Record<string, number>;
  onDelete: (job: DailyJob | PartTimeJob) => Promise<void>;
};

function formatTime(value: string | null) {
  if (!value) return "Not set";

  const date = new Date(`2000-01-01T${value}`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function JobList({
  jobs,
  jobType,
  assignmentCounts,
  onDelete,
}: JobListProps) {
  const [expandedJob, setExpandedJob] = useState<string | null>(
    null
  );
  const title = jobType === "daily" ? "daily" : "part-time";

  return (
    <section className="mt-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        {jobs.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-[24px] border border-white/[0.07] bg-[#0B1424] px-6 py-10 text-center shadow-[0_12px_40px_rgba(0,0,0,0.12)] lg:col-span-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-400">
              <BriefcaseBusiness size={19} />
            </div>

            <p className="mt-4 text-sm font-semibold text-slate-200">
              No {title} jobs yet
            </p>

            <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">
              Select {title === "daily" ? "Daily jobs" : "Part-time jobs"} above to add the first one.
            </p>
          </div>
        ) : (
          jobs.map((job) => {
            const expanded = expandedJob === job.id;
            const assignedCount =
              assignmentCounts[job.id] ?? 0;
            const semesterLabel =
              job.semester.trim().toLowerCase() === "all"
                ? "All semesters"
                : `Semester ${job.semester}`;
            const scheduledDays =
              "job_day" in job
                ? job.job_day
                    .split("/")
                    .map((day) => day.trim())
                    .filter(Boolean)
                    .slice(0, 2)
                : [];

            return (
              <article
                key={job.id}
                className="relative min-w-0 overflow-visible rounded-[24px] border border-white/[0.07] bg-[#0B1424] shadow-[0_12px_40px_rgba(0,0,0,0.12)] transition-colors hover:border-blue-400/[0.16]"
              >
                <div className="absolute right-3 top-3 z-20">
                  <DeleteConfirmationMenu
                    entity="job"
                    confirmationPhrase="delete this job"
                    description={`This will permanently delete "${job.job_name}" and may remove any student assignments linked to it.`}
                    onDelete={() => onDelete(job)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedJob(expanded ? null : job.id)
                  }
                  aria-expanded={expanded}
                  className="w-full p-4 pr-14 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:p-5 sm:pr-16"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-400">
                      <BriefcaseBusiness size={17} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="line-clamp-2 break-words text-sm font-semibold text-slate-100">
                        {job.job_name}
                      </h3>

                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                        {job.description ||
                          "No description has been added."}
                      </p>
                    </div>

                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-slate-500 transition ${
                        expanded ? "rotate-180" : ""
                      }`}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-medium text-slate-400">
                      Level {job.level}
                    </span>

                    <span className="rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-medium text-slate-400">
                      {semesterLabel}
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400/[0.12] bg-blue-500/[0.08] px-2.5 py-1.5 text-[10px] font-medium text-blue-300">
                      <Users size={12} />
                      {assignedCount} assigned
                    </span>
                  </div>
                </button>

                {expanded && (
                  <div className="border-t border-white/[0.06] bg-white/[0.02] px-4 py-4 sm:px-5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/[0.05] bg-white/[0.02] p-3">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Clock3 size={14} />
                          <span className="text-[10px] font-medium uppercase tracking-wider">
                            Working hours
                          </span>
                        </div>

                        <p className="mt-2 text-xs font-medium text-slate-200">
                          {formatTime(job.start_time)} –{" "}
                          {formatTime(job.end_time)}
                        </p>
                      </div>

                      {scheduledDays.length > 0 && (
                        <div className="rounded-2xl border border-white/[0.05] bg-white/[0.02] p-3">
                          <div className="flex items-center gap-2 text-slate-500">
                            <CalendarDays size={14} />
                            <span className="text-[10px] font-medium uppercase tracking-wider">
                              Scheduled day
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {scheduledDays.map((day) => (
                              <span
                                key={day}
                                className="rounded-lg border border-cyan-400/[0.12] bg-cyan-500/[0.08] px-2 py-1 text-[10px] font-medium capitalize text-cyan-200"
                              >
                                {day}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <p className="mt-3 text-[10px] text-slate-600">
                      Job ID: {job.id}
                    </p>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
