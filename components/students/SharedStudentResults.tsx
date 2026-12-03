"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Loading from "@/components/Loading";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  DoorOpen,
  GraduationCap,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Package,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

import { getErrorMessage } from "@/lib/errorMessage";
import { getStudentBalance } from "@/lib/studentBalance";
import { supabase } from "@/lib/supabase-client";
import type {
  Amount,
  DailyJob,
  Exeat,
  PartTimeJob,
  Product,
  StudentMessage,
  StudentPartTimeJob,
  StudentSemesterJob,
  Transaction,
} from "@/types";

type SharedProject = {
  id: string;
  title: string;
  school_name: string;
  logo_image: string | null;
  academic_year: string;
  daily_jobs: DailyJob[];
  part_time_jobs: PartTimeJob[];
};

type SharedStudent = {
  id: string;
  project_id: string;
  full_name: string;
  index_number: string | null;
  profile_image: string | null;
  location: string | null;
  created_at: string;
  amounts: Amount[];
  transactions: Transaction[];
  products: Product[];
  messages: StudentMessage[];
  semester_jobs: StudentSemesterJob[];
  part_time_jobs: StudentPartTimeJob[];
};

type SharedJob = {
  id: string;
  name: string;
  description: string | null;
  type: "Daily" | "Part-time";
  level: string;
  semester: string;
  createdAt: string;
  assignedAt: string;
  days: string[];
  startTime: string | null;
  endTime: string | null;
};

type ResultsTab =
  | "overview"
  | "transactions"
  | "daily-jobs"
  | "part-time-jobs"
  | "exeats"
  | "products"
  | "messages";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tabItems: { id: ResultsTab; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "transactions", label: "Transactions", icon: CreditCard },
  { id: "daily-jobs", label: "Daily jobs", icon: CalendarDays },
  { id: "part-time-jobs", label: "Part-time jobs", icon: BriefcaseBusiness },
  { id: "exeats", label: "Exeats", icon: DoorOpen },
  { id: "products", label: "Products", icon: Package },
  { id: "messages", label: "Messages", icon: MessageCircle },
];

