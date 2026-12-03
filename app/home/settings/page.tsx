"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Link2,
  LoaderCircle,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import Header from "@/components/Header";
import AboutDeveloperCard from "@/components/AboutDeveloper";
import SignOutConfirmation from "@/components/SignOutConfirmation";
import { getAccountProfile, type AccountProfile } from "@/lib/accountProfile";
import { getErrorMessage } from "@/lib/errorMessage";
import { getProjectOwnerIds } from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import useApp from "@/lib/useApp";

type ShareableProject = {
  id: string;
  title: string;
  school_name: string;
  academic_year: string;
  logo_image: string | null;
};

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

export default function SettingsPage() {
  const { authenticatedId } = useApp();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isShareResultsOpen, setIsShareResultsOpen] = useState(false);
  const [shareProjects, setShareProjects] = useState<ShareableProject[]>([]);
  const [isLoadingShareProjects, setIsLoadingShareProjects] = useState(false);
  const [shareProjectsError, setShareProjectsError] = useState<string | null>(
    null
  );
  const [selectedShareProject, setSelectedShareProject] =
    useState<ShareableProject | null>(null);
  const [shareResultsUrl, setShareResultsUrl] = useState("");
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [shareLinkError, setShareLinkError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      setProfile(
        session?.user ? getAccountProfile(session.user) : null
      );
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isProfileOpen && !isShareResultsOpen) return;

    const previousOverflow = document.body.style.overflow;
    const rootElement = document.documentElement;
    const previousRootOverflow = rootElement.style.overflow;
    document.body.style.overflow = "hidden";
    rootElement.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        setIsShareResultsOpen(false);
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      rootElement.style.overflow = previousRootOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isProfileOpen, isShareResultsOpen]);

  async function openShareResults() {
    setSelectedShareProject(null);
    setShareResultsUrl("");
    setShareLinkCopied(false);
    setShareLinkError(null);
    setIsShareResultsOpen(true);
    setShareProjectsError(null);

    if (!authenticatedId) {
      setShareProjectsError("Sign in to choose one of your projects.");
      return;
    }

    setIsLoadingShareProjects(true);
    try {
      const ownerIds = await getProjectOwnerIds(authenticatedId);
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, school_name, academic_year, logo_image")
        .in("user_id", ownerIds)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setShareProjects((data ?? []) as ShareableProject[]);
    } catch (error) {
      console.error("Unable to load projects to share.", error);
      setShareProjectsError(
        getErrorMessage(error, "Unable to load your projects.")
      );
    } finally {
      setIsLoadingShareProjects(false);
    }
  }

  function selectShareProject(project: ShareableProject) {
    setSelectedShareProject(project);
    setShareResultsUrl(
      new URL(
        `/home/Find?id=${encodeURIComponent(project.id)}`,
        window.location.origin
      ).toString()
    );
    setShareLinkCopied(false);
    setShareLinkError(null);
  }

  function closeShareResults() {
    setIsShareResultsOpen(false);
    setSelectedShareProject(null);
    setShareResultsUrl("");
    setShareLinkCopied(false);
    setShareLinkError(null);
  }

  async function copyShareResultsUrl() {
    if (!shareResultsUrl) return;

    try {
      await navigator.clipboard.writeText(shareResultsUrl);
      setShareLinkCopied(true);
      setShareLinkError(null);
    } catch (error) {
      console.error("Unable to copy the student results link.", error);
      setShareLinkCopied(false);
      setShareLinkError(
        "Unable to copy the link. Select and copy it from the field below."
      );
    }
  }

  const displayName = profile?.name || "HouseHub member";
  const email = profile?.email || "No email address available";
  const linksHref = authenticatedId
    ? `/home/link?id=${encodeURIComponent(authenticatedId)}`
    : null;

  return (
    <>
      <Header />

      <main className="relative min-h-[calc(100dvh-72px)] overflow-hidden bg-[#0B1220] px-4 py-8 text-white sm:px-6 sm:py-11">
        <div className="pointer-events-none absolute -right-36 -top-32 size-[30rem] rounded-full bg-blue-500/[0.08] blur-[140px]" />
        <div className="pointer-events-none absolute -left-40 top-[34rem] size-[25rem] rounded-full bg-sky-500/[0.05] blur-[130px]" />

        <div className="relative mx-auto w-full max-w-6xl">
          <Link
            href="/home/project"
            className="mb-7 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/25 hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={15} />
            Back
          </Link>

          <div className="mb-8 flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.08] text-blue-300">
              <UserRound size={20} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-blue-300">
                HouseHub account
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Settings
              </h1>
            </div>
          </div>

          {isLoading ? (
            <div className="animate-pulse space-y-5">
              <div className="h-52 rounded-[26px] border border-white/[0.06] bg-[#0B1424]" />
              <div className="h-28 rounded-[26px] border border-white/[0.06] bg-[#0B1424]" />
            </div>
          ) : profile ? (
            <div className="space-y-5">
              <section className="relative overflow-hidden rounded-[28px] border border-blue-400/[0.12] bg-gradient-to-br from-[#11203A] via-[#0B1424] to-[#080D18] shadow-[0_24px_80px_rgba(0,0,0,0.2)]">
                <div className="pointer-events-none absolute -right-16 -top-28 size-72 rounded-full border border-blue-300/[0.065]" />
                <div className="pointer-events-none absolute -right-8 -top-20 size-52 rounded-full border border-blue-300/[0.055]" />

                <div className="relative flex flex-col gap-5 px-5 py-7 sm:flex-row sm:items-center sm:px-8 sm:py-8">
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={`${displayName} profile`}
                      referrerPolicy="no-referrer"
                      className="size-[68px] shrink-0 rounded-[22px] border border-white/10 bg-[#101827] object-cover shadow-xl"
                    />
                  ) : (
                    <div className="flex size-[68px] shrink-0 items-center justify-center rounded-[22px] border border-blue-300/15 bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-bold text-white shadow-xl">
                      {getInitials(displayName)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-blue-300/15 bg-blue-500/[0.08] px-2.5 py-1 text-[10px] font-semibold text-blue-200">
                      <ShieldCheck size={13} />
                      Account overview
                    </div>
                    <h2 className="truncate text-xl font-bold tracking-tight text-white">
                      {displayName}
                    </h2>
                    <p className="mt-1 truncate text-sm text-slate-400">
                      {email}
                    </p>
                  </div>

                  <div className="flex w-fit items-center gap-2 rounded-xl border border-blue-400/10 bg-blue-500/[0.05] px-3 py-2">
                    <span className="size-1.5 rounded-full bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.65)]" />
                    <span className="text-[10px] font-semibold text-blue-200">
                      Signed in
                    </span>
                  </div>
                </div>

                <div className="relative border-t border-white/[0.06] px-5 py-4 sm:px-8">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <Mail size={14} className="text-blue-300/80" />
                    <span className="truncate">{email}</span>
                  </div>
                </div>
              </section>

              {linksHref ? (
                <Link
                  href={linksHref}
                  className="group flex items-center gap-4 rounded-[26px] border border-blue-400/[0.14] bg-gradient-to-r from-blue-500/[0.075] to-[#0B1424] p-5 shadow-[0_18px_55px_rgba(0,0,0,0.16)] transition duration-200 hover:border-blue-400/30 hover:from-blue-500/[0.11] sm:p-6"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.09] text-blue-300 transition group-hover:bg-blue-500/[0.15]">
                    <Link2 size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-white">Links</h2>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">
                      Open your personal HouseHub linking QR code.
                    </p>
                  </div>
                  <ArrowRight
                    size={17}
                    className="shrink-0 text-blue-300 transition group-hover:translate-x-1"
                  />
                </Link>
              ) : (
                <div className="flex min-h-24 items-center gap-4 rounded-[26px] border border-white/[0.07] bg-[#0B1424] p-5 text-sm text-slate-400">
                  <Link2 size={20} className="text-blue-300" />
                  Your account link is loading.
                </div>
              )}

              {linksHref && (
                <Link
                  href="/home/linkUser"
                  className="group flex items-center gap-4 rounded-[26px] border border-blue-400/[0.14] bg-gradient-to-r from-blue-500/[0.075] to-[#0B1424] p-5 shadow-[0_18px_55px_rgba(0,0,0,0.16)] transition duration-200 hover:border-blue-400/30 hover:from-blue-500/[0.11] sm:p-6"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.09] text-blue-300 transition group-hover:bg-blue-500/[0.15]">
                    <ShieldCheck size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-white">
                      Linked accounts
                    </h2>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">
                      Review, block, or remove accounts connected to your projects.
                    </p>
                  </div>
                  <ArrowRight
                    size={17}
                    className="shrink-0 text-blue-300 transition group-hover:translate-x-1"
                  />
                </Link>
              )}

              {linksHref && (
                <button
                  type="button"
                  onClick={() => void openShareResults()}
                  className="group flex w-full items-center gap-4 rounded-[26px] border border-blue-400/[0.14] bg-gradient-to-r from-blue-500/[0.075] to-[#0B1424] p-5 text-left shadow-[0_18px_55px_rgba(0,0,0,0.16)] transition duration-200 hover:border-blue-400/30 hover:from-blue-500/[0.11] sm:p-6"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-blue-400/15 bg-blue-500/[0.09] text-blue-300 transition group-hover:bg-blue-500/[0.15]">
                    <Link2 size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-white">
                      Share results
                    </h2>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">
                      Choose a project and help a student find their results.
                    </p>
                  </div>
                  <ArrowRight
                    size={17}
                    className="shrink-0 text-blue-300 transition group-hover:translate-x-1"
                  />
                </button>
              )}

              <section className="flex flex-col gap-5 rounded-[26px] border border-white/[0.07] bg-[#0B1424] p-5 shadow-[0_18px_55px_rgba(0,0,0,0.14)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/10 bg-blue-500/[0.06] text-blue-300">
                    <LogOut size={17} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Sign out
                    </h2>
                    <p className="mt-1 max-w-md text-xs leading-5 text-slate-400">
                      Sign out of your HouseHub account on this device.
                    </p>
                  </div>
                </div>
                <SignOutConfirmation className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-400/15 bg-blue-500/[0.07] px-4 text-xs font-semibold text-blue-100 transition hover:border-blue-400/30 hover:bg-blue-500/[0.13]">
                  <LogOut size={15} />
                  Sign out
                </SignOutConfirmation>
              </section>
            </div>
          ) : (
            <section className="rounded-[28px] border border-white/[0.07] bg-[#0B1424] px-6 py-14 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-blue-400/10 bg-blue-500/[0.07] text-blue-300">
                <UserRound size={24} />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">
                No account found
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Sign in to view your HouseHub settings.
              </p>
              <Link
                href="/"
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                Go to HouseHub
              </Link>
            </section>
          )}
        </div>
      </main>

      {isShareResultsOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="share-results-overlay fixed inset-0 z-[1150] h-dvh w-full overflow-hidden overscroll-none bg-[#0B1220] text-white"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeShareResults();
              }
            }}
          >
            <div className="pointer-events-none absolute -right-36 -top-32 size-[30rem] rounded-full bg-blue-500/[0.08] blur-[140px]" />
            <div className="pointer-events-none absolute -left-40 top-[34rem] size-[25rem] rounded-full bg-sky-500/[0.05] blur-[130px]" />

            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="share-results-title"
              className={`relative mx-auto flex h-dvh max-h-dvh w-full ${
                selectedShareProject
                  ? "max-w-md items-center justify-center overflow-hidden px-4 py-4"
                  : "max-w-6xl flex-col overflow-hidden px-4 py-6 sm:px-6 sm:py-9"
              }`}
            >
              {selectedShareProject ? (
                <div className="share-results-scroll relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-[24px] border border-blue-400/15 bg-gradient-to-br from-[#101B2D] to-[#0B1220] p-3 shadow-[0_20px_80px_rgba(0,0,0,0.4)] sm:p-4">
                  <button
                    type="button"
                    onClick={closeShareResults}
                    aria-label="Close student QR code"
                    className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    <X size={17} />
                  </button>
                  <div className="flex flex-col items-center text-center">
                    <div className="mb-2 flex size-9 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
                      <Link2 size={17} />
                    </div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-blue-300">
                      HouseHub sharing
                    </p>
                    <h1
                      id="share-results-title"
                      className="mt-1 text-base font-semibold tracking-tight text-white"
                    >
                      {selectedShareProject.title}
                    </h1>
                    <p className="mt-1 max-w-[260px] text-[11px] leading-4 text-slate-400">
                      Students can scan this code to open Find and look up
                      their own results.
                    </p>
                    <div className="mt-3 rounded-[18px] bg-white p-2 shadow-[0_0_35px_rgba(59,130,246,0.12)]">
                      <QRCodeSVG
                        value={shareResultsUrl}
                        size={132}
                        level="H"
                        bgColor="#ffffff"
                        fgColor="#07111f"
                        marginSize={1}
                        title={`${selectedShareProject.title} student results QR code`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyShareResultsUrl()}
                      className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-500"
                    >
                      {shareLinkCopied ? (
                        <Check size={15} />
                      ) : (
                        <Copy size={15} />
                      )}
                      {shareLinkCopied ? "Link copied" : "Copy student link"}
                    </button>
                    <label
                      htmlFor="share-student-results-link"
                      className="mt-3 block w-full text-left text-[9px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      Student link
                    </label>
                    <input
                      id="share-student-results-link"
                      readOnly
                      value={shareResultsUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      className="mt-1 h-9 w-full rounded-xl border border-white/[0.08] bg-[#080F1B] px-3 text-[11px] text-slate-200 outline-none"
                    />
                    {shareLinkError && (
                      <p role="alert" className="mt-2 text-left text-xs text-rose-300">
                        {shareLinkError}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedShareProject(null);
                        setShareResultsUrl("");
                        setShareLinkCopied(false);
                        setShareLinkError(null);
                      }}
                      className="mt-2 inline-flex min-h-8 items-center gap-1.5 text-[11px] font-medium text-slate-400 transition hover:text-white"
                    >
                      <ArrowLeft size={14} />
                      Choose another project
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-blue-300">
                        HouseHub sharing
                      </p>
                      <h1
                        id="share-results-title"
                        className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl"
                      >
                        Share student results
                      </h1>
                      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                        Select a project to generate a QR code for its student
                        results search.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={closeShareResults}
                      aria-label="Close project picker"
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="share-results-scroll mt-6 min-h-0 flex-1 overflow-y-auto overscroll-contain sm:mt-8">
                    {isLoadingShareProjects ? (
                      <div className="flex min-h-40 items-center justify-center text-sm text-slate-400">
                        <LoaderCircle
                          size={18}
                          className="mr-2 animate-spin text-blue-300"
                        />
                        Loading your projects...
                      </div>
                    ) : shareProjectsError ? (
                      <div
                        role="alert"
                        className="rounded-2xl border border-rose-300/15 bg-rose-400/[0.06] p-5 text-sm text-rose-200"
                      >
                        {shareProjectsError}
                      </div>
                    ) : shareProjects.length > 0 ? (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {shareProjects.map((project) => (
                          <button
                            key={project.id}
                            type="button"
                            onClick={() => selectShareProject(project)}
                            className="group flex min-h-32 items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0B1424]/90 p-4 text-left transition hover:border-blue-400/30 hover:bg-blue-500/[0.06]"
                          >
                            {project.logo_image ? (
                              <img
                                src={project.logo_image}
                                alt=""
                                className="size-12 shrink-0 rounded-xl border border-white/10 bg-[#080D18] object-cover"
                              />
                            ) : (
                              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-blue-400/15 bg-blue-500/[0.08] text-blue-300">
                                <Link2 size={19} />
                              </div>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-white">
                                {project.title}
                              </span>
                              <span className="mt-1 block truncate text-xs text-slate-400">
                                {project.school_name}
                              </span>
                              <span className="mt-1 block truncate text-[10px] text-slate-500">
                                {project.academic_year}
                              </span>
                            </span>
                            <ArrowRight
                              size={16}
                              className="shrink-0 text-blue-300 transition group-hover:translate-x-1"
                            />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-white/[0.07] bg-[#0B1424] px-5 py-12 text-center">
                        <p className="text-sm font-semibold text-white">
                          No projects to share yet
                        </p>
                        <p className="mt-2 text-xs leading-5 text-slate-400">
                          Projects you own will appear here.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>,
          document.body
        )}

      {!isLoading && profile && (
        <>
          <button
            type="button"
            onClick={() => setIsProfileOpen(true)}
            aria-label="Open developer card"
            aria-expanded={isProfileOpen}
            className="fixed bottom-5 right-5 z-[1050] flex size-14 items-center justify-center rounded-2xl border border-blue-300/25 bg-gradient-to-br from-blue-500 to-blue-700 text-blue-50 shadow-[0_12px_40px_rgba(0,0,0,0.45)] transition hover:-translate-y-0.5 hover:from-blue-400 hover:to-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:bottom-7 sm:right-7"
          >
            <UserRound size={23} strokeWidth={2.2} />
          </button>

          {isProfileOpen &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsProfileOpen(false);
                  }
                }}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-label="About the developer"
                  className="premium-scrollbar relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto text-white"
                >
                  <AboutDeveloperCard />
                </section>
              </div>,
              document.body
            )}
        </>
      )}
    </>
  );
}
