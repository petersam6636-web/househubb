"use client";

import { useEffect, useRef, useState, type ElementType } from "react";
import { ChevronDown, MoreHorizontal } from "lucide-react";

export type JobFilterOption<T extends string> = {
  id: T;
  label: string;
  icon: ElementType;
  accent: "blue" | "cyan" | "indigo";
};

type JobFilterMenuProps<T extends string> = {
  activeFilter: T;
  options: readonly JobFilterOption<T>[];
  onChange: (filter: T) => void;
};

const accentClasses = {
  blue: "text-blue-300",
  cyan: "text-cyan-300",
  indigo: "text-indigo-300",
} as const;

export default function JobFilterMenu<T extends string>({
  activeFilter,
  options,
  onChange,
}: JobFilterMenuProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative z-30">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => setIsOpen((open) => !open)}
        className={`group flex w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl py-2 text-center text-slate-400 outline-none transition-colors focus-visible:ring-0 sm:gap-2 sm:py-3 ${
          isOpen ? "text-blue-300" : ""
        }`}
      >
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-400 transition-colors group-hover:bg-blue-500/[0.14] sm:h-12 sm:w-12 sm:rounded-2xl"
        >
          <MoreHorizontal className="size-[18px] sm:size-5" />
        </span>
        <span className="inline-flex items-center gap-1 text-[9px] font-medium text-slate-400 group-hover:text-blue-300 sm:text-[10px]">
          Filter
          <ChevronDown
            className={`size-3 transition-transform duration-200 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      <div
        role="menu"
        aria-label="Filter jobs"
        className={`absolute right-0 top-full mt-2 w-52 origin-top-right rounded-2xl border border-slate-700/80 bg-[#0B1220] p-2 text-left shadow-2xl shadow-black/40 transition-all duration-200 ${
          isOpen
            ? "visible translate-y-0 scale-100 opacity-100"
            : "invisible -translate-y-2 scale-95 opacity-0"
        }`}
      >
        {options.map((option) => {
          const Icon = option.icon;
          const active = activeFilter === option.id;

          return (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              onClick={() => {
                onChange(option.id);
                setIsOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition hover:bg-white/[0.06] hover:text-white ${
                active ? "bg-blue-500/[0.08] text-white" : "text-slate-300"
              }`}
            >
              <Icon
                className={`size-4 ${accentClasses[option.accent]}`}
              />
              <span className="flex-1">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
