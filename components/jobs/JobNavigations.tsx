"use client";

import {
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  Users,
} from "lucide-react";

import JobFilterMenu, {
  type JobFilterOption,
} from "./JobFilterMenu";

export type JobNavigationTab =
  | "daily"
  | "part-time"
  | "schedule";

export type JobContentFilter =
  | "daily"
  | "part-time"
  | "students";

type JobNavigationsProps = {
  activeFilter: JobContentFilter;
  onFilterChange: (filter: JobContentFilter) => void;
  onSchedule: () => void;
  onCreate: (tab: "daily" | "part-time") => void;
};

const filterOptions: readonly JobFilterOption<JobContentFilter>[] = [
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
  {
    id: "students",
    label: "Student jobs",
    icon: Users,
    accent: "indigo",
  },
];

const navigationItems = [
  {
    id: "daily",
    label: "Daily jobs",
    icon: CalendarDays,
    accent: "blue",
    inactiveLabelClass: "group-hover:text-blue-300",
  },
  {
    id: "part-time",
    label: "Part-time jobs",
    icon: BriefcaseBusiness,
    accent: "cyan",
    inactiveLabelClass: "group-hover:text-cyan-300",
  },
  {
    id: "schedule",
    label: "Schedule jobs",
    icon: CalendarClock,
    accent: "indigo",
    inactiveLabelClass: "group-hover:text-indigo-300",
  },
] as const;

const accentClasses = {
  blue: "border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-400 transition-colors group-hover:bg-blue-500/[0.14] group-hover:text-blue-300",
  cyan: "border-cyan-400/[0.12] bg-cyan-500/[0.08] text-cyan-300 transition-colors group-hover:bg-cyan-500/[0.14] group-hover:text-cyan-300",
  indigo:
    "border-indigo-400/[0.12] bg-indigo-500/[0.08] text-indigo-300 transition-colors group-hover:bg-indigo-500/[0.14] group-hover:text-indigo-300",
} as const;

export default function JobNavigations({
  activeFilter,
  onFilterChange,
  onSchedule,
  onCreate,
}: JobNavigationsProps) {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-xl items-stretch gap-2">
      <nav
        aria-label="Jobs dashboard navigation"
        className="grid min-w-0 flex-1 grid-cols-3 gap-1 sm:gap-2"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                item.id === "schedule"
                  ? onSchedule()
                  : onCreate(item.id)
              }
              className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl py-3 text-center text-slate-400 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-400/50"
            >
              <span
                className={`relative flex h-12 w-12 items-center justify-center rounded-2xl border transition-colors ${accentClasses[item.accent]}`}
              >
                <Icon size={20} />
              </span>

              <span
                className={`text-[10px] font-medium ${item.inactiveLabelClass}`}
              >
                {item.label}
              </span>
            </button>
          );
        })}

      </nav>
      <div className="w-16 shrink-0 sm:w-20">
        <JobFilterMenu
          activeFilter={activeFilter}
          options={filterOptions}
          onChange={onFilterChange}
        />
      </div>
    </div>
  );
}
