import {
  fetchProjectSchedulingFieldsForUser,
  getErrorMessage,
} from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import type {
  StudentPartTimeJob,
  StudentSemesterJob,
} from "@/types";

export type ScheduledJobType = "daily" | "part_time";

export type ScheduleProjectJobsResult = {
  assigned_count: number;
  cooldown_active: boolean;
  next_eligible_at: string | null;
  no_jobs?: boolean;
  no_students?: boolean;
  warning?: string;
};

type ScheduleJobRow = {
  id: string;
  level: string;
  semester: string;
};

type ProjectStudentRow = {
  id: string;
};

type ExistingAssignmentRow = {
  student_id: string;
  job_id: string | null;
  created_at: string;
};

const inFlightSchedules = new Map<
  string,
  Promise<ScheduleProjectJobsResult>
>();

function hashValue(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash;
}

function getUncycledJobIds(
  studentId: string,
  assignments: ExistingAssignmentRow[],
  jobIds: Set<string>
) {
  const studentAssignments = assignments
    .filter(
      (assignment) =>
        assignment.student_id === studentId &&
        assignment.job_id !== null &&
        jobIds.has(assignment.job_id)
    )
    .sort(
      (first, second) =>
        new Date(second.created_at).getTime() -
        new Date(first.created_at).getTime()
    );
  const assignmentsBySchedule = new Map<string, Set<string>>();

  for (const assignment of studentAssignments) {
    if (!assignment.job_id) continue;

    const scheduleJobIds =
      assignmentsBySchedule.get(assignment.created_at) ??
      new Set<string>();
    scheduleJobIds.add(assignment.job_id);
    assignmentsBySchedule.set(
      assignment.created_at,
      scheduleJobIds
    );
  }

  const recentJobIds = new Set<string>();
  const seenJobIds = new Set<string>();

  for (const scheduleJobIds of assignmentsBySchedule.values()) {
    scheduleJobIds.forEach((jobId) => seenJobIds.add(jobId));

    if (seenJobIds.size === jobIds.size) {
      return recentJobIds;
    }

    scheduleJobIds.forEach((jobId) => recentJobIds.add(jobId));
  }

  return recentJobIds;
}

function getScheduleDateTime(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!dateOnly) return new Date(value).getTime();

  const [, year, month, day] = dateOnly;
  const date = new Date(Number(year), Number(month) - 1, Number(day));

  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return Number.NaN;
  }

  return date.getTime();
}

export function isScheduleDateDue(
  value: string,
  today = new Date()
) {
  const scheduledTime = getScheduleDateTime(value);
  if (!Number.isFinite(scheduledTime)) return false;

  const scheduledDate = new Date(scheduledTime);
  const scheduledDateKey =
    scheduledDate.getFullYear() * 10_000 +
    (scheduledDate.getMonth() + 1) * 100 +
    scheduledDate.getDate();
  const todayDateKey =
    today.getFullYear() * 10_000 +
    (today.getMonth() + 1) * 100 +
    today.getDate();

  return scheduledDateKey <= todayDateKey;
}

