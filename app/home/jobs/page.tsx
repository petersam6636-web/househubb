"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import Header from "@/components/Header";
import JobsDashboard from "@/components/jobs/JobsDashboard";
import { fetchProjectForUser, getErrorMessage } from "@/lib/projectService";
import useApp from "@/lib/useApp";
import type { ProjectWithRelations } from "@/types";

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#05070D]">
          <Header />
          <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-slate-400">
            Loading jobs...
          </main>
        </div>
      }
    >
      <JobsPageContent />
    </Suspense>
  );
}

function JobsPageContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("id") ?? searchParams.get("projectId");
  const { projects, setProjects, authenticatedId } = useApp();
  const cachedProject = useMemo(
    () => projects.find((project) => project.id === projectId) ?? null,
    [projects, projectId]
  );
  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const project =
    cachedProject?.id === projectId
      ? cachedProject
      : loadedProject?.id === projectId
        ? loadedProject
        : null;

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!projectId) {
        setLoadError("Select a project to view its jobs.");
        setIsLoading(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view this project's jobs.");
        setIsLoading(false);
        return;
      }

      if (cachedProject) {
        setLoadedProject(cachedProject);
        setLoadError(null);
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

        if (!result) {
          throw new Error("This project could not be found.");
        }

        if (cancelled) return;

        setLoadedProject(result);
        setProjects((currentProjects) => [
          ...currentProjects.filter((item) => item.id !== result.id),
          result,
        ]);
      } catch (error) {
        console.error("Unable to load jobs project.", error);

        if (!cancelled) {
          setLoadError(
            getErrorMessage(error, "Unable to load this project's jobs.")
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
  }, [authenticatedId, cachedProject, projectId, setProjects]);

  if (isLoading && !project) {
    return (
      <div className="min-h-dvh bg-[#05070D]">
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-slate-400">
          Loading jobs...
        </main>
      </div>
    );
  }

  if (!project || loadError) {
    return (
      <div className="min-h-dvh bg-[#05070D] text-white">
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center px-4 py-10">
          <section className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#0B1220] p-7 text-center">
            <h1 className="text-lg font-semibold">Jobs unavailable</h1>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {loadError ?? "This project could not be found."}
            </p>
            <Link
              href={projectId ? `/home/${projectId}` : "/home/project"}
              className="mt-6 inline-flex items-center justify-center rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
            >
              Back to project
            </Link>
          </section>
        </main>
      </div>
    );
  }

  return <JobsDashboard project={project} />;
}
