
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import Header from "@/components/Header";
import useApp from "@/lib/useApp";
import type {
  DailyJob,
  PartTimeJob,
  ProjectWithRelations,
} from "@/types";

import JobsHeroSection from "./JobsHeroSection";
import JobNavigations, {
  type JobContentFilter,
  type JobNavigationTab,
} from "./JobNavigations";
import JobCreateModal from "./JobCreateModal";
import JobOverviewCards from "./JobOverviewCards";
import JobList from "./JobList";
import JobSchedulePanel from "./JobSchedulePanel";
import StudentJobAssignmentsPanel from "./StudentJobAssignmentsPanel";
import JobSchedulingModal from "./JobSchedulingModal";
import { supabase } from "@/lib/supabase-client";

type JobsDashboardProps = {
  project: ProjectWithRelations;
};

export default function JobsDashboard({
  project,
}: JobsDashboardProps) {
  const [activeTab, setActiveTab] =
    useState<JobNavigationTab | null>("daily");
  const [activeFilter, setActiveFilter] =
    useState<JobContentFilter>("daily");
  const [createType, setCreateType] =
    useState<"daily" | "part-time" | null>(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const { setProjects } = useApp();

  const allDailyJobs = project.daily_jobs ?? [];
  const allPartTimeJobs = project.part_time_jobs ?? [];
  const dailyJobs = useMemo(
    () =>
      [...allDailyJobs]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 10),
    [allDailyJobs]
  );
  const partTimeJobs = useMemo(
    () =>
      [...allPartTimeJobs]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 10),
    [allPartTimeJobs]
  );
  const students = project.students ?? [];
  const configuredPartTimeDays = (project.part_time || "Wednesday/Friday")
    .split("/")
    .map((day) => day.trim())
    .filter(Boolean)
    .slice(0, 2);
  const scheduledDays =
    configuredPartTimeDays.length > 0
      ? configuredPartTimeDays
      : ["Wednesday", "Friday"];

  const openCreateModal = (jobType: "daily" | "part-time") => {
    setActiveTab(jobType);
    setActiveFilter(jobType);
    setCreateType(jobType);
  };

  const openScheduleModal = () => {
    setActiveTab("schedule");
    setIsScheduleOpen(true);
  };

  const handleFilterChange = (filter: JobContentFilter) => {
    setActiveFilter(filter);
    setActiveTab(null);
  };

  const handleJobCreated = (job: DailyJob | PartTimeJob) => {
    setProjects((currentProjects) =>
      currentProjects.map((currentProject) => {
        if (currentProject.id !== project.id) return currentProject;

        if ("job_day" in job) {
          return {
            ...currentProject,
            part_time_jobs: [
              job,
              ...currentProject.part_time_jobs.filter(
                (currentJob) => currentJob.id !== job.id
              ),
            ],
          };
        }

        return {
          ...currentProject,
          daily_jobs: [
            job,
            ...currentProject.daily_jobs.filter(
              (currentJob) => currentJob.id !== job.id
            ),
          ],
        };
      })
    );
  };

  const handleJobDeleted = async (job: DailyJob | PartTimeJob) => {
    const table = "job_day" in job ? "part_time_jobs" : "daily_jobs";
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("id", job.id)
      .eq("project_id", project.id);

    if (error) throw error;

    setProjects((currentProjects) =>
      currentProjects.map((currentProject) => {
        if (currentProject.id !== project.id) return currentProject;

        return "job_day" in job
          ? {
              ...currentProject,
              part_time_jobs: currentProject.part_time_jobs.filter(
                (currentJob) => currentJob.id !== job.id
              ),
            }
          : {
              ...currentProject,
              daily_jobs: currentProject.daily_jobs.filter(
                (currentJob) => currentJob.id !== job.id
              ),
            };
      })
    );
  };

  const assignmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    students.forEach((student) => {
      student.part_time_jobs.forEach((assignment) => {
        const jobId = assignment.part_time_job_id;

        if (!jobId) return;

        counts[jobId] = (counts[jobId] ?? 0) + 1;
      });

      student.semester_jobs.forEach((assignment) => {
        if (assignment.job_type !== "daily") return;

        const jobId = assignment.psemester_job_id;
        if (!jobId) return;

        counts[jobId] = (counts[jobId] ?? 0) + 1;
      });
    });

    return counts;
  }, [students]);

  const assignmentCount = useMemo(
    () =>
      students.reduce(
        (total, student) =>
          total +
          student.part_time_jobs.length +
          student.semester_jobs.length,
        0
      ),
    [students]
  );
  const contentDetails = {
    daily: {
      title: "Daily jobs",
      description: "Daily duties added to this project.",
      count: allDailyJobs.length,
    },
    "part-time": {
      title: "Part-time jobs",
      description: "Part-time opportunities added to this project.",
      count: allPartTimeJobs.length,
    },
    students: {
      title: "Student jobs",
      description: "Job assignments currently recorded for each student.",
      count: assignmentCount,
    },
  }[activeFilter];

  return (
    <>
      <Header />

      <main className="min-h-[calc(100vh-72px)] w-full px-3 py-6 text-white sm:px-5 sm:py-8 lg:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <Link
            href={`/home/${project.id}`}
            className="group inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
          >
            <ArrowLeft
              size={15}
              className="transition group-hover:-translate-x-0.5"
            />
            Back to dashboard
          </Link>

          <JobsHeroSection project={project} />

          <JobNavigations
            activeFilter={activeFilter}
            onFilterChange={handleFilterChange}
            onSchedule={openScheduleModal}
            onCreate={openCreateModal}
          />

          <JobOverviewCards
            dailyCount={allDailyJobs.length}
            partTimeCount={allPartTimeJobs.length}
            studentCount={students.length}
            assignmentCount={assignmentCount}
          />

          <section className="mt-6 rounded-[24px] border border-white/[0.07] bg-[#0B1424] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.12)] sm:p-5">
            {activeTab === "schedule" ? (
              <JobSchedulePanel
                dailyJobs={allDailyJobs}
                partTimeJobs={allPartTimeJobs}
              />
            ) : (
              <>
                <header className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    {contentDetails.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {contentDetails.description}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500">
                    {contentDetails.count}{" "}
                    {activeFilter === "daily"
                      ? "daily jobs"
                      : activeFilter === "part-time"
                        ? "part-time jobs"
                        : "assignments"}
                  </p>
                </header>

                {activeFilter === "daily" && (
                  <JobList
                    jobs={dailyJobs}
                    jobType="daily"
                    assignmentCounts={assignmentCounts}
                    onDelete={handleJobDeleted}
                  />
                )}

                {activeFilter === "part-time" && (
                  <JobList
                    jobs={partTimeJobs}
                    jobType="part-time"
                    assignmentCounts={assignmentCounts}
                    onDelete={handleJobDeleted}
                  />
                )}

                {activeFilter === "students" && (
                  <StudentJobAssignmentsPanel
                    students={students}
                    dailyJobs={allDailyJobs}
                    partTimeJobs={allPartTimeJobs}
                  />
                )}
              </>
            )}
          </section>

          <footer className="mt-10 border-t border-white/[0.05] py-5">
            <p className="text-center text-[10px] text-slate-600">
              HouseHub · Jobs management
            </p>
          </footer>
        </div>
      </main>

      {createType && (
        <JobCreateModal
          key={createType}
          jobType={createType}
          projectId={project.id}
          scheduledDays={scheduledDays}
          scheduledNextRunAt={
            createType === "daily"
              ? project.daily_next_ran_at
              : project.part_time_next_run_at
          }
          onClose={() => setCreateType(null)}
          onCreated={handleJobCreated}
        />
      )}

      {isScheduleOpen && (
        <JobSchedulingModal
          project={project}
          onClose={() => setIsScheduleOpen(false)}
        />
      )}
    </>
  );
}