async function runScheduleProjectJobs(
  projectId: string,
  jobType: ScheduledJobType,
  enforceCooldown: boolean
): Promise<ScheduleProjectJobsResult> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please sign in to schedule project jobs.");

  const project = await fetchProjectSchedulingFieldsForUser(
    user.id,
    projectId
  );

  if (!project) throw new Error("The project could not be found.");

  const storedNextEligibleAt =
    jobType === "daily"
      ? project.daily_next_ran_at
      : project.part_time_next_run_at;
  const nextEligibleTime = storedNextEligibleAt
    ? getScheduleDateTime(storedNextEligibleAt)
    : null;

  if (
    nextEligibleTime !== null &&
    !Number.isFinite(nextEligibleTime)
  ) {
    throw new Error(
      `The ${jobType === "daily" ? "daily" : "part-time"} scheduling date is invalid.`
    );
  }

  const nextScheduleDateIsDue =
    storedNextEligibleAt !== null &&
    storedNextEligibleAt !== undefined &&
    isScheduleDateDue(storedNextEligibleAt);

  if (
    enforceCooldown &&
    nextEligibleTime !== null &&
    !nextScheduleDateIsDue
  ) {
    return {
      assigned_count: 0,
      cooldown_active: true,
      next_eligible_at: storedNextEligibleAt,
    };
  }

  const jobsTable =
    jobType === "daily" ? "daily_jobs" : "part_time_jobs";
  const { data: jobData, error: jobsError } = await supabase
    .from(jobsTable)
    .select("id, level, semester")
    .eq("project_id", projectId)
    .order("id", { ascending: true });

  if (jobsError) throw jobsError;

  const jobs = (jobData ?? []) as ScheduleJobRow[];

  const { data: studentData, error: studentsError } = await supabase
    .from("student_details")
    .select("id")
    .eq("project_id", projectId)
    .order("id", { ascending: true });

  if (studentsError) throw studentsError;

  const students = (studentData ?? []) as ProjectStudentRow[];

  if (jobs.length === 0 || students.length === 0) {
    return {
      assigned_count: 0,
      cooldown_active: false,
      next_eligible_at: storedNextEligibleAt,
      no_jobs: jobs.length === 0,
      no_students: students.length === 0,
    };
  }

  const studentIds = students.map((student) => student.id);
  let existingAssignments: ExistingAssignmentRow[];

  if (jobType === "daily") {
    const { data, error } = await supabase
      .from("student_semester_jobs")
      .select("student_id, psemester_job_id, created_at")
      .eq("job_type", "daily")
      .in("student_id", studentIds);

    if (error) throw error;

    existingAssignments = (data ?? []).map((assignment) => ({
      student_id: assignment.student_id,
      job_id: assignment.psemester_job_id,
      created_at: assignment.created_at,
    }));
  } else {
    const { data, error } = await supabase
      .from("students_part_time_jobs")
      .select("student_id, part_time_job_id, created_at")
      .eq("job_type", "part_time")
      .in("student_id", studentIds);

    if (error) throw error;

    existingAssignments = (data ?? []).map((assignment) => ({
      student_id: assignment.student_id,
      job_id: assignment.part_time_job_id,
      created_at: assignment.created_at,
    }));
  }

  const assignedStudentIds = new Set(
    existingAssignments.map((assignment) => assignment.student_id)
  );
  const isNewScheduleCycle =
    enforceCooldown && nextScheduleDateIsDue;
  const studentsToAssign = isNewScheduleCycle
    ? students
    : students.filter(
        (student) => !assignedStudentIds.has(student.id)
      );
  const jobIds = new Set(jobs.map((job) => job.id));
  const assignmentCounts = new Map(
    jobs.map((job) => [job.id, 0])
  );

  if (!enforceCooldown) {
    existingAssignments.forEach((assignment) => {
      if (assignment.job_id && jobIds.has(assignment.job_id)) {
        assignmentCounts.set(
          assignment.job_id,
          (assignmentCounts.get(assignment.job_id) ?? 0) + 1
        );
      }
    });
  }

  const uncycledJobIdsByStudent = new Map(
    studentsToAssign.map((student) => [
      student.id,
      getUncycledJobIds(
        student.id,
        existingAssignments,
        jobIds
      ),
    ])
  );

  const pendingDailyAssignments: Omit<
    StudentSemesterJob,
    "id" | "created_at"
  >[] = [];
  const pendingPartTimeAssignments: Omit<
    StudentPartTimeJob,
    "id" | "created_at"
  >[] = [];

  const assignmentSlots =
    studentsToAssign.length > 0
      ? enforceCooldown
        ? Math.max(studentsToAssign.length, jobs.length)
        : studentsToAssign.length
      : 0;

  const assignmentsToCreate: Array<{
    student: ProjectStudentRow;
    job: ScheduleJobRow;
  }> = [];
  const studentAssignmentCounts = new Map(
    studentsToAssign.map((student) => [student.id, 0])
  );

  if (
    enforceCooldown &&
    studentsToAssign.length > 0 &&
    jobs.length > studentsToAssign.length
  ) {
    for (let index = 0; index < jobs.length; index += 1) {
      const job = jobs[index];
      const minimumAssignmentCount = Math.min(
        ...studentAssignmentCounts.values()
      );
      const leastAssignedStudents = studentsToAssign.filter(
        (student) =>
          studentAssignmentCounts.get(student.id) ===
          minimumAssignmentCount
      );
      const eligibleStudents = leastAssignedStudents.filter(
        (student) =>
          !uncycledJobIdsByStudent
            .get(student.id)
            ?.has(job.id)
      );
      const candidates =
        eligibleStudents.length > 0
          ? eligibleStudents
          : leastAssignedStudents;
      const selectedStudent = candidates[index % candidates.length];

      assignmentsToCreate.push({ student: selectedStudent, job });
      studentAssignmentCounts.set(
        selectedStudent.id,
        (studentAssignmentCounts.get(selectedStudent.id) ?? 0) + 1
      );
      uncycledJobIdsByStudent
        .get(selectedStudent.id)
        ?.add(job.id);
    }

    assignmentsToCreate.forEach(({ job }) => {
      assignmentCounts.set(
        job.id,
        (assignmentCounts.get(job.id) ?? 0) + 1
      );
    });
  } else {
    for (let index = 0; index < assignmentSlots; index += 1) {
      const student = studentsToAssign[index];
      const usedJobIds =
        uncycledJobIdsByStudent.get(student.id);
      let eligibleJobs = jobs.filter(
        (job) => !usedJobIds?.has(job.id)
      );

      if (eligibleJobs.length === 0) {
        usedJobIds?.clear();
        eligibleJobs = jobs;
      }

      const offset = hashValue(student.id) % jobs.length;
      let selectedJob = eligibleJobs[0];

      for (let jobIndex = 1; jobIndex < jobs.length; jobIndex += 1) {
        const candidate = jobs[(offset + jobIndex) % jobs.length];
        if (!eligibleJobs.includes(candidate)) continue;

        if (
          (assignmentCounts.get(candidate.id) ?? 0) <
          (assignmentCounts.get(selectedJob.id) ?? 0)
        ) {
          selectedJob = candidate;
        }
      }

      assignmentsToCreate.push({ student, job: selectedJob });
      usedJobIds?.add(selectedJob.id);
      assignmentCounts.set(
        selectedJob.id,
        (assignmentCounts.get(selectedJob.id) ?? 0) + 1
      );
    }
  }

  assignmentsToCreate.forEach(({ student, job }) => {
    if (jobType === "daily") {
      pendingDailyAssignments.push({
        student_id: student.id,
        psemester_job_id: job.id,
        level: job.level,
        semester: job.semester,
        academic_year: project.academic_year,
        job_type: "daily",
      });
    } else {
      pendingPartTimeAssignments.push({
        student_id: student.id,
        part_time_job_id: job.id,
        level: job.level,
        semester: job.semester,
        academic_year: project.academic_year,
        job_type: "part_time",
      });
    }
  });

  const assignedCount =
    pendingDailyAssignments.length +
    pendingPartTimeAssignments.length;

  if (assignedCount === 0) {
    return {
      assigned_count: 0,
      cooldown_active: false,
      next_eligible_at: storedNextEligibleAt,
    };
  }

  let updatedNextEligibleAt = storedNextEligibleAt;
  let cooldownUpdate:
    | { daily_next_ran_at: string }
    | { part_time_next_run_at: string }
    | null = null;

  if (enforceCooldown) {
    const cooldownDays = jobType === "daily" ? 31 : 3;
    updatedNextEligibleAt = new Date(
      Date.now() + cooldownDays * 24 * 60 * 60 * 1000
    ).toISOString();

    cooldownUpdate =
      jobType === "daily"
        ? { daily_next_ran_at: updatedNextEligibleAt }
        : { part_time_next_run_at: updatedNextEligibleAt };

    const { data: updatedProject, error: updateError } = await supabase
      .from("projects")
      .update(cooldownUpdate)
      .eq("id", projectId)
      .select("id")
      .maybeSingle();

    if (updateError || !updatedProject) {
      throw new Error(
        `The next ${jobType === "daily" ? "daily" : "part-time"} schedule date could not be saved: ${
          updateError
            ? getErrorMessage(updateError, "the project update failed")
            : "the project update returned no row"
        }`
      );
    }
  }

  const { error: insertError } =
    jobType === "daily"
      ? await supabase
          .from("student_semester_jobs")
          .insert(pendingDailyAssignments)
      : await supabase
          .from("students_part_time_jobs")
          .insert(pendingPartTimeAssignments);

  if (insertError) {
    if (cooldownUpdate) {
      const rollbackUpdate =
        jobType === "daily"
          ? { daily_next_ran_at: project.daily_next_ran_at }
          : { part_time_next_run_at: storedNextEligibleAt };
      const { data: rolledBackProject, error: rollbackError } =
        await supabase
          .from("projects")
          .update(rollbackUpdate)
          .eq("id", projectId)
          .select("id")
          .maybeSingle();

      if (rollbackError || !rolledBackProject) {
        throw new Error(
          `Job assignments failed, and the next schedule date could not be restored: ${
            rollbackError
              ? getErrorMessage(rollbackError, "the project update failed")
              : "the project update returned no row"
          }`
        );
      }
    }

    throw insertError;
  }

  return {
    assigned_count: assignedCount,
    cooldown_active: false,
    next_eligible_at: updatedNextEligibleAt,
  };
}