function formatCurrency(value: number | null | undefined) {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatTime(value: string | null | undefined) {
  if (!value) return "Time not set";
  const date = new Date(`2000-01-01T${value}`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "S"
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-10 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}

function Metric({
  label,
  value,
  icon,
  accent = "blue",
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent?: "blue" | "emerald" | "cyan";
}) {
  const accents = {
    blue: "border-blue-400/10 bg-blue-500/[0.06] text-blue-300",
    emerald: "border-emerald-400/10 bg-emerald-500/[0.06] text-emerald-300",
    cyan: "border-cyan-400/10 bg-cyan-500/[0.06] text-cyan-300",
  };

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#0B1424] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <span
          className={`flex size-9 items-center justify-center rounded-xl border ${accents[accent]}`}
        >
          {icon}
        </span>
      </div>
      <p className="mt-4 break-words text-xl font-bold tracking-tight text-white sm:text-2xl">
        {value}
      </p>
    </div>
  );
}

function ReadOnlySection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-[#0B1424] p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-xl border border-blue-400/10 bg-blue-500/[0.07] text-blue-300">
          {icon}
        </span>
        <h2 className="text-sm font-semibold text-white">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function TransactionList({ transactions }: { transactions: Transaction[] }) {
  const sortedTransactions = [...transactions].sort(
    (first, second) =>
      new Date(second.created_at).getTime() -
      new Date(first.created_at).getTime()
  );

  if (!sortedTransactions.length) {
    return <EmptyState>No transactions have been recorded.</EmptyState>;
  }

  return (
    <div className="divide-y divide-white/[0.06]">
      {sortedTransactions.map((transaction) => {
        const isDeposit = transaction.state === "deposit";
        const isWithdrawal = transaction.state === "withdraw";
        const Icon = isDeposit
          ? ArrowDownLeft
          : isWithdrawal
            ? ArrowUpRight
            : CreditCard;
        const stateLabel =
          transaction.state === "withdraw"
            ? "Withdrawal"
            : transaction.state.charAt(0).toUpperCase() +
              transaction.state.slice(1);

        return (
          <div
            key={transaction.id}
            className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] text-slate-300">
              <Icon size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-200">
                {stateLabel}
              </p>
              <p className="mt-1 truncate text-xs text-slate-500">
                {transaction.description || "No description"}
              </p>
              <p className="mt-1 text-[10px] text-slate-600">
                {formatDateTime(transaction.created_at)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p
                className={`text-sm font-semibold ${
                  isDeposit
                    ? "text-emerald-300"
                    : isWithdrawal
                      ? "text-blue-300"
                      : "text-slate-200"
                }`}
              >
                {formatCurrency(transaction.amount)}
              </p>
              <p className="mt-1 text-[10px] capitalize text-slate-500">
                {transaction.status || "Status unavailable"}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function JobList({
  jobs,
  currentJob,
}: {
  jobs: SharedJob[];
  currentJob?: SharedJob;
}) {
  if (!jobs.length) return <EmptyState>No job assignments found.</EmptyState>;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {jobs.map((job) => {
        const isCurrent = currentJob?.id === job.id;
        const accent =
          job.type === "Daily"
            ? "border-blue-400/20 bg-blue-500/[0.05] text-blue-200"
            : "border-cyan-400/20 bg-cyan-500/[0.05] text-cyan-200";

        return (
          <article
            key={job.id}
            className={`rounded-2xl border p-4 ${
              isCurrent
                ? accent
                : "border-white/[0.06] bg-white/[0.02]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">{job.name}</h3>
                <p className="mt-1 text-xs text-slate-400">{job.type} job</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <BriefcaseBusiness size={17} className="text-blue-300" />
                {isCurrent && (
                  <span
                    className={`rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-wide ${accent}`}
                  >
                    Current {job.type.toLowerCase()} job
                  </span>
                )}
              </div>
            </div>
            {job.description && (
              <p className="mt-3 text-xs leading-5 text-slate-400">
                {job.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-slate-400">
              <span className="rounded-lg border border-white/[0.06] px-2 py-1">
                {job.level}
              </span>
              <span className="rounded-lg border border-white/[0.06] px-2 py-1">
                {job.semester}
              </span>
              {job.days.map((day) => (
                <span
                  key={`${job.id}-${day}`}
                  className="rounded-lg border border-white/[0.06] px-2 py-1"
                >
                  {day}
                </span>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-500">
              <Clock3 size={12} />
              {formatTime(job.startTime)} – {formatTime(job.endTime)}
            </p>
            <p className="mt-1 text-[10px] text-slate-600">
              Assigned {formatDate(job.assignedAt)}
            </p>
            <p className="mt-1 text-[10px] text-slate-600">
              Created {formatDate(job.createdAt)}
            </p>
          </article>
        );
      })}
    </div>
  );
}

function ProductList({ products }: { products: Product[] }) {
  if (!products.length) return <EmptyState>No products have been recorded.</EmptyState>;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <article
          key={product.id}
          className="overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]"
        >
          {product.product_image ? (
            <img
              src={product.product_image}
              alt=""
              className="h-56 w-full bg-[#080D18] object-cover"
            />
          ) : (
            <div className="flex h-28 items-center justify-center bg-[#080D18] text-blue-300">
              <Package size={24} />
            </div>
          )}
          <div className="p-4">
            <h3 className="truncate text-sm font-semibold text-white">
              {product.name}
            </h3>
            <div className="mt-2 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">Quantity: {product.quantity}</span>
              <span className="font-semibold text-blue-200">
                {formatCurrency(product.price)}
              </span>
            </div>
            <p className="mt-2 text-[10px] text-slate-600">
              {formatDate(product.created_at)}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}

function ExeatList({ exeats }: { exeats: Exeat[] }) {
  if (!exeats.length) return <EmptyState>No exeats have been recorded.</EmptyState>;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {exeats.map((exeat) => (
        <article
          key={exeat.id}
          className="overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]"
        >
          {exeat.exeat_image && (
            <img
              src={exeat.exeat_image}
              alt=""
              className="h-56 w-full bg-[#080D18] object-cover"
            />
          )}
          <div className="p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">
                Exeat record
              </p>
              <span className="rounded-full border border-blue-400/10 bg-blue-500/[0.06] px-2.5 py-1 text-[10px] text-blue-200">
                {formatDate(exeat.date)}
              </span>
            </div>
            {exeat.message && (
              <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-400">
                {exeat.message}
              </p>
            )}
            <p className="mt-3 text-[10px] text-slate-600">
              Issued by {exeat.housemaster_name || "Housemaster"}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}

function MessageList({ messages }: { messages: StudentMessage[] }) {
  const sortedMessages = [...messages].sort(
    (first, second) =>
      new Date(second.created_at).getTime() -
      new Date(first.created_at).getTime()
  );

  if (!sortedMessages.length) {
    return <EmptyState>No messages have been recorded.</EmptyState>;
  }

  return (
    <div className="space-y-3">
      {sortedMessages.map((message) => (
        <article
          key={message.id}
          className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-blue-200">
              {message.sender_name || "HouseHub"}
            </p>
            <time className="shrink-0 text-[10px] text-slate-600">
              {formatDateTime(message.created_at)}
            </time>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
            {message.message}
          </p>
        </article>
      ))}
    </div>
  );
}

export default function SharedStudentResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const studentId = searchParams.get("studentId");
  const [project, setProject] = useState<SharedProject | null>(null);
  const [student, setStudent] = useState<SharedStudent | null>(null);
  const [exeats, setExeats] = useState<Exeat[]>([]);
  const [activeTab, setActiveTab] = useState<ResultsTab>("overview");
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(event.target as Node)
      ) {
        setIsMoreOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMoreOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadResults() {
      if (
        !projectId ||
        !studentId ||
        !uuidPattern.test(projectId) ||
        !uuidPattern.test(studentId)
      ) {
        setLoadError("This student results link is invalid or unavailable.");
        setIsLoading(false);
        return;
      }

      try {
        let access: {
          projectId?: string;
          studentId?: string;
        } | null = null;
        try {
          const rawAccess = sessionStorage.getItem(
            `househub:shared-student:${projectId}:${studentId}`
          );
          access = rawAccess ? JSON.parse(rawAccess) : null;
        } catch {
          access = null;
        }

        if (
          access?.projectId !== projectId ||
          access.studentId !== studentId
        ) {
          router.replace(`/home/Find?id=${encodeURIComponent(projectId)}`);
          return;
        }

        const [projectResult, studentResult, exeatResult] = await Promise.all([
          supabase
            .from("projects")
            .select(
              "id, title, school_name, logo_image, academic_year, daily_jobs(*), part_time_jobs(*)"
            )
            .eq("id", projectId)
            .maybeSingle(),
          supabase
            .from("student_details")
            .select(
              "id, project_id, full_name, index_number, profile_image, location, created_at, amounts(*), transactions(*), products(*), messages:student_messages(*), semester_jobs:student_semester_jobs(*), part_time_jobs:students_part_time_jobs(*)"
            )
            .eq("id", studentId)
            .eq("project_id", projectId)
            .maybeSingle(),
          supabase
            .from("exeat")
            .select(
              "id, project_id, student_id, exeat_image, date, housemaster_name, message, created_at"
            )
            .eq("project_id", projectId)
            .eq("student_id", studentId)
            .order("created_at", { ascending: false }),
        ]);

        if (projectResult.error) throw projectResult.error;
        if (studentResult.error) throw studentResult.error;
        if (exeatResult.error) throw exeatResult.error;
        if (!projectResult.data || !studentResult.data) {
          throw new Error("The matching student record is no longer available.");
        }
        if (
          projectResult.data.id !== projectId ||
          studentResult.data.project_id !== projectId
        ) {
          throw new Error("The student does not belong to this project.");
        }

        if (!active) return;
        setProject(projectResult.data as SharedProject);
        setStudent(studentResult.data as SharedStudent);
        setExeats((exeatResult.data ?? []) as Exeat[]);
        setLoadError(null);
      } catch (error) {
        if (!active) return;
        console.error("Unable to load shared student results.", error);
        setLoadError(
          getErrorMessage(error, "Unable to load this student's results.")
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadResults();

    return () => {
      active = false;
    };
  }, [projectId, router, studentId]);

  const assignedJobs = useMemo<SharedJob[]>(() => {
    if (!project || !student) return [];

    const dailyJobs = (student.semester_jobs ?? [])
      .filter((assignment) => assignment.job_type === "daily")
      .map((assignment) => {
        const job = project.daily_jobs.find(
          (item) => item.id === assignment.psemester_job_id
        );

        return {
          id: `daily-${assignment.id}`,
          name: job?.job_name ?? "Daily job",
          description: job?.description ?? null,
          type: "Daily" as const,
          level: assignment.level,
          semester: assignment.semester,
          createdAt: job?.created_at ?? assignment.created_at,
          assignedAt: assignment.created_at,
          days: [],
          startTime: job?.start_time ?? null,
          endTime: job?.end_time ?? null,
        };
      });

    const partTimeJobs = (student.part_time_jobs ?? [])
      .filter((assignment) => assignment.job_type === "part_time")
      .map((assignment) => {
        const job = project.part_time_jobs.find(
          (item) => item.id === assignment.part_time_job_id
        );

        return {
          id: `part-time-${assignment.id}`,
          name: job?.job_name ?? "Part-time job",
          description: job?.description ?? null,
          type: "Part-time" as const,
          level: assignment.level,
          semester: assignment.semester,
          createdAt: job?.created_at ?? assignment.created_at,
          assignedAt: assignment.created_at,
          days:
            job?.job_day
              .split("/")
              .map((day) => day.trim())
              .filter(Boolean) ?? [],
          startTime: job?.start_time ?? null,
          endTime: job?.end_time ?? null,
        };
      });

    return [...dailyJobs, ...partTimeJobs].sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime()
    );
  }, [project, student]);

  const dailyJobs = assignedJobs.filter((job) => job.type === "Daily");
  const partTimeJobs = assignedJobs.filter((job) => job.type === "Part-time");
  const currentDailyJob = dailyJobs[0];
  const currentPartTimeJob = partTimeJobs[0];

  if (isLoading) {
    return <Loading />;
  }

  if (loadError || !project || !student) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#0b1220] px-4 py-10 text-white">
        <section className="w-full max-w-md rounded-[28px] border border-white/[0.08] bg-[#0B1424] p-6 text-center">
          <Activity className="mx-auto text-blue-300" size={24} />
          <h1 className="mt-4 text-lg font-semibold">Results unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {loadError || "We could not load this student record."}
          </p>
          {projectId && uuidPattern.test(projectId) && (
            <Link
              href={`/home/Find?id=${encodeURIComponent(projectId)}`}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              <ArrowLeft size={15} />
              Return to student search
            </Link>
          )}
        </section>
      </main>
    );
  }

  const balance = getStudentBalance(student.amounts);
  const totalRecords =
    student.transactions.length +
    assignedJobs.length +
    exeats.length +
    student.products.length +
    student.messages.length;

  return (
    <main className="min-h-dvh bg-[#0b1220] px-4 py-6 text-white sm:px-6 sm:py-9">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/home/Find?id=${encodeURIComponent(project.id)}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/25 hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={15} />
            Find another student
          </Link>
          <div className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
            <GraduationCap size={15} className="shrink-0 text-blue-300" />
            <span className="truncate">{project.school_name}</span>
          </div>
        </div>

        <section className="relative overflow-hidden rounded-[28px] border border-blue-400/[0.12] bg-gradient-to-br from-[#11203A] via-[#0B1424] to-[#080D18] px-5 py-7 shadow-[0_24px_80px_rgba(0,0,0,0.2)] sm:px-7 sm:py-9">
          <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-blue-500/[0.08] blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-[24px] border border-blue-300/15 bg-blue-500/[0.08] text-xl font-bold text-blue-200">
              {student.profile_image ? (
                <button
                  type="button"
                  onClick={() => setImagePreview(student.profile_image)}
                  aria-label={`View ${student.full_name}'s profile photo larger`}
                  className="size-full"
                >
                  <img
                    src={student.profile_image}
                    alt={`${student.full_name} profile`}
                    className="size-full object-cover"
                  />
                </button>
              ) : (
                getInitials(student.full_name)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-blue-300/15 bg-blue-500/[0.08] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-blue-200">
                  Shared student results
                </span>
                {student.index_number && (
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
                    {student.index_number}
                  </span>
                )}
              </div>
              <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
                {student.full_name}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap size={13} className="text-blue-300" />
                  {project.title}
                </span>
                {student.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={13} className="text-blue-300" />
                    {student.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={13} className="text-blue-300" />
                  Joined {formatDate(student.created_at)}
                </span>
              </div>
            </div>
            {project.logo_image && (
              <img
                src={project.logo_image}
                alt=""
                className="hidden size-14 shrink-0 rounded-2xl border border-white/10 bg-[#080D18] object-cover sm:block"
              />
            )}
          </div>
        </section>

        <div
          role="tablist"
          aria-label="Student results sections"
          className="relative mx-auto w-full max-w-xl"
        >
          <div className="grid grid-cols-3 gap-1 md:grid-cols-4">
            {tabItems.map((tab, index) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setIsMoreOpen(false);
                  }}
                  className={`group flex min-w-0 flex-col items-center gap-1 rounded-xl py-2 text-center transition sm:gap-1.5 sm:py-2.5 ${
                    index === 2
                      ? "hidden md:flex"
                      : index > 2
                        ? "hidden"
                        : "flex"
                  } ${
                    activeTab === tab.id
                      ? "text-blue-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <span
                    className={`flex size-9 items-center justify-center rounded-lg border transition sm:size-10 sm:rounded-xl ${
                      activeTab === tab.id
                        ? "border-blue-300/25 bg-blue-500/15 text-blue-200"
                        : "border-white/[0.06] bg-white/[0.025] text-slate-400 group-hover:bg-white/[0.06]"
                    }`}
                  >
                    <Icon className="size-4 sm:size-[18px]" />
                  </span>
                  <span className="text-[9px] font-medium sm:text-[10px]">
                    {tab.label}
                  </span>
                </button>
              );
            })}
            <div
              ref={moreMenuRef}
              className="relative col-start-3 md:col-start-4"
            >
              <button
                type="button"
                aria-expanded={isMoreOpen}
                aria-haspopup="menu"
                onClick={() => setIsMoreOpen((open) => !open)}
                className={`group flex w-full flex-col items-center gap-1 rounded-xl py-2 text-center sm:gap-1.5 sm:py-2.5 ${
                  isMoreOpen || tabItems.slice(2).some((tab) => activeTab === tab.id)
                    ? "text-blue-200"
                    : "text-slate-400"
                }`}
              >
                <span className="flex size-9 items-center justify-center rounded-lg border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300 sm:size-10 sm:rounded-xl">
                  <MoreHorizontal className="size-4 sm:size-[19px]" />
                </span>
                <span className="inline-flex items-center gap-0.5 text-[8px] font-medium sm:text-[9px]">
                  More
                  <ChevronDown
                    size={11}
                    className={`transition-transform ${isMoreOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              <div
                role="menu"
                className={`absolute right-0 top-full z-50 mt-2 w-52 rounded-2xl border border-slate-700/80 bg-[#0b1220] p-2 shadow-2xl shadow-black/40 transition ${
                  isMoreOpen
                    ? "visible translate-y-0 opacity-100"
                    : "invisible -translate-y-1 opacity-0"
                }`}
              >
                {tabItems.slice(2).map((tab, index) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setIsMoreOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                        index === 0 ? "md:hidden" : ""
                      } ${
                        activeTab === tab.id
                          ? "bg-blue-500/10 text-blue-200"
                          : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <Icon className="size-4 text-blue-300" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {activeTab === "overview" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Current balance"
                value={formatCurrency(balance)}
                icon={<Wallet size={17} />}
                accent="blue"
              />
              <Metric
                label="Transactions"
                value={String(student.transactions.length)}
                icon={<CreditCard size={17} />}
                accent="cyan"
              />
              <Metric
                label="Job assignments"
                value={String(assignedJobs.length)}
                icon={<BriefcaseBusiness size={17} />}
                accent="blue"
              />
              <Metric
                label="Student records"
                value={String(totalRecords)}
                icon={<CheckCircle2 size={17} />}
                accent="emerald"
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <ReadOnlySection
                title="Recent transactions"
                icon={<CreditCard size={15} />}
              >
                <TransactionList
                  transactions={student.transactions.slice(0, 4)}
                />
                {student.transactions.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("transactions")}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-300 transition hover:text-blue-200"
                  >
                    View all transactions <ArrowRight size={13} />
                  </button>
                )}
              </ReadOnlySection>
              <ReadOnlySection
                title="Recent messages"
                icon={<MessageCircle size={15} />}
              >
                <MessageList messages={student.messages.slice(-4)} />
                {student.messages.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("messages")}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-300 transition hover:text-blue-200"
                  >
                    View all messages <ArrowRight size={13} />
                  </button>
                )}
              </ReadOnlySection>
            </div>
          </>
        )}

        {activeTab === "transactions" && (
          <ReadOnlySection
            title="Transaction history"
            icon={<CreditCard size={15} />}
          >
            <TransactionList transactions={student.transactions} />
          </ReadOnlySection>
        )}

        {activeTab === "daily-jobs" && (
          <ReadOnlySection
            title="Daily jobs"
            icon={<CalendarDays size={15} />}
          >
            <JobList jobs={dailyJobs} currentJob={currentDailyJob} />
          </ReadOnlySection>
        )}

        {activeTab === "part-time-jobs" && (
          <ReadOnlySection
            title="Part-time jobs"
            icon={<BriefcaseBusiness size={15} />}
          >
            <JobList jobs={partTimeJobs} currentJob={currentPartTimeJob} />
          </ReadOnlySection>
        )}

        {activeTab === "exeats" && (
          <ReadOnlySection
            title="Exeat records"
            icon={<CalendarDays size={15} />}
          >
            <ExeatList exeats={exeats} />
          </ReadOnlySection>
        )}

        {activeTab === "products" && (
          <ReadOnlySection
            title="Student products"
            icon={<Package size={15} />}
          >
            <ProductList products={student.products} />
          </ReadOnlySection>
        )}

        {activeTab === "messages" && (
          <ReadOnlySection
            title="Messages"
            icon={<MessageCircle size={15} />}
          >
            <MessageList messages={student.messages} />
          </ReadOnlySection>
        )}

        <footer className="pb-3 pt-1 text-center text-[10px] text-slate-600">
          HouseHub · Read-only student results
        </footer>
      </div>
      {imagePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Student profile photo preview"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setImagePreview(null)}
        >
          <button
            type="button"
            aria-label="Close enlarged photo"
            onClick={() => setImagePreview(null)}
            className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full border border-white/15 bg-[#0B1424] text-white"
          >
            <X size={19} />
          </button>
          <img
            src={imagePreview}
            alt="Enlarged student profile"
            className="max-h-[85dvh] max-w-[90vw] rounded-2xl object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </main>
  );
}
