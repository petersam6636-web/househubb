"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  BriefcaseBusiness,
  CalendarDays,
  Users,
  X,
} from "lucide-react";

import type {
  DailyJob,
  PartTimeJob,
  StudentDetailsWithRelations,
} from "@/types";

type StudentJobAssignmentsPanelProps = {
  students: StudentDetailsWithRelations[];
  dailyJobs: DailyJob[];
  partTimeJobs: PartTimeJob[];
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(start: string | null, end: string | null) {
  if (!start && !end) return "Time not set";
  return `${start || "Not set"} – ${end || "Not set"}`;
}

export default function StudentJobAssignmentsPanel({
  students,
  dailyJobs,
  partTimeJobs,
}: StudentJobAssignmentsPanelProps) {
  const [expandedStudent, setExpandedStudent] =
    useState<StudentDetailsWithRelations | null>(null);
  const dailyJobsById = new Map(
    dailyJobs.map((job) => [job.id, job])
  );
  const partTimeJobsById = new Map(
    partTimeJobs.map((job) => [job.id, job])
  );

  useEffect(() => {
    if (!expandedStudent) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setExpandedStudent(null);
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [expandedStudent]);

  if (students.length === 0) {
    return (
      <div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#0B1424] px-6 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-indigo-400/[0.12] bg-indigo-500/[0.08] text-indigo-300">
          <Users size={19} />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-200">
          No students in this project yet
        </p>
        <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">
          Student job assignments will appear here once students are added.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="hidden overflow-x-auto rounded-2xl border border-white/[0.07] md:block">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead className="bg-white/[0.03]">
            <tr className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Photo</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Job</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Assigned</th>
              <th className="px-4 py-3">Schedule</th>
            </tr>
          </thead>
          <tbody>
            {students.flatMap((student) => {
              const assignments = [
                ...(student.semester_jobs ?? [])
                  .filter((assignment) => assignment.job_type === "daily")
                  .map((assignment) => {
                    const job = dailyJobsById.get(
                      assignment.psemester_job_id ?? ""
                    );

                    return {
                      id: `daily-${assignment.id}`,
                      name: job?.job_name ?? "Daily job",
                      type: "Daily" as const,
                      assignedAt: assignment.created_at,
                      schedule: formatTime(
                        job?.start_time ?? null,
                        job?.end_time ?? null
                      ),
                    };
                  }),
                ...(student.part_time_jobs ?? [])
                  .filter(
                    (assignment) => assignment.job_type === "part_time"
                  )
                  .map((assignment) => {
                    const job = partTimeJobsById.get(
                      assignment.part_time_job_id ?? ""
                    );
                    const time = formatTime(
                      job?.start_time ?? null,
                      job?.end_time ?? null
                    );

                    return {
                      id: `part-time-${assignment.id}`,
                      name: job?.job_name ?? "Part-time job",
                      type: "Part-time" as const,
                      assignedAt: assignment.created_at,
                      schedule: job?.job_day
                        ? `${job.job_day} · ${time}`
                        : time,
                    };
                  }),
              ].sort(
                (first, second) =>
                  new Date(second.assignedAt).getTime() -
                  new Date(first.assignedAt).getTime()
              );

              const renderStudentCell = () => (
                <td className="px-4 py-3">
                  <p className="max-w-52 truncate text-xs font-semibold text-slate-200">
                    {student.full_name || "Unnamed student"}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {student.index_number || "No index number"}
                  </p>
                </td>
              );
              const renderPhotoCell = () => (
                <td className="w-16 px-4 py-3">
                  {student.profile_image ? (
                    <button
                      type="button"
                      onClick={() => setExpandedStudent(student)}
                      aria-label={`View ${student.full_name || "student"} photo`}
                      className="group flex size-10 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#080e18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      <img
                        src={student.profile_image}
                        alt={student.full_name || "Student"}
                        className="size-full object-cover transition-transform duration-200 group-hover:scale-110"
                      />
                    </button>
                  ) : (
                    <div className="flex size-10 items-center justify-center rounded-xl border border-indigo-400/[0.12] bg-indigo-500/[0.08] text-xs font-semibold text-indigo-300">
                      {(student.full_name || "?")
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part.charAt(0).toUpperCase())
                        .join("")}
                    </div>
                  )}
                </td>
              );

              if (assignments.length === 0) {
                return (
                  <tr
                    key={`${student.id}-empty`}
                    className="border-t border-white/[0.06] text-xs text-slate-500"
                  >
                    {renderPhotoCell()}
                    {renderStudentCell()}
                    <td className="px-4 py-3" colSpan={4}>
                      No job assignments yet
                    </td>
                  </tr>
                );
              }

              return assignments.map((assignment) => (
                <tr
                  key={`${student.id}-${assignment.id}`}
                  className="border-t border-white/[0.06] transition-colors hover:bg-white/[0.02]"
                >
                  {renderPhotoCell()}
                  {renderStudentCell()}
                  <td className="max-w-56 px-4 py-3">
                    <span
                      className="block truncate text-xs font-medium text-slate-200"
                      title={assignment.name}
                    >
                      {assignment.name}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-medium ${
                        assignment.type === "Daily"
                          ? "border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300"
                          : "border-cyan-400/[0.12] bg-cyan-500/[0.08] text-cyan-300"
                      }`}
                    >
                      {assignment.type === "Daily" ? (
                        <CalendarDays size={11} />
                      ) : (
                        <BriefcaseBusiness size={11} />
                      )}
                      {assignment.type}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                    {formatDate(assignment.assignedAt)}
                  </td>
                  <td className="max-w-56 px-4 py-3 text-xs text-slate-400">
                    <span className="block truncate" title={assignment.schedule}>
                      {assignment.schedule}
                    </span>
                  </td>
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-3 md:hidden">
        {students.map((student) => {
          const assignments = [
            ...(student.semester_jobs ?? [])
              .filter((assignment) => assignment.job_type === "daily")
              .map((assignment) => ({
                id: assignment.id,
                name:
                  dailyJobsById.get(assignment.psemester_job_id ?? "")
                    ?.job_name ?? "Daily job",
                type: "Daily",
                accent:
                  "border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300",
              })),
            ...(student.part_time_jobs ?? [])
              .filter(
                (assignment) => assignment.job_type === "part_time"
              )
              .map((assignment) => ({
                id: assignment.id,
                name:
                  partTimeJobsById.get(assignment.part_time_job_id ?? "")
                    ?.job_name ?? "Part-time job",
                type: "Part-time",
                accent:
                  "border-cyan-400/[0.12] bg-cyan-500/[0.08] text-cyan-300",
              })),
          ];

          return (
            <article
              key={student.id}
              className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#0B1424] p-4 transition-colors hover:border-blue-400/[0.16] sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                {student.profile_image ? (
                  <button
                    type="button"
                    onClick={() => setExpandedStudent(student)}
                    aria-label={`View ${student.full_name || "student"} photo`}
                    className="group flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#080e18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    <img
                      src={student.profile_image}
                      alt={student.full_name || "Student"}
                      className="size-full object-cover transition-transform duration-200 group-hover:scale-110"
                    />
                  </button>
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/[0.12] bg-indigo-500/[0.08] text-sm font-semibold text-indigo-300">
                    {(student.full_name || "?")
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part.charAt(0).toUpperCase())
                      .join("")}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-slate-100">
                    {student.full_name || "Unnamed student"}
                  </h3>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {student.index_number || "No index number"}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-medium text-slate-400">
                  <BriefcaseBusiness size={12} />
                  {assignments.length}
                </span>
              </div>

              <div className="mt-4 border-t border-white/[0.06] pt-3">
                {assignments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {assignments.map((assignment) => (
                      <span
                        key={assignment.id}
                        className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-medium ${assignment.accent}`}
                        title={`${assignment.type}: ${assignment.name}`}
                      >
                        {assignment.type === "Daily" ? (
                          <CalendarDays size={12} className="shrink-0" />
                        ) : (
                          <BriefcaseBusiness
                            size={12}
                            className="shrink-0"
                          />
                        )}
                        <span className="truncate">{assignment.name}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No job assignments yet
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {expandedStudent?.profile_image &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${expandedStudent.full_name || "Student"} photo`}
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
            onClick={() => setExpandedStudent(null)}
          >
            <button
              type="button"
              onClick={() => setExpandedStudent(null)}
              aria-label="Close student photo"
              className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white transition hover:bg-black/70 sm:right-5 sm:top-5"
            >
              <X size={18} />
            </button>
            <div
              className="flex max-h-[100dvh] w-full max-w-3xl flex-col items-center gap-2 sm:gap-3"
              onClick={(event) => event.stopPropagation()}
            >
              <img
                src={expandedStudent.profile_image}
                alt={expandedStudent.full_name || "Student"}
                className="max-h-[calc(100dvh-5rem)] max-w-[calc(100vw-1rem)] rounded-xl object-contain sm:max-h-[82dvh] sm:max-w-full"
              />
              <p className="max-w-full truncate text-center text-sm font-medium text-white">
                {expandedStudent.full_name || "Student"}
                {expandedStudent.index_number &&
                  ` · ${expandedStudent.index_number}`}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
