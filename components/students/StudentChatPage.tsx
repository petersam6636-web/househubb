"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  RefreshCw,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";

import Header from "@/components/Header";
import useApp from "@/lib/useApp";
import { getErrorMessage } from "@/lib/errorMessage";
import {
  fetchProjectForUser,
  isProjectManager,
} from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import type { ProjectWithRelations, StudentMessage } from "@/types";

type DeleteTarget = { type: "single"; message: StudentMessage };

function getUserDisplayName(user: {
  email?: string;
  user_metadata?: Record<string, unknown>;
} | null) {
  const metadata = user?.user_metadata;
  const fullName = metadata?.full_name;
  const name = metadata?.name;

  if (typeof fullName === "string" && fullName.trim()) {
    return fullName.trim();
  }
  if (typeof name === "string" && name.trim()) {
    return name.trim();
  }
  return user?.email?.split("@")[0] || "House Master";
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Time unavailable";

  return date.toLocaleString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function StudentChatContent() {
  const searchParams = useSearchParams();
  const studentId = searchParams.get("id");
  const projectId = searchParams.get("projectId");
  const { projects, setProjects, authenticatedId } = useApp();

  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [senderName, setSenderName] = useState("House Master");
  const [userError, setUserError] = useState<string | null>(null);
  const [canManageNotes, setCanManageNotes] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [draftMessage, setDraftMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const notesEndRef = useRef<HTMLDivElement>(null);

  const cachedProject =
    projects.find((item) => item.id === projectId) ?? null;
  const project =
    cachedProject?.id === projectId
      ? cachedProject
      : loadedProject?.id === projectId
        ? loadedProject
        : null;
  const student =
    project?.students.find((item) => item.id === studentId) ?? null;
  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!projectId) {
        setLoadError("This page link is missing a project ID.");
        setIsLoading(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view student notes.");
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
        console.error("Unable to load student notes.", error);

        if (!cancelled) {
          setLoadError(
            getErrorMessage(error, "Unable to load student notes.")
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
  }, [
    authenticatedId,
    cachedProject,
    projectId,
    reloadKey,
    setProjects,
  ]);

  useEffect(() => {
    let active = true;

    async function checkProjectManagerAccess() {
      if (!project || !authenticatedId) {
        setCanManageNotes(false);
        setPermissionError(null);
        return;
      }

      try {
        const canManage = await isProjectManager(
          authenticatedId,
          project.user_id
        );
        if (!active) return;
        setCanManageNotes(canManage);
        setPermissionError(
          canManage ? null : "You do not have access to manage this project."
        );
      } catch (error) {
        if (!active) return;
        console.error("Unable to verify project note permissions.", error);
        setCanManageNotes(false);
        setPermissionError(
          getErrorMessage(error, "Unable to verify project permissions.")
        );
      }
    }

    void checkProjectManagerAccess();

    return () => {
      active = false;
    };
  }, [authenticatedId, project?.user_id]);

  useEffect(() => {
    let cancelled = false;

    async function loadSenderName() {
      const { data, error } = await supabase.auth.getUser();

      if (cancelled) return;
      if (error) {
        console.error("Unable to load the signed-in user's name.", error);
        setUserError(
          getErrorMessage(error, "Unable to load your account name.")
        );
        return;
      }

      setSenderName(getUserDisplayName(data.user));
      setUserError(null);
    }

    void loadSenderName();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    notesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [student?.messages]);

  useEffect(() => {
    if (isComposerOpen) {
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [isComposerOpen]);

  useEffect(() => {
    if (!isComposerOpen && !deleteTarget) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [deleteTarget, isComposerOpen]);

  useEffect(() => {
    if (!isComposerOpen && !deleteTarget) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || isSending || isDeleting) return;
      setIsComposerOpen(false);
      setDeleteTarget(null);
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [
    deleteTarget,
    isComposerOpen,
    isDeleting,
    isSending,
  ]);

  const messages = useMemo(
    () =>
      [...(student?.messages ?? [])].sort(
        (first, second) =>
          new Date(first.created_at).getTime() -
          new Date(second.created_at).getTime()
      ),
    [student?.messages]
  );
  const backHref =
    studentId && projectId
      ? `/home/students/view?id=${encodeURIComponent(
          studentId
        )}&projectId=${encodeURIComponent(projectId)}`
      : "/home/students";

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draftMessage.trim();

    if (!canManageNotes) {
      setSendError("Only the housemaster can post notes.");
      return;
    }

    if (!message) {
      setSendError("Write a note before posting.");
      return;
    }
    if (!student) {
      setSendError("The selected student could not be found.");
      return;
    }

    setIsSending(true);
    setSendError(null);

    try {
      const {
        data: { user },
        error: userFetchError,
      } = await supabase.auth.getUser();

      if (userFetchError) throw userFetchError;
      if (!user) throw new Error("Sign in again before posting a note.");

      const currentSenderName = getUserDisplayName(user);
      const { data, error } = await supabase
        .from("student_messages")
        .insert({
          student_id: student.id,
          sender_name: currentSenderName,
          message,
          is_read: false,
        })
        .select("*")
        .single();

      if (error) throw error;
      if (!data) throw new Error("The note could not be posted.");

      const savedMessage = data as StudentMessage;
      setSenderName(currentSenderName);
      setUserError(null);
      setProjects((currentProjects) =>
        currentProjects.map((currentProject) =>
          currentProject.id === project?.id
            ? {
                ...currentProject,
                students: currentProject.students.map((currentStudent) =>
                  currentStudent.id === student.id
                    ? {
                        ...currentStudent,
                        messages: [
                          ...currentStudent.messages,
                          savedMessage,
                        ],
                      }
                    : currentStudent
                ),
              }
            : currentProject
        )
      );
      setDraftMessage("");
      setIsComposerOpen(false);
      setSendError(null);
    } catch (error) {
      console.error("Unable to post the student note.", error);
      setSendError(
        getErrorMessage(error, "Unable to post the note. Please try again.")
      );
    } finally {
      setIsSending(false);
    }
  }

  async function handleDeleteMessages() {
    if (!canManageNotes || !student || !deleteTarget || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      let deleteRequest = supabase
        .from("student_messages")
        .delete()
        .eq("student_id", student.id);

      deleteRequest = deleteRequest.eq("id", deleteTarget.message.id);

      const { error } = await deleteRequest;
      if (error) throw error;

      const target = deleteTarget;
      setProjects((currentProjects) =>
        currentProjects.map((currentProject) =>
          currentProject.id === project?.id
            ? {
                ...currentProject,
                students: currentProject.students.map((currentStudent) =>
                  currentStudent.id === student.id
                    ? {
                        ...currentStudent,
                        messages: currentStudent.messages.filter(
                          (message) => message.id !== target.message.id
                        ),
                      }
                    : currentStudent
                ),
              }
            : currentProject
        )
      );
      setDeleteTarget(null);
    } catch (error) {
      console.error("Unable to delete student notes.", error);
      setDeleteError(
        getErrorMessage(error, "Unable to delete the selected note.")
      );
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading && !project) {
    return (
      <>
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
          Loading student notes...
        </main>
      </>
    );
  }

  if (!studentId || !projectId || !project || !student || loadError) {
    return (
      <>
        <Header />
        <main className="mx-auto w-full max-w-6xl px-3 py-6 text-white sm:px-5 sm:py-8 lg:px-8">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
          >
            <ArrowLeft size={15} />
            Back
          </Link>
          <section className="mt-6 rounded-[28px] border border-white/[0.07] bg-[#0b1424] p-6 text-center sm:p-8">
            <FileText className="mx-auto mb-4 text-slate-300" size={30} />
            <h1 className="text-lg font-semibold text-white">
              {loadError ? "Unable to load notes" : "Notes unavailable"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {loadError ??
                "The selected student or project could not be found."}
            </p>
            {loadError && (
              <button
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                <RefreshCw size={14} />
                Try again
              </button>
            )}
          </section>
        </main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto flex min-h-[calc(100vh-72px)] w-full max-w-6xl flex-col gap-5 px-3 py-5 pb-24 text-white sm:px-5 sm:py-7 sm:pb-24 lg:px-8">
        <Link
          href={backHref}
          className="group inline-flex w-fit items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
        >
          <ArrowLeft
            size={15}
            className="transition group-hover:-translate-x-0.5"
          />
          Back to student dashboard
        </Link>

        <section className="relative min-h-[160px] overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0b1424] sm:min-h-[180px]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.17),transparent_58%)]" />
          <div className="relative flex min-h-[160px] items-center gap-4 p-4 sm:min-h-[180px] sm:gap-5 sm:p-6 lg:p-8">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-3xl border border-blue-400/20 bg-blue-500/10 text-2xl font-bold text-blue-300 sm:size-24">
              {student.profile_image ? (
                <img
                  src={student.profile_image}
                  alt={student.full_name}
                  className="size-full object-cover"
                />
              ) : (
                getInitials(student.full_name)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-300">
                Student chat
              </p>
              <h1 className="break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {student.full_name}
              </h1>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                Housemaster updates · {messages.length}{" "}
                {messages.length === 1 ? "note" : "notes"}
              </p>
            </div>
          </div>
        </section>

        {userError && (
          <p
            role="alert"
            className="rounded-xl border border-amber-400/15 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200"
          >
            {userError}
          </p>
        )}

        {permissionError && (
          <p
            role="alert"
            className="rounded-xl border border-amber-400/15 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200"
          >
            {permissionError}
          </p>
        )}

        <section className="flex min-h-[50vh] flex-1 flex-col overflow-hidden rounded-[26px] border border-white/[0.07] bg-[#080e18]">
          <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#0b1424] px-4 py-3 sm:px-5">
            <div>
              <h2 className="text-xs font-semibold text-slate-200">
                Notes
              </h2>
              <p className="mt-1 text-[10px] text-slate-500">
                {messages.length} {messages.length === 1 ? "note" : "notes"}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-500">
              <Users size={12} />
              Housemaster notes
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3 sm:space-y-4 sm:p-5">
            {messages.length > 0 ? (
              messages.map((message) => (
                <article
                  key={message.id}
                  className="group relative w-full rounded-2xl border border-white/[0.07] bg-[#0b1424] p-4 text-slate-100 shadow-sm sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[10px] font-semibold text-slate-300">
                      {getInitials(message.sender_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pr-9">
                        <span className="text-xs font-semibold text-slate-200">
                          {message.sender_name}
                        </span>
                        <span className="rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[9px] text-slate-400">
                          Housemaster note
                        </span>
                        <time
                          dateTime={message.created_at}
                          className="ml-auto text-[10px] text-slate-500"
                        >
                          {formatDateTime(message.created_at)}
                        </time>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
                        {message.message}
                      </p>
                    </div>
                    {canManageNotes && (
                      <button
                        type="button"
                        aria-label={`Delete note from ${message.sender_name}`}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({ type: "single", message });
                        }}
                        className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/[0.08] hover:text-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </article>
              ))
            ) : (
              <div className="flex min-h-[36vh] flex-col items-center justify-center px-5 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-300">
                  <FileText size={23} />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-200">
                  No notes yet
                </h3>
                <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">
                  Notes about {student.full_name} will appear here.
                </p>
              </div>
            )}
            <div ref={notesEndRef} />
          </div>
        </section>
      </main>

      {canManageNotes && (
        <button
          type="button"
          onClick={() => {
            setDraftMessage("");
            setSendError(null);
            setIsComposerOpen(true);
          }}
          aria-label="Add a note"
          className="fixed bottom-5 right-5 z-50 flex size-14 items-center justify-center rounded-full border border-blue-300/20 bg-blue-600 text-white shadow-[0_12px_35px_rgba(37,99,235,0.4)] transition hover:scale-105 hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:bottom-7 sm:right-7 sm:size-16"
        >
          <FileText size={24} />
        </button>
      )}

      {canManageNotes &&
        isComposerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-5"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSending) {
                setIsComposerOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="student-note-compose-title"
              className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[26px] border border-white/[0.09] bg-[#0b1424] shadow-[0_28px_100px_rgba(0,0,0,0.65)]"
              style={{ animation: "studentChatModalIn 200ms ease-out both" }}
            >
              <style>{`
                @keyframes studentChatModalIn {
                  from { opacity: 0; transform: translateY(12px) scale(0.97); }
                  to { opacity: 1; transform: translateY(0) scale(1); }
                }
              `}</style>
              <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-300">
                    New student note
                  </p>
                  <h2
                    id="student-note-compose-title"
                    className="mt-1 text-base font-semibold text-white"
                  >
                    About {student.full_name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(false)}
                  disabled={isSending}
                  aria-label="Close note editor"
                  className="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:text-white disabled:opacity-50"
                >
                  <X size={17} />
                </button>
              </div>
              <form onSubmit={handleSend} className="p-5">
                <div className="mb-3 flex items-center gap-2 text-[10px] text-slate-500">
                  <span className="flex size-7 items-center justify-center rounded-full bg-blue-500/10 text-blue-300">
                    {getInitials(senderName)}
                  </span>
                  Posting as <span className="font-medium text-slate-300">{senderName}</span>
                </div>
                <textarea
                  ref={textareaRef}
                  autoFocus
                  maxLength={2000}
                  rows={1}
                  value={draftMessage}
                  onChange={(event) => {
                    setDraftMessage(event.target.value);
                    setSendError(null);
                    event.currentTarget.style.height = "auto";
                    event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px`;
                  }}
                  placeholder="Write a note about this student..."
                  className="min-h-24 w-full resize-none overflow-hidden rounded-2xl border border-white/[0.08] bg-[#060d18] px-4 py-3.5 text-sm leading-6 text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/35 focus:ring-2 focus:ring-blue-500/10"
                />
                {sendError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl border border-red-400/15 bg-red-500/[0.06] px-3.5 py-3 text-xs text-red-300"
                  >
                    {sendError}
                  </p>
                )}
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-[10px] text-slate-600">
                    {draftMessage.length}/2000
                  </p>
                  <button
                    type="submit"
                    disabled={isSending || !draftMessage.trim()}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSending ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    {isSending ? "Posting..." : "Post note"}
                  </button>
                </div>
              </form>
            </section>
          </div>,
          document.body
        )}

      {canManageNotes &&
        deleteTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isDeleting) {
                setDeleteTarget(null);
                setDeleteError(null);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-note-title"
              className="w-full max-w-md rounded-2xl border border-white/[0.09] bg-[#0b1424] p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.6)] sm:p-6"
              style={{ animation: "studentNoteDeleteIn 200ms ease-out both" }}
            >
              <style>{`
                @keyframes studentNoteDeleteIn {
                  from { opacity: 0; transform: translateY(10px) scale(0.98); }
                  to { opacity: 1; transform: translateY(0) scale(1); }
                }
              `}</style>
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/15 bg-rose-500/[0.09] text-rose-300">
                  <Trash2 size={17} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 id="delete-note-title" className="text-sm font-semibold">
                    Delete this note?
                  </h2>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    This permanently removes this note for the student.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                  }}
                  aria-label="Close delete confirmation"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>
              {deleteError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-red-400/15 bg-red-500/[0.06] px-3.5 py-3 text-xs text-red-300"
                >
                  {deleteError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError(null);
                  }}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleDeleteMessages()}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}
                  {isDeleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </section>
          </div>,
          document.body
        )}
    </>
  );
}

function StudentChatFallback() {
  return (
    <>
      <Header />
      <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
        Loading student notes...
      </main>
    </>
  );
}

export default function StudentChatPage() {
  return (
    <Suspense fallback={<StudentChatFallback />}>
      <StudentChatContent />
    </Suspense>
  );
}
