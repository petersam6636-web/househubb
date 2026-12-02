
"use client";

import {
  CalendarDays,
  MapPin,
  BriefcaseBusiness,
} from "lucide-react";

import type { ProjectWithRelations } from "@/types";

type JobsHeroSectionProps = {
  project: ProjectWithRelations;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function JobsHeroSection({
  project,
}: JobsHeroSectionProps) {
  return (
    <section className="relative mt-6 overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-[#101B2D] via-[#0D1728] to-[#0B1220] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.28)] sm:p-8">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/[0.08] blur-3xl" />

      <div className="relative">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10">
            <BriefcaseBusiness
              size={17}
              className="text-blue-300"
            />
          </div>

          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
            Jobs management
          </p>
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Jobs dashboard
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Manage daily duties, part-time opportunities, and
          student job assignments from one place.
        </p>

        <div className="mt-5">
          <p className="text-sm font-semibold text-slate-200">
            {project.title}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {project.school_name}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-2">
            <MapPin size={14} className="text-blue-400" />
            {project.location || "Location not set"}
          </span>

          <span className="inline-flex items-center gap-2">
            <CalendarDays size={14} className="text-blue-400" />
            {project.academic_year}
          </span>

          <span className="inline-flex items-center gap-2">
            <CalendarDays size={14} className="text-blue-400" />
            Starts {formatDate(project.start_date)}
          </span>
        </div>
      </div>
    </section>
  );
}
