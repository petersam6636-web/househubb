"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BriefcaseBusiness,
  ChevronDown,
  GraduationCap,
  LoaderCircle,
  LogOut,
  MessageCircle,
  Receipt,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";

import AuthEntryButton from "@/components/AuthEntryButton";
import SignOutConfirmation from "@/components/SignOutConfirmation";
import { getAccountProfile, type AccountProfile } from "@/lib/accountProfile";
import { ADMIN_USER_ID } from "@/lib/adminAccess";
import { fetchProjectsForUser, getErrorMessage } from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import useApp from "@/lib/useApp";
import type { ProjectWithRelations } from "@/types";

type HeaderAuthState = {
  isResolved: boolean;
  user: AccountProfile | null;
};

type QuickAction = "Students" | "Jobs" | "Transactions";

const navigation: {
  name: QuickAction;
  icon: typeof Users;
}[] = [
  { name: "Students", icon: Users },
  { name: "Jobs", icon: BriefcaseBusiness },
  { name: "Transactions", icon: Receipt },
];

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U"
  );
}

function getProjectDestination(
  action: QuickAction | null,
  project: ProjectWithRelations
) {
  if (action === "Students") {
    return `/home/${project.id}/students?id=${project.id}`;
  }
  if (action === "Jobs") return `/home/jobs?id=${project.id}`;
  if (action === "Transactions") {
    return `/home/wholemessage?projectId=${project.id}`;
  }
  return null;
}

