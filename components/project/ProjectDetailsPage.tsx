
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  RefreshCw,
} from "lucide-react";

import Header from "@/components/Header";
import Loading from "@/components/Loading";
import ProjectDashboardBento from "./ProjectDashboardBento";

import {
  fetchProjectForUser,
  getErrorMessage,
} from "@/lib/projectService";

import useApp from "@/lib/useApp";
import type { ProjectWithRelations } from "@/types";

type ProjectDetailsPageProps = {
  projectId: string;
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );

function formatDate(value: string | null) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function ProjectDetailsPage({
  projectId,
}: ProjectDetailsPageProps) {
  const { projects, setProjects, authenticatedId } = useApp();

  const isValidProjectId = isUuid(projectId);

  const cachedProject = useMemo(
    () => projects.find((project) => project.id === projectId) ?? null,
    [projects, projectId]
  );

  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const project =
    cachedProject?.id === projectId
      ? cachedProject
      : loadedProject?.id === projectId
        ? loadedProject
        : null;

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!isValidProjectId) {
        setLoadError("This project link is invalid.");
        setIsLoading(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view this project.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await fetchProjectForUser(
          authenticatedId,
          projectId
        );

        if (cancelled) return;

        if (!result) {
          setLoadedProject(null);
          setProjects((currentProjects) =>
            currentProjects.filter((item) => item.id !== projectId)
          );
          throw new Error("This project could not be found.");
        }

        setLoadedProject(result);

        setProjects((currentProjects) =>
          currentProjects.some((item) => item.id === result.id)
            ? currentProjects.map((item) =>
                item.id === result.id ? result : item
              )
            : [...currentProjects, result]
        );
      } catch (error) {
        console.error("Unable to load project details.", error);

        if (!cancelled) {
          setLoadError(
            getErrorMessage(
              error,
              "Unable to load project details."
            )
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadProject();

    return () => {
      cancelled = true;
    };
  }, [
    authenticatedId,
    isValidProjectId,
    projectId,
    reloadKey,
    setProjects,
  ]);

  if (isLoading && !project) {
    return (
      <>
        <Header />
        <main className="flex min-h-[calc(100vh-72px)] w-full">
          <Loading />
        </main>
      </>
    );
  }

  if (!project) {
    return (
      <>
        <Header />

        <main className="flex min-h-[calc(100vh-72px)] w-full flex-col items-center justify-center px-5 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10">
            <RefreshCw className="h-6 w-6 text-blue-400" />
          </div>

          <p className="mt-5 text-sm font-semibold text-slate-200">
            {loadError ?? "This project could not be found."}
          </p>

          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-3 text-xs font-semibold text-white transition hover:bg-blue-500"
          >
            Try again
          </button>

          <Link
            href="/home/project"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
          >
            Back to projects
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <Header />

      <main className="min-h-[calc(100vh-72px)] w-full px-3 py-6 text-white sm:px-5 sm:py-8 lg:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <Link
            href="/home/project"
            className="group inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
          >
            <ArrowLeft
              size={15}
              className="transition group-hover:-translate-x-0.5"
            />
            All projects
          </Link>

          {loadError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/15 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-100"
            >
              <span>
                Showing saved project information. The latest refresh failed:{" "}
                {loadError}
              </span>
              <button
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
                className="inline-flex min-h-8 shrink-0 items-center gap-2 rounded-lg border border-amber-200/15 px-3 font-semibold transition hover:bg-amber-200/[0.08]"
              >
                <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
                {isLoading ? "Refreshing..." : "Try again"}
              </button>
            </div>
          )}

          <section className="mt-6 overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-[#101B2D] to-[#0B1220] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.28)] sm:p-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
              Project details
            </p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              {project.title}
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              {project.school_name}
            </p>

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
          </section>

          {/* All dashboard cards and charts */}
          <ProjectDashboardBento project={project} />
        </div>
      </main>
    </>
  );
}
