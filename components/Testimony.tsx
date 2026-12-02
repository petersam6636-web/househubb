
"use client";

import {
  ArrowUpRight,
  Quote,
  Star,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

const testimonials = [
  {
    name: "Sarah Mitchell",
    role: "Homeowner",
    initials: "SM",
    highlight: "A more organized home",
    quote:
      "HouseHub has made managing our home feel so much easier. Before, we were constantly trying to remember who was responsible for what, and important tasks sometimes slipped through the cracks. Now, everything is organized in one place, and everyone in the family has a clearer understanding of what needs to be done. It has helped us create better routines, communicate more effectively, and spend less time worrying about household responsibilities.",
    details: [
      "Clearer household responsibilities",
      "Better daily routines",
      "Less confusion for the family",
    ],
  },
  {
    name: "Daniel Brooks",
    role: "Household Manager",
    initials: "DB",
    highlight: "Everything in one place",
    quote:
      "I used to spend so much time keeping track of household responsibilities, checking what had been completed, and reminding people about upcoming tasks. HouseHub brings everything together in a way that feels simple, clear, and effortless. I can stay organized without constantly switching between notes and messages. It gives me a better overview of what is happening at home and makes managing the little details feel much more manageable.",
    details: [
      "A clearer overview of tasks",
      "Less time spent coordinating",
      "More consistent follow-through",
    ],
  },
  {
    name: "Olivia Carter",
    role: "Family Organizer",
    initials: "OC",
    highlight: "Made for everyday life",
    quote:
      "What I love most about HouseHub is how naturally it fits into our everyday life. It helps us stay on top of the things that matter without making our home feel like another complicated project to manage. From remembering regular responsibilities to keeping everyone informed, it gives our household a better sense of structure. We feel more prepared, more connected, and less overwhelmed by the small things that add up.",
    details: [
      "Simple everyday organization",
      "A more connected household",
      "Less stress from small tasks",
    ],
  },
];

export default function TestimonialSection() {
  return (
    <section
      id="testimonials"
      className="relative isolate w-full overflow-hidden bg-[#05070D] px-4 py-20 text-white sm:px-6 sm:py-24 lg:px-8 lg:py-32"
    >
      {/* Background atmosphere */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-20 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-blue-600/[0.08] blur-[130px] sm:h-[600px] sm:w-[600px]" />

        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.025)_1px,transparent_1px)] [background-size:28px_28px]" />
      </div>

      <div className="mx-auto w-full max-w-6xl">
        {/* Section heading */}
        <div className="mx-auto mb-16 max-w-3xl text-center sm:mb-20">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-400/15 bg-blue-500/[0.06] px-3.5 py-2">
            <Sparkles size={14} className="text-blue-400" />

            <span className="text-[11px] font-semibold tracking-wide text-blue-200 sm:text-xs">
              The HouseHub experience
            </span>
          </div>

          <h2 className="text-[2.15rem] font-extrabold leading-tight tracking-[-0.045em] text-white sm:text-4xl md:text-[2.65rem] lg:text-5xl">
            A better home starts
            <br className="hidden sm:block" />

            <span className="bg-gradient-to-r from-blue-300 via-blue-400 to-blue-600 bg-clip-text text-transparent">
              with better organization.
            </span>
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400 sm:text-base sm:leading-8">
            Discover how a simpler way to manage everyday responsibilities
            can bring more clarity, balance, and peace of mind to your home.
          </p>
        </div>

        {/* Testimonial cards */}
        <div className="grid grid-cols-1 items-stretch gap-6 sm:grid-cols-3 sm:gap-4 lg:gap-7">
          {testimonials.map((testimonial, index) => {
            const isFeatured = index === 1;

            return (
              <article
                key={testimonial.name}
                className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.75rem] border p-6 transition-all duration-500 sm:p-5 lg:p-8 ${
                  isFeatured
                    ? "border-blue-400/25 bg-gradient-to-b from-[#101D32] via-[#0B1424] to-[#080D17] shadow-[0_25px_80px_rgba(37,99,235,0.13)] sm:-translate-y-5 sm:scale-[1.025] lg:-translate-y-7"
                    : "border-blue-400/25 bg-gradient-to-b from-[#101D32] via-[#0B1424] to-[#080D17] shadow-[0_20px_60px_rgba(0,0,0,0.18)] sm:translate-y-5 lg:translate-y-12 lg:border-white/[0.07] lg:bg-none lg:bg-[#0A0F19]/80"
                } hover:border-blue-400/25 hover:shadow-[0_25px_70px_rgba(37,99,235,0.10)]`}
              >
                {/* Card glow */}
                <div
                  className={`pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full blur-[80px] transition-opacity duration-500 ${
                    isFeatured
                      ? "bg-blue-500/[0.12]"
                      : "bg-blue-500/[0.06] opacity-0 group-hover:opacity-100"
                  }`}
                />

                {/* Top row */}
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, starIndex) => (
                      <Star
                        key={starIndex}
                        size={14}
                        className="fill-blue-400 text-blue-400"
                      />
                    ))}
                  </div>

                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                      isFeatured
                        ? "border-blue-400/20 bg-blue-500/10 text-blue-300"
                        : "border-white/[0.06] bg-white/[0.03] text-slate-500 lg:border-white/[0.06] lg:bg-white/[0.03] lg:text-slate-500"
                    }`}
                  >
                    <Quote size={18} />
                  </div>
                </div>

                {/* Highlight */}
                <div className="relative mt-7">
                  <span
                    className={`inline-flex rounded-full px-3 py-1.5 text-[10px] font-semibold tracking-wide ${
                      isFeatured
                        ? "border border-blue-400/15 bg-blue-500/[0.08] text-blue-200"
                        : "border border-blue-400/15 bg-blue-500/[0.08] text-blue-200 lg:border-white/[0.06] lg:bg-white/[0.025] lg:text-slate-400"
                    }`}
                  >
                    {testimonial.highlight}
                  </span>
                </div>

                {/* Testimonial */}
                <blockquote className="relative mt-5 flex-1">
                  <p
                    className={`text-sm leading-7 sm:text-[13px] sm:leading-6 lg:text-[15px] lg:leading-8 ${
                      isFeatured
                        ? "text-slate-200"
                        : "text-slate-200 lg:text-slate-400"
                    }`}
                  >
                    “{testimonial.quote}”
                  </p>
                </blockquote>

                {/* Added supporting details */}
                <div className="relative mt-6 space-y-3">
                  {testimonial.details.map((detail) => (
                    <div
                      key={detail}
                      className="flex items-center gap-2.5"
                    >
                      <CheckCircle2
                        size={15}
                        className={`shrink-0 ${
                          isFeatured
                            ? "text-blue-300"
                            : "text-blue-300 lg:text-slate-500"
                        }`}
                      />

                      <span
                        className={`text-xs leading-5 ${
                          isFeatured
                            ? "text-slate-300"
                            : "text-slate-300 lg:text-slate-500"
                        }`}
                      >
                        {detail}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Divider */}
                <div className="relative my-7 h-px w-full bg-gradient-to-r from-white/[0.08] via-white/[0.04] to-transparent" />

                {/* Author */}
                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xs font-bold ${
                        isFeatured
                          ? "border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-blue-700/10 text-blue-200"
                          : "border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-blue-700/10 text-blue-200 lg:border-white/[0.07] lg:bg-white/[0.04] lg:text-slate-300"
                      }`}
                    >
                      {testimonial.initials}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {testimonial.name}
                      </p>

                      <p className="mt-1 truncate text-xs text-slate-500">
                        {testimonial.role}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                      isFeatured
                        ? "bg-blue-500/10 text-blue-300"
                        : "bg-blue-500/10 text-blue-300 lg:bg-white/[0.03] lg:text-slate-500 lg:group-hover:text-blue-400"
                    }`}
                  >
                    <ArrowUpRight size={16} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom trust message */}
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-center sm:mt-24 lg:mt-28">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.6)]" />

            A simpler way to care for your home
          </div>

          <p className="max-w-md text-xs leading-6 text-slate-600">
            Less stress. Better coordination. More time for what matters.
          </p>
        </div>
      </div>
    </section>
  );
}