export default function Header() {
  const router = useRouter();
  const {
    authenticatedId,
    projects,
    setProjects,
    setAuthenticatedId,
  } = useApp();
  const [authState, setAuthState] = useState<HeaderAuthState>({
    isResolved: false,
    user: null,
  });
  const [quickAction, setQuickAction] = useState<QuickAction | null>(null);
  const [projectSearch, setProjectSearch] = useState("");
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);
  const [isProjectPickerExpanded, setIsProjectPickerExpanded] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const currentUser = authState.user;
  const showAuthenticatedNavigation =
    authState.isResolved && currentUser !== null;
  const showGetStarted = authState.isResolved && currentUser === null;

  const filteredProjects = useMemo(() => {
    const query = projectSearch.trim().toLowerCase();
    if (!query) return projects;

    return projects.filter((project) => {
      const projectFields = [
        project.title,
        project.school_name,
        project.academic_year,
        project.location ?? "",
      ];
      const studentFields = project.students.flatMap((student) => [
        student.full_name,
        student.index_number ?? "",
      ]);

      return [...projectFields, ...studentFields].some((value) =>
        value.toLowerCase().includes(query)
      );
    });
  }, [projectSearch, projects]);
  const visibleProjects = isProjectPickerExpanded
    ? filteredProjects
    : filteredProjects.slice(0, 3);
  const remainingProjectCount = Math.max(filteredProjects.length - 3, 0);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setAuthenticatedId(user?.id ?? null);
      setAuthState({
        isResolved: true,
        user: user ? getAccountProfile(user) : null,
      });
    });

    return () => subscription.unsubscribe();
  }, [setAuthenticatedId]);

  useEffect(() => {
    if (!authenticatedId) {
      setUnreadMessageCount(0);
      return;
    }

    let active = true;

    async function loadUnreadCount() {
      try {
        const response = await fetch("/api/messages?unreadCount=true", {
          cache: "no-store",
        });
        const result: unknown = await response.json();

        if (!response.ok) {
          const errorMessage =
            typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof result.error === "string"
              ? result.error
              : `Unable to load inbox count (${response.status}).`;
          throw new Error(errorMessage);
        }

        if (
          typeof result !== "object" ||
          result === null ||
          !("unreadCount" in result) ||
          typeof result.unreadCount !== "number"
        ) {
          throw new Error("The inbox count response was invalid.");
        }

        if (active) setUnreadMessageCount(result.unreadCount);
      } catch (error) {
        console.error("Unable to load the unread inbox count.", error);
      }
    }

    void loadUnreadCount();

    const channel = supabase
      .channel(`message-inbox-${authenticatedId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${ADMIN_USER_ID}`,
        },
        () => void loadUnreadCount()
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Inbox realtime subscription failed.", error ?? status);
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [authenticatedId]);

  useEffect(() => {
    function resetNavigation() {
      setQuickAction(null);
      setIsProjectPickerExpanded(false);
      setProjectSearch("");
      setIsAccountOpen(false);
    }

    function handlePopState() {
      resetNavigation();
    }

    function handleInternalLinkClick(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;

      const destination = new URL(anchor.href, window.location.origin);
      if (destination.origin === window.location.origin) {
        resetNavigation();
      }
    }

    window.addEventListener("popstate", handlePopState);
    document.addEventListener("click", handleInternalLinkClick);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("click", handleInternalLinkClick);
    };
  }, []);

  useEffect(() => {
    if (!quickAction && !isAccountOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setQuickAction(null);
        setIsProjectPickerExpanded(false);
        setIsAccountOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isAccountOpen, quickAction]);

  useEffect(() => {
    if (!quickAction) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [quickAction]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setIsAccountOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  async function openProjectPicker(action: QuickAction) {
    setQuickAction(action);
    setIsProjectPickerExpanded(false);
    setProjectSearch("");
    setProjectLoadError(null);
    setIsAccountOpen(false);

    if (!currentUser) {
      setProjectLoadError("Sign in to choose a project.");
      return;
    }

    setIsLoadingProjects(true);
    try {
      const loadedProjects = await fetchProjectsForUser(currentUser.id);
      setProjects(loadedProjects);
    } catch (error) {
      console.error("Unable to load projects for header navigation.", error);
      setProjectLoadError(
        getErrorMessage(error, "Unable to load your projects.")
      );
    } finally {
      setIsLoadingProjects(false);
    }
  }

  function openProject(project: ProjectWithRelations) {
    const destination = getProjectDestination(quickAction, project);
    if (!destination) return;

    setQuickAction(null);
    setIsProjectPickerExpanded(false);
    setProjectSearch("");
    router.push(destination);
  }

  const actionTitle =
    quickAction === "Students"
      ? "Choose a project to view students"
      : quickAction === "Jobs"
        ? "Choose a project to manage jobs"
        : "Choose a project to view transactions";

  return (
    <>
      <header className="sticky top-0 z-50 h-[72px] w-full border-b border-white/[0.06] bg-[#05070D]/95 shadow-[0_8px_35px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-1 px-2 sm:gap-3 sm:px-4 lg:px-8">
          <Link
            href="/home#home"
            className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2.5"
          >
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-blue-400/20 bg-[#05070D] shadow-[0_4px_16px_rgba(37,99,235,0.3)] sm:size-10 sm:rounded-xl">
              <Image
                src="/househub_logo.png"
                alt=""
                width={40}
                height={40}
                className="size-full object-contain"
              />
            </span>
            <span className="whitespace-nowrap text-[14px] font-bold tracking-tight text-white sm:text-lg">
              House<span className="text-blue-400">Hub</span>
            </span>
          </Link>

          {showAuthenticatedNavigation ? (
            <nav
              aria-label="Main navigation"
              className="flex shrink-0 items-center gap-0.5 sm:gap-1"
            >
              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    type="button"
                    aria-label={item.name}
                    aria-haspopup="dialog"
                    aria-expanded={quickAction === item.name}
                    onClick={() => void openProjectPicker(item.name)}
                    className="group flex size-9 items-center justify-center rounded-xl text-slate-400 transition-colors duration-200 hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:hidden"
                  >
                    <Icon size={18} />
                  </button>
                );
              })}

              <Link
                href="/home/messages"
                aria-label={
                  unreadMessageCount > 0
                    ? `Inbox, ${unreadMessageCount} unread messages`
                    : "Inbox"
                }
                title="Inbox"
                className="flex size-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:size-auto sm:gap-1.5 sm:px-2 sm:py-2 md:px-2.5 lg:px-3"
              >
                <span className="relative flex">
                  <MessageCircle size={16} />
                  {unreadMessageCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-2 -top-2 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-[#05070D]"
                    >
                      {unreadMessageCount > 99 ? "99+" : unreadMessageCount}
                    </span>
                  )}
                </span>
                <span className="hidden text-[11px] font-semibold sm:inline md:hidden lg:inline lg:text-xs">
                  Inbox
                </span>
              </Link>

              {navigation.map((item) => (
                <button
                  key={`${item.name}-tablet`}
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={quickAction === item.name}
                  onClick={() => void openProjectPicker(item.name)}
                  className="hidden whitespace-nowrap rounded-lg px-2 py-2 text-[11px] font-semibold text-slate-400 transition-colors duration-200 hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:block md:hidden sm:px-2.5 sm:text-xs"
                >
                  {item.name}
                </button>
              ))}

              {navigation.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={`${item.name}-desktop`}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={quickAction === item.name}
                    onClick={() => void openProjectPicker(item.name)}
                    className="hidden items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors duration-200 hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:flex lg:px-4"
                  >
                    <Icon size={16} />
                    {item.name}
                  </button>
                );
              })}

              <Link
                href="/home/settings"
                aria-label="Settings"
                className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[11px] font-semibold text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:flex md:hidden sm:text-xs"
              >
                Settings
              </Link>

              <Link
                href="/home/settings"
                aria-label="Settings"
                title="Settings"
                className="flex size-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.05] hover:text-white sm:hidden"
              >
                <Settings size={18} />
              </Link>
            </nav>
          ) : showGetStarted ? (
            <AuthEntryButton
              ariaLabel="Get started with HouseHub"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-[11px] font-semibold text-white transition hover:bg-blue-500 sm:min-h-10 sm:px-4 sm:text-xs"
            >
              Get started
              <ArrowRight size={13} />
            </AuthEntryButton>
          ) : (
            <span aria-hidden="true" className="h-9 w-8 shrink-0" />
          )}

          {showAuthenticatedNavigation && currentUser ? (
            <div
              ref={accountMenuRef}
              className="relative hidden shrink-0 md:block"
            >
              <button
                type="button"
                aria-label="Open account menu"
                aria-haspopup="menu"
                aria-expanded={isAccountOpen}
                onClick={() => {
                  setIsAccountOpen((open) => !open);
                  setQuickAction(null);
                }}
                className="flex items-center gap-2 rounded-xl p-1 text-left transition hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:px-2 sm:py-1.5"
              >
                {currentUser.avatar ? (
                  <Image
                    src={currentUser.avatar}
                    alt=""
                    width={36}
                    height={36}
                    unoptimized
                    className="size-8 rounded-full border border-blue-400/25 object-cover sm:size-9"
                  />
                ) : (
                  <span className="flex size-8 items-center justify-center rounded-full border border-blue-400/25 bg-blue-500/15 text-[10px] font-bold text-blue-200 sm:size-9">
                    {getInitials(currentUser.name)}
                  </span>
                )}
                <span className="hidden max-w-40 flex-col md:flex">
                  <span className="truncate text-xs font-semibold text-slate-100">
                    {currentUser.name}
                  </span>
                  <span className="max-w-40 truncate text-[10px] text-slate-500">
                    {currentUser.email}
                  </span>
                </span>
                <ChevronDown
                  size={14}
                  className={`hidden text-slate-500 transition-transform md:block ${
                    isAccountOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div
                role="menu"
                aria-label="Account options"
                className={`absolute right-0 top-full z-[70] mt-2 w-72 origin-top-right rounded-2xl border border-white/[0.08] bg-[#0B1424] p-2 shadow-[0_18px_55px_rgba(0,0,0,0.55)] transition-all duration-200 ease-out ${
                  isAccountOpen
                    ? "visible translate-y-0 scale-100 opacity-100"
                    : "invisible -translate-y-1 scale-[0.98] opacity-0"
                }`}
              >
                <div className="flex items-center gap-3 border-b border-white/[0.06] px-3 py-3">
                  {currentUser.avatar ? (
                    <Image
                      src={currentUser.avatar}
                      alt=""
                      width={40}
                      height={40}
                      unoptimized
                      className="size-10 rounded-full border border-blue-400/20 object-cover"
                    />
                  ) : (
                    <span className="flex size-10 items-center justify-center rounded-full border border-blue-400/20 bg-blue-500/15 text-xs font-bold text-blue-200">
                      {getInitials(currentUser.name)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">
                      {currentUser.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      {currentUser.email}
                    </span>
                  </span>
                </div>
                <Link
                  href="/home/settings"
                  role="menuitem"
                  onClick={() => setIsAccountOpen(false)}
                  className="mt-2 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                >
                  <Settings size={16} className="text-blue-300" />
                  Account settings
                </Link>
                <SignOutConfirmation
                  redirectTo="/home"
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-red-500/[0.08] hover:text-red-200"
                >
                  <LogOut size={16} className="text-red-300" />
                  Sign out
                </SignOutConfirmation>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {quickAction && (
        <div
          className={`fixed inset-0 z-[100] flex overflow-hidden bg-black/65 backdrop-blur-sm ${
            isProjectPickerExpanded
              ? "items-center justify-center p-0 sm:p-4"
              : "items-start justify-center px-3 pb-4 pt-[72px] sm:px-5"
          }`}
          style={{ animation: "househub-backdrop-in 200ms ease-out both" }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setQuickAction(null);
              setIsProjectPickerExpanded(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-picker-title"
            className={`flex w-full flex-col overflow-hidden border border-blue-400/15 bg-[#0B1424] shadow-[0_28px_90px_rgba(0,0,0,0.65)] ${
              isProjectPickerExpanded
                ? "h-dvh max-w-6xl rounded-none sm:h-[calc(100dvh-2rem)] sm:rounded-[24px]"
                : "max-h-[calc(100dvh-88px)] max-w-2xl rounded-[24px]"
            }`}
            style={{ animation: "househub-modal-in 200ms ease-out both" }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-4 py-4 sm:px-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
                  {quickAction}
                </p>
                <h2
                  id="project-picker-title"
                  className="mt-1 text-base font-semibold text-white sm:text-lg"
                >
                  {actionTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Search by project name, student name, or student identity.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close project picker"
                onClick={() => {
                  setQuickAction(null);
                  setIsProjectPickerExpanded(false);
                }}
                className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-5">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  autoFocus
                  type="search"
                  value={projectSearch}
                  onChange={(event) => setProjectSearch(event.target.value)}
                  placeholder="Search project, student name, or identity..."
                  aria-label="Search by project, student name, or student identity"
                  className="h-11 w-full rounded-xl border border-white/[0.08] bg-[#060d18] pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              {projectLoadError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-red-400/15 bg-red-500/[0.05] px-3.5 py-3 text-xs leading-5 text-red-200"
                >
                  {projectLoadError}
                </p>
              )}

              {isLoadingProjects ? (
                <div className="flex min-h-40 flex-1 items-center justify-center gap-2 text-xs text-slate-400">
                  <LoaderCircle size={16} className="animate-spin" />
                  Loading your projects...
                </div>
              ) : filteredProjects.length > 0 ? (
                <div
                  className={`premium-scrollbar mt-4 min-h-0 flex-1 overflow-y-auto pr-1 ${
                    isProjectPickerExpanded
                      ? "grid grid-cols-1 content-start gap-3 sm:grid-cols-2 lg:grid-cols-3"
                      : "space-y-2"
                  }`}
                >
                  {visibleProjects.map((project) => {
                    const query = projectSearch.trim().toLowerCase();
                    const matchingStudents = query
                      ? project.students.filter((student) =>
                          [
                            student.full_name,
                            student.index_number ?? "",
                          ].some((value) =>
                            value.toLowerCase().includes(query)
                          )
                        )
                      : [];

                    return (
                      <button
                        key={project.id}
                        type="button"
                        onPointerEnter={() => {
                          const destination = getProjectDestination(
                            quickAction,
                            project
                          );
                          if (destination) router.prefetch(destination);
                        }}
                        onFocus={() => {
                          const destination = getProjectDestination(
                            quickAction,
                            project
                          );
                          if (destination) router.prefetch(destination);
                        }}
                        onClick={() => openProject(project)}
                        className="group flex w-full items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-[#080E19] p-2.5 text-left transition hover:border-blue-400/25 hover:bg-blue-500/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:gap-3 sm:p-3"
                      >
                        <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-400/15 bg-blue-500/[0.08] sm:size-12">
                          {project.logo_image ? (
                            <Image
                              src={project.logo_image}
                              alt=""
                              width={48}
                              height={48}
                              unoptimized
                              className="size-full object-cover"
                            />
                          ) : (
                            <GraduationCap
                              size={21}
                              className="text-blue-300"
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-white">
                              {project.title}
                            </span>
                            <span className="rounded-full border border-blue-400/10 bg-blue-500/[0.06] px-2 py-0.5 text-[10px] font-medium text-blue-200">
                              {project.academic_year}
                            </span>
                          </span>
                          <span className="mt-1 block truncate text-xs text-slate-300">
                            {project.school_name}
                          </span>
                          <span className="mt-1 block truncate text-[10px] text-slate-500">
                            {matchingStudents.length > 0
                              ? `Student match · ${matchingStudents
                                  .slice(0, 2)
                                  .map(
                                    (student) =>
                                      `${student.full_name}${
                                        student.index_number
                                          ? ` (${student.index_number})`
                                          : ""
                                      }`
                                  )
                                  .join(", ")}${
                                  matchingStudents.length > 2
                                    ? ` +${matchingStudents.length - 2} more`
                                    : ""
                                }`
                              : `Student identity · ${project.students.length} ${
                                  project.students.length === 1
                                    ? "student"
                                    : "students"
                                }`}
                          </span>
                        </span>
                        <ArrowRight
                          size={16}
                          className="shrink-0 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-blue-300"
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-40 flex-1 flex-col items-center justify-center px-4 text-center">
                  <Search size={20} className="text-slate-600" />
                  <p className="mt-3 text-sm font-medium text-slate-300">
                    {projects.length === 0
                      ? "No projects found"
                      : "No matching projects"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {projects.length === 0
                      ? "Create a project to use this shortcut."
                      : "Try another house, student identity, or student name."}
                  </p>
                </div>
              )}

              {!isProjectPickerExpanded &&
                !isLoadingProjects &&
                remainingProjectCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsProjectPickerExpanded(true)}
                    className="mt-3 inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-400/15 bg-blue-500/[0.06] px-4 text-xs font-semibold text-blue-200 transition hover:border-blue-400/30 hover:bg-blue-500/[0.11]"
                  >
                    View {remainingProjectCount} more{" "}
                    {remainingProjectCount === 1 ? "project" : "projects"}
                    <ArrowRight size={14} />
                  </button>
                )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
