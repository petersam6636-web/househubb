"use client";

import {
  CalendarDays,
  BriefcaseBusiness,
  Users,
  ClipboardCheck,
} from "lucide-react";

type JobOverviewCardsProps = {
  dailyCount: number;
  partTimeCount: number;
  studentCount: number;
  assignmentCount: number;
};

export default function JobOverviewCards({
  dailyCount,
  partTimeCount,
  studentCount,
  assignmentCount,
}: JobOverviewCardsProps) {
  const cards = [
    {
      title: "Daily jobs",
      value: dailyCount,
      description: "Available daily duties",
      icon: CalendarDays,
      accent: "blue",
    },
    {
      title: "Part-time jobs",
      value: partTimeCount,
      description: "Available opportunities",
      icon: BriefcaseBusiness,
      accent: "cyan",
    },
    {
      title: "Students",
      value: studentCount,
      description: "Students in this project",
      icon: Users,
      accent: "indigo",
    },
    {
      title: "Assignments",
      value: assignmentCount,
      description: "Recorded job assignments",
      icon: ClipboardCheck,
      accent: "blue",
    },
  ] as const;

  const accentClasses = {
    blue: "border-blue-400/[0.12] bg-blue-500/[0.10] text-blue-400",
    cyan: "border-cyan-400/[0.12] bg-cyan-500/[0.08] text-cyan-300",
    indigo: "border-indigo-400/[0.12] bg-indigo-500/[0.08] text-indigo-300",
  };

  return (
    <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:gap-5">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <article
            key={card.title}
            className="relative h-full min-w-0 overflow-hidden rounded-[24px] border border-white/[0.07] bg-[#0B1424] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.12)] transition-colors hover:border-blue-400/[0.16] sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-400">
                  {card.title}
                </p>

                <p className="mt-3 break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {card.value}
                </p>

                <p className="mt-2 text-[10px] leading-4 text-slate-500">
                  {card.description}
                </p>
              </div>

              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accentClasses[card.accent]}`}
              >
                <Icon size={18} />
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
