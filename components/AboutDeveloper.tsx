
import Image from "next/image";
import {
  Code2,
  Lightbulb,
  Layers3,
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";

export default function AboutDeveloperCard() {
  return (
    <section className="relative isolate mx-auto w-full max-w-[380px] pt-12">

      {/* Background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-12 -z-10 h-56 w-64 -translate-x-1/2 rounded-full bg-blue-500/20 blur-[90px]"
      />

      {/* Main card */}
      <article className="relative overflow-visible rounded-[30px] border border-blue-400/20 bg-gradient-to-b from-[#111F33] via-[#0B1626] to-[#080F1C] px-5 pb-5 pt-[64px] shadow-[0_25px_80px_rgba(0,0,0,0.45)] sm:px-6">

        {/* Top border accent */}
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/70 to-transparent" />

        {/* Floating DevCraft logo */}
        <div className="absolute left-1/2 top-0 z-20 h-24 w-24 -translate-x-1/2 -translate-y-1/2">
          <div className="absolute inset-0 rounded-[28px] bg-blue-500/30 blur-xl" />

          <div className="relative h-full w-full rounded-[26px] bg-gradient-to-br from-blue-300 via-blue-600 to-[#152C48] p-[3px] shadow-2xl shadow-blue-950/60">
            <div className="relative h-full w-full overflow-hidden rounded-[23px] border border-white/10 bg-[#0A1423] p-2">
              <Image
                src="/dev_craft.jpg"
                alt="DevCraft Logo"
                fill
                priority
                sizes="96px"
                className="object-contain p-2"
              />
            </div>
          </div>
        </div>

        {/* Developer identity */}
        <div className="flex flex-col items-center text-center">

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/[0.08] px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]" />

            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-blue-300">
              The Creator Behind HouseHub
            </span>
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-white">
            Solomon Arthur
          </h2>

          <div className="mt-2 flex items-center gap-2">
            <CheckCircle2 size={14} className="text-blue-400" />

            <span className="text-sm font-medium text-blue-300">
              Application Developer
            </span>
          </div>

          {/* Description */}
          <p className="mt-3 max-w-[280px] text-sm leading-6 text-slate-400">
            I turn ideas into practical digital experiences,
            combining thoughtful design, intuitive interactions,
            and reliable functionality to make everyday tasks simpler.
          </p>
        </div>

        {/* Developer principles */}
        <div className="mt-5 grid grid-cols-3 gap-2">

          <div className="group flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-2 py-3 transition-all duration-300 hover:border-blue-400/30 hover:bg-blue-500/[0.07]">
            <Lightbulb
              size={20}
              className="text-blue-400 transition-transform group-hover:-translate-y-1"
            />
            <span className="text-[9px] font-bold tracking-[0.12em] text-slate-300">
              CREATE
            </span>
          </div>

          <div className="group flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-2 py-3 transition-all duration-300 hover:border-blue-400/30 hover:bg-blue-500/[0.07]">
            <Layers3
              size={20}
              className="text-blue-400 transition-transform group-hover:-translate-y-1"
            />
            <span className="text-[9px] font-bold tracking-[0.12em] text-slate-300">
              DESIGN
            </span>
          </div>

          <div className="group flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-2 py-3 transition-all duration-300 hover:border-blue-400/30 hover:bg-blue-500/[0.07]">
            <Code2
              size={20}
              className="text-blue-400 transition-transform group-hover:-translate-y-1"
            />
            <span className="text-[9px] font-bold tracking-[0.12em] text-slate-300">
              BUILD
            </span>
          </div>

        </div>

        {/* Brand footer */}
        <div className="mt-4 border-t border-white/[0.08] pt-4">

          <div className="flex items-center justify-between gap-3">

            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                A creation by
              </p>

              <div className="mt-1 flex items-center gap-1">
                <Sparkles size={15} className="text-blue-400" />

                <span className="text-lg font-extrabold tracking-tight text-white">
                  DevCraft
                  <span className="text-blue-400">.</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-blue-400/15 bg-blue-500/[0.06] px-3 py-2">
              <span className="text-[9px] font-bold tracking-wider text-blue-300">
                HOUSEHUB
              </span>
              <ArrowUpRight size={13} className="text-blue-400" />
            </div>

          </div>

          <p className="mt-3 text-center text-[9px] font-medium uppercase tracking-[0.17em] text-slate-600">
            Crafting digital experiences with purpose.
          </p>

        </div>
      </article>
    </section>
  );
}