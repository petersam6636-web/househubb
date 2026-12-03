"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  Loader2,
  Trash2,
  Wallet,
  X,
} from "lucide-react";

import Header from "@/components/Header";
import PasswordStrengthFeedback from "@/components/PasswordStrengthFeedback";
import PasswordVisibilityToggle from "@/components/PasswordVisibilityToggle";
import { fetchProjectForUser, getErrorMessage } from "@/lib/projectService";
import { deleteTransactionsWithProjectPassword } from "@/lib/projectPassword";
import useApp from "@/lib/useApp";
import type { ProjectWithRelations, Transaction } from "@/types";

type ProjectTransaction = Transaction & {
  studentId: string;
  studentName: string;
};

type DeleteConfirmation =
  | { kind: "single"; transaction: ProjectTransaction }
  | { kind: "all" };

function money(value: number) {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatTransactionDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function WholeMessagePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#0B1220]">
          <Header />
          <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-slate-400">
            Loading project transactions...
          </main>
        </div>
      }
    >
      <WholeMessageContent />
    </Suspense>
  );
}

function WholeMessageContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const { projects, setProjects, authenticatedId } = useApp();
  const cachedProject =
    projects.find((item) => item.id === projectId) ?? null;
  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletingTransactionId, setDeletingTransactionId] =
    useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] =
    useState<DeleteConfirmation | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeletePasswordVisible, setIsDeletePasswordVisible] =
    useState(false);
  const [deletePasswordError, setDeletePasswordError] = useState("");
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const project =
    cachedProject?.id === projectId
      ? cachedProject
      : loadedProject?.id === projectId
        ? loadedProject
        : null;

  useEffect(() => {
    if (!deleteConfirmation) setIsDeletePasswordVisible(false);
  }, [deleteConfirmation]);

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!projectId) {
        setLoadError("A project must be selected to view transactions.");
        setIsLoading(false);
        return;
      }

      if (cachedProject) {
        setLoadError(null);
        setIsLoading(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view this project's transactions.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await fetchProjectForUser(authenticatedId, projectId);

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
        console.error("Unable to load project transactions.", error);
        if (!cancelled) {
          setLoadError(
            getErrorMessage(error, "Unable to load project transactions.")
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadProject();
    return () => {
      cancelled = true;
    };
  }, [authenticatedId, cachedProject, projectId, setProjects]);

  const transactions = useMemo(
    () =>
      (project?.students ?? [])
        .flatMap((student) =>
          (student.transactions ?? [])
            .filter(
              (transaction) =>
                transaction.state === "deposit" ||
                transaction.state === "withdraw"
            )
            .map((transaction) => ({
              ...transaction,
              studentId: student.id,
              studentName: student.full_name,
            }))
        )
        .sort(
          (first, second) =>
            new Date(second.created_at).getTime() -
            new Date(first.created_at).getTime()
        ),
    [project?.students]
  );

  function updateTransactionsLocally(
    transactionIds: Set<string>
  ) {
    if (!project) return;

    setProjects((currentProjects) =>
      currentProjects.map((currentProject) =>
        currentProject.id !== project.id
          ? currentProject
          : {
              ...currentProject,
              students: currentProject.students.map((student) => ({
                ...student,
                transactions: student.transactions.filter(
                  (transaction) => !transactionIds.has(transaction.id)
                ),
              })),
            }
      )
    );
  }

  async function refreshProject() {
    if (!project || !authenticatedId) {
      throw new Error("Sign in again before deleting transactions.");
    }

    const refreshedProject = await fetchProjectForUser(
      authenticatedId,
      project.id
    );
    if (!refreshedProject) {
      throw new Error("The project could not be refreshed.");
    }

    setProjects((currentProjects) =>
      currentProjects.map((currentProject) =>
        currentProject.id === refreshedProject.id
          ? refreshedProject
          : currentProject
      )
    );
  }

  async function deleteTransactions() {
    if (!project || !deleteConfirmation || isDeleting) return;
    if (!deletePassword) {
      setDeletePasswordError("Enter the project password to continue.");
      return;
    }

    const transactionIds =
      deleteConfirmation.kind === "all"
        ? transactions.map((transaction) => transaction.id)
        : [deleteConfirmation.transaction.id];
    if (transactionIds.length === 0) return;

    setIsDeleting(true);
    setDeletingTransactionId(
      deleteConfirmation.kind === "single"
        ? deleteConfirmation.transaction.id
        : null
    );
    setNotice(null);

    try {
      const deletedIds = await deleteTransactionsWithProjectPassword({
        projectId: project.id,
        password: deletePassword,
        scope: "project",
        mode: deleteConfirmation.kind,
        ...(deleteConfirmation.kind === "single"
          ? {
              studentId: deleteConfirmation.transaction.studentId,
              transactionId: deleteConfirmation.transaction.id,
            }
          : {}),
      });

      if (!deletedIds.length) {
        throw new Error("No matching transaction records were deleted.");
      }

      try {
        await refreshProject();
      } catch (refreshError) {
        console.error("Unable to refresh deleted project transactions.", refreshError);
        updateTransactionsLocally(new Set(deletedIds));
      }

      setNotice({
        kind: "success",
        message:
          deleteConfirmation.kind === "all"
            ? `Deleted ${deletedIds.length} deposit and withdrawal records.`
            : "Transaction deleted.",
      });
      setDeleteConfirmation(null);
      setDeletePassword("");
      setDeletePasswordError("");
    } catch (error) {
      console.error("Unable to delete project transactions.", error);
      setDeletePasswordError(
        getErrorMessage(error, "Unable to delete transactions.")
      );
      setNotice({
        kind: "error",
        message: getErrorMessage(error, "Unable to delete transactions."),
      });
    } finally {
      setIsDeleting(false);
      setDeletingTransactionId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-[#0B1220] text-white">
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-slate-400">
          Loading project transactions...
        </main>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-dvh bg-[#0B1220] text-white">
        <Header />
        <main className="px-3 py-8 sm:px-5">
          <section className="mx-auto max-w-xl rounded-3xl border border-white/[0.08] bg-[#0B1424] p-7 text-center">
            <AlertCircle className="mx-auto mb-4 text-blue-400" size={34} />
            <h1 className="text-lg font-semibold">
              Transactions unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              {loadError ?? "This project could not be found."}
            </p>
            <Link
              href="/home/project"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              <ArrowLeft size={16} />
              Back to projects
            </Link>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0B1220] text-white">
      <Header />
      <main className="px-3 py-5 sm:px-5 sm:py-7">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          <header className="flex flex-wrap items-start gap-3 sm:gap-4">
            <Link
              href={`/home/${project.id}`}
              aria-label="Back to project dashboard"
              className="flex size-11  min-w-11 max-w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0B1424] text-slate-300 transition hover:border-blue-500/30 hover:text-white"
            >
              <ArrowLeft size={18} />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  Transactions
                </h1>
                <span className="rounded-full border border-blue-400/15 bg-blue-500/[0.08] px-2.5 py-1 text-[10px] font-medium text-blue-300">
                  {transactions.length} records
                </span>
              </div>
              <p className="mt-1 truncate text-sm text-slate-400">
                {project.title} · Deposits and withdrawals
              </p>
            </div>
            {transactions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmation({ kind: "all" });
                  setDeletePassword("");
                  setDeletePasswordError("");
                }}
                disabled={isDeleting}
                aria-label="Delete all deposits and withdrawals"
                className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-400/15 bg-red-500/[0.07] px-3 py-2 text-[11px] font-semibold text-red-300 transition hover:bg-red-500/[0.14] disabled:opacity-50"
              >
                {isDeleting && !deletingTransactionId ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Trash2 size={14} />
                )}
                <span>Delete all</span>
              </button>
            )}
          </header>

          {notice && (
            <div
              role={notice.kind === "error" ? "alert" : "status"}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                notice.kind === "error"
                  ? "border-red-400/20 bg-red-500/[0.07] text-red-300"
                  : "border-emerald-400/20 bg-emerald-500/[0.07] text-emerald-300"
              }`}
            >
              {notice.kind === "error" ? (
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              )}
              <p>{notice.message}</p>
            </div>
          )}

          {transactions.length === 0 ? (
            <section className="rounded-3xl border border-white/[0.08] bg-[#0B1424] px-5 py-14 text-center">
              <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border border-white/[0.07] bg-[#080E19] text-slate-500">
                <Wallet size={24} />
              </div>
              <h2 className="font-semibold text-white">
                No deposits or withdrawals
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">
                Deposit and withdrawal activity for this project will appear here.
              </p>
            </section>
          ) : (
            <section aria-label="Project deposits and withdrawals" className="space-y-3">
              {transactions.map((transaction) => {
                const isDeposit = transaction.state === "deposit";
                const amount =
                  transaction.amount === null
                    ? null
                    : Number(transaction.amount);
                const status = transaction.status ?? "unknown";
                const statusClass =
                  status === "completed"
                    ? "border-emerald-400/15 bg-emerald-500/[0.07] text-emerald-300"
                    : status === "pending"
                      ? "border-amber-400/15 bg-amber-500/[0.07] text-amber-300"
                      : "border-white/[0.08] bg-white/[0.04] text-slate-400";
                const Icon = isDeposit ? ArrowDownLeft : ArrowUpRight;

                return (
                  <article
                    key={transaction.id}
                    className="relative rounded-3xl border border-white/[0.08] bg-[#0B1424] p-4 pr-12 shadow-[0_12px_36px_rgba(0,0,0,0.12)] sm:p-5 sm:pr-14"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        {
                          setDeleteConfirmation({
                            kind: "single",
                            transaction,
                          });
                          setDeletePassword("");
                          setDeletePasswordError("");
                        }
                      }
                      disabled={isDeleting}
                      aria-label={`Delete ${isDeposit ? "deposit" : "withdrawal"} for ${transaction.studentName}`}
                      className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50 sm:right-4 sm:top-4"
                    >
                      {deletingTransactionId === transaction.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                    <div className="flex items-start gap-3 sm:gap-4">
                      <div
                        className={`flex size-11 shrink-0 items-center justify-center rounded-2xl border ${
                          isDeposit
                            ? "border-emerald-400/15 bg-emerald-500/[0.08] text-emerald-300"
                            : "border-indigo-400/15 bg-indigo-500/[0.08] text-indigo-300"
                        }`}
                      >
                        <Icon size={19} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h2 className="text-sm font-semibold text-white">
                              Money {isDeposit ? "deposited" : "withdrawn"}
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                              {transaction.studentName} ·{" "}
                              {formatTransactionDate(transaction.created_at)}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {amount !== null && (
                              <p
                                className={`text-sm font-bold ${
                                  isDeposit
                                    ? "text-emerald-300"
                                    : "text-indigo-300"
                                }`}
                              >
                                {isDeposit ? "+" : "-"}
                                {money(Math.abs(amount))}
                              </p>
                            )}
                            <span
                              className={`rounded-full border px-2.5 py-1 text-[10px] font-medium capitalize ${statusClass}`}
                            >
                              {status}
                            </span>
                          </div>
                        </div>
                        <div className="mt-3 max-w-[95%] rounded-2xl rounded-tl-md border border-white/[0.06] bg-[#080E19] px-3.5 py-2.5">
                          <p className="break-words text-sm leading-5 text-slate-300">
                            {transaction.description?.trim() ||
                              "No additional details were provided."}
                          </p>
                        </div>
                        {transaction.reference && (
                          <p className="mt-3 break-all text-[11px] text-slate-600">
                            Reference: {transaction.reference}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      </main>

      {deleteConfirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setDeleteConfirmation(null);
              setDeletePassword("");
              setDeletePasswordError("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-project-transactions-title"
            className="w-full max-w-md rounded-3xl border border-white/[0.09] bg-[#0B1729] p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-red-400/20 bg-red-500/10 text-red-300">
                  <Trash2 size={19} />
                </div>
                <div>
                  <h2
                    id="delete-project-transactions-title"
                    className="text-base font-semibold"
                  >
                    {deleteConfirmation.kind === "all"
                      ? "Delete all deposits and withdrawals?"
                      : "Delete this transaction?"}
                  </h2>
                  <p className="mt-1.5 text-sm leading-6 text-slate-400">
                    {deleteConfirmation.kind === "all"
                      ? `This will remove ${transactions.length} deposit and withdrawal records from ${project.title}. Other transaction types will remain unchanged.`
                      : `This will remove this transaction record for ${deleteConfirmation.transaction.studentName}.`}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-blue-200/70">
                    Enter the project password you set for this project. It is
                    different from your link authorization password.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close delete confirmation"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteConfirmation(null);
                  setDeletePassword("");
                  setDeletePasswordError("");
                }}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
              >
                <X size={17} />
              </button>
            </div>
            <label
              htmlFor="project-delete-password"
              className="mt-5 block text-xs font-medium text-slate-300"
            >
              Project password
            </label>
            <div className="relative mt-2">
              <LockKeyhole
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                id="project-delete-password"
                type={isDeletePasswordVisible ? "text" : "password"}
                autoComplete="current-password"
                value={deletePassword}
                onChange={(event) => {
                  setDeletePassword(event.target.value);
                  setDeletePasswordError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void deleteTransactions();
                }}
                disabled={isDeleting}
                placeholder="Enter this project's password"
                className="h-11 w-full rounded-xl border border-white/[0.08] bg-[#080E19] pl-10 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500/50 disabled:opacity-60"
              />
              <PasswordVisibilityToggle
                visible={isDeletePasswordVisible}
                onToggle={() =>
                  setIsDeletePasswordVisible((visible) => !visible)
                }
                disabled={isDeleting}
                label="project password"
              />
            </div>
            <PasswordStrengthFeedback
              password={deletePassword}
              existingPassword
            />
            {deletePasswordError && (
              <p role="alert" className="mt-2 text-xs text-rose-300">
                {deletePasswordError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteConfirmation(null);
                  setDeletePassword("");
                  setDeletePasswordError("");
                }}
                className="h-10 rounded-xl border border-blue-400/20 bg-blue-500/[0.08] px-4 text-sm font-medium text-blue-200 transition hover:bg-blue-500/[0.14] disabled:opacity-50"
              >
                No, keep it
              </button>
              <button
                type="button"
                disabled={isDeleting || !deletePassword}
                onClick={() => void deleteTransactions()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting && <Loader2 size={15} className="animate-spin" />}
                  {isDeleting ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
