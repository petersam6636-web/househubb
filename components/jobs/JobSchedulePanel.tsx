"use client";

import { useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  Search,
} from "lucide-react";

import type { DailyJob, PartTimeJob } from "@/types";

type JobSchedulePanelProps = {
  dailyJobs: DailyJob[];
  partTimeJobs: PartTimeJob[];
};

type JobRow = {
  id: string;
  jobName: string;
  description: string | null;
  jobType: "daily" | "part_time";
  level: string;
  semester: string;
  createdAt: string;
};

export default function JobSchedulePanel({
  dailyJobs,
  partTimeJobs,
}: JobSchedulePanelProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<
    "all" | JobRow["jobType"]
  >("all");

  const jobs = useMemo(
    () =>
      [
        ...dailyJobs.map(
          (job): JobRow => ({
            id: job.id,
            jobName: job.job_name,
            description: job.description,
            jobType: "daily",
            level: job.level,
            semester: job.semester,
            createdAt: job.created_at,
          })
        ),
        ...partTimeJobs.map(
          (job): JobRow => ({
            id: job.id,
            jobName: job.job_name,
            description: job.description,
            jobType: "part_time",
            level: job.level,
            semester: job.semester,
            createdAt: job.created_at,
          })
        ),
      ].sort((first, second) =>
        second.createdAt.localeCompare(first.createdAt)
      ),
    [dailyJobs, partTimeJobs]
  );

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return jobs.filter((job) => {
      const matchesSearch =
        !query ||
        job.jobName.toLowerCase().includes(query) ||
        (job.description ?? "").toLowerCase().includes(query) ||
        job.level.toLowerCase().includes(query);
      const matchesType =
        typeFilter === "all" || job.jobType === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [jobs, search, typeFilter]);

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Jobs added to this project
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Review daily and part-time jobs saved for this project.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
          <BriefcaseBusiness size={13} />
          {jobs.length} jobs
        </span>
      </div>

      <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#0B1220] p-3 sm:p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_190px]">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search job name, description, or level..."
              className="h-11 w-full rounded-xl border border-white/[0.07] bg-[#080E19] pl-10 pr-3 text-xs text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/30"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(event) =>
              setTypeFilter(
                event.target.value as "all" | JobRow["jobType"]
              )
            }
            className="h-11 rounded-xl border border-white/[0.07] bg-[#080E19] px-3 text-xs text-slate-300 outline-none focus:border-blue-400/30"
          >
            <option value="all">All jobs</option>
            <option value="daily">Daily jobs</option>
            <option value="part_time">Part-time jobs</option>
          </select>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0B1220]">
        <div className="hidden grid-cols-[minmax(0,1.5fr)_100px_100px_120px] gap-4 border-b border-white/[0.06] bg-white/[0.02] px-5 py-3 sm:grid">
          {["Job", "Type", "Level", "Semester"].map((heading) => (
            <p
              key={heading}
              className="text-[10px] font-semibold uppercase tracking-wider text-slate-500"
            >
              {heading}
            </p>
          ))}
        </div>

        {filteredJobs.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.03] text-slate-500">
              <CalendarClock size={20} />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-300">
              {jobs.length === 0 ? "No jobs added yet" : "No jobs found"}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {jobs.length === 0
                ? "Jobs you add to this project will appear here."
                : "Try changing the search or job type filter."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {filteredJobs.map((job) => (
              <div
                key={`${job.jobType}-${job.id}`}
                className="grid grid-cols-1 gap-3 px-5 py-4 transition hover:bg-white/[0.02] sm:grid-cols-[minmax(0,1.5fr)_100px_100px_120px] sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-400/10 bg-blue-500/[0.08] text-blue-300">
                    <BriefcaseBusiness size={15} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-200">
                      {job.jobName}
                    </p>
                    <p className="mt-1 truncate text-[10px] text-slate-500">
                      {job.description || "No description added"}
                    </p>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 sm:hidden">
                    Type
                  </span>
                  <p className="text-xs capitalize text-slate-300">
                    {job.jobType.replace("_", " ")}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 sm:hidden">
                    Level
                  </span>
                  <p className="text-xs text-slate-300">{job.level}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 sm:hidden">
                    Semester
                  </span>
                  <p className="text-xs text-slate-300">
                    {job.semester.toLowerCase() === "all"
                      ? "All"
                      : job.semester}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-blue-400/10 bg-blue-500/[0.04] p-3">
        <CalendarDays
          size={14}
          className="mt-0.5 shrink-0 text-blue-300"
        />
        <p className="text-[10px] leading-5 text-slate-500">
          This list contains daily and part-time job records added to this project.
        </p>
      </div>
    </section>
  );
}