export function scheduleProjectJobs(
  projectId: string,
  jobType: ScheduledJobType,
  enforceCooldown = true
) {
  const key = `${projectId}:${jobType}`;
  const existingRequest = inFlightSchedules.get(key);
  if (existingRequest) return existingRequest;

  const request = runScheduleProjectJobs(
    projectId,
    jobType,
    enforceCooldown
  );
  inFlightSchedules.set(key, request);

  return request.finally(() => {
    if (inFlightSchedules.get(key) === request) {
      inFlightSchedules.delete(key);
    }
  });
}

export async function syncProjectJobAssignments(projectId: string) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please sign in to schedule project jobs.");

  const project = await fetchProjectSchedulingFieldsForUser(
    user.id,
    projectId
  );

  if (!project) throw new Error("The project could not be found.");

  const failures: string[] = [];

  if (project.daily_next_ran_at || project.daily_time) {
    try {
      await scheduleProjectJobs(projectId, "daily", false);
    } catch (error) {
      failures.push(
        `daily jobs: ${getErrorMessage(
          error,
          "the scheduling request failed"
        )}`
      );
    }
  }

  if (project.part_time || project.part_time_next_run_at) {
    try {
      await scheduleProjectJobs(projectId, "part_time", false);
    } catch (error) {
      failures.push(
        `part-time jobs: ${getErrorMessage(
          error,
          "the scheduling request failed"
        )}`
      );
    }
  }

  if (failures.length > 0) {
    throw new Error(
      `Automatic job assignment was incomplete. ${failures.join(" ")}`
    );
  }
}
