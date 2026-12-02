"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  DoorOpen,
  ImagePlus,
  Plus,
  RefreshCw,
  Upload,
  UserRound,
  X,
} from "lucide-react";

import Header from "@/components/Header";
import { getErrorMessage } from "@/lib/errorMessage";
import { fetchProjectForUser } from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import useApp from "@/lib/useApp";
import type { Exeat, ProjectWithRelations } from "@/types";

const EXEAT_IMAGE_BUCKET = "Students";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ExeatDashboardContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("id") ?? searchParams.get("projectId");
  const studentId = searchParams.get("studentId");
  const { projects, setProjects, authenticatedId } = useApp();

  const cachedProject = useMemo(
    () => projects.find((item) => item.id === projectId) ?? null,
    [projects, projectId]
  );
  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);
  const [exeats, setExeats] = useState<Exeat[]>([]);
  const [isLoadingProject, setIsLoadingProject] = useState(true);
  const [isLoadingExeats, setIsLoadingExeats] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exeatError, setExeatError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [housemasterName, setHousemasterName] = useState("");
  const [message, setMessage] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedExeat, setExpandedExeat] = useState<Exeat | null>(null);
  const imagePreviewUrlRef = useRef<string | null>(null);

  const project =
    cachedProject?.id === projectId
      ? cachedProject
      : loadedProject?.id === projectId
        ? loadedProject
        : null;
  const student =
    project?.students.find((item) => item.id === studentId) ?? null;

  const studentNames = useMemo(
    () => new Map(student ? [[student.id, student.full_name]] : []),
    [student]
  );

  useEffect(
    () => () => {
      if (imagePreviewUrlRef.current) {
        URL.revokeObjectURL(imagePreviewUrlRef.current);
      }
    },
    []
  );

  const setSelectedImage = useCallback((file: File | null) => {
    if (imagePreviewUrlRef.current) {
      URL.revokeObjectURL(imagePreviewUrlRef.current);
    }

    const previewUrl = file ? URL.createObjectURL(file) : null;
    imagePreviewUrlRef.current = previewUrl;
    setImageFile(file);
    setImagePreview(previewUrl);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!projectId || !studentId) {
        setLoadError("Select a student to view their Exeat records.");
        setIsLoadingProject(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view this project's Exeat records.");
        setIsLoadingProject(false);
        return;
      }

      if (cachedProject) {
        setLoadedProject(cachedProject);
        setLoadError(null);
        setIsLoadingProject(false);
        return;
      }

      setIsLoadingProject(true);
      setLoadError(null);

      try {
        const result = await fetchProjectForUser(authenticatedId, projectId);
        if (!result) throw new Error("This project could not be found.");
        if (cancelled) return;

        setLoadedProject(result);
        setProjects((currentProjects) => [
          ...currentProjects.filter((item) => item.id !== result.id),
          result,
        ]);
      } catch (error) {
        console.error("Unable to load Exeat project.", error);
        if (!cancelled) {
          setLoadError(
            getErrorMessage(error, "Unable to load this project.")
          );
        }
      } finally {
        if (!cancelled) setIsLoadingProject(false);
      }
    }

    void loadProject();
    return () => {
      cancelled = true;
    };
  }, [authenticatedId, cachedProject, projectId, reloadKey, setProjects, studentId]);

  useEffect(() => {
    let cancelled = false;

    async function loadExeats() {
      if (!projectId || !studentId || !authenticatedId) {
        setIsLoadingExeats(false);
        return;
      }

      setIsLoadingExeats(true);
      setExeatError(null);

      try {
        const { data, error } = await supabase
          .from("exeat")
          .select("*")
          .eq("project_id", projectId)
          .eq("student_id", studentId)
          .order("created_at", { ascending: false });

        if (error) throw error;
        if (!cancelled) setExeats((data ?? []) as Exeat[]);
      } catch (error) {
        console.error("Unable to load Exeat records.", error);
        if (!cancelled) {
          setExeatError(
            getErrorMessage(error, "Unable to load Exeat records.")
          );
        }
      } finally {
        if (!cancelled) setIsLoadingExeats(false);
      }
    }

    void loadExeats();
    return () => {
      cancelled = true;
    };
  }, [authenticatedId, projectId, reloadKey, studentId]);

  const closeForm = useCallback(() => {
    if (isSaving) return;
    setIsFormOpen(false);
    setHousemasterName("");
    setMessage("");
    setSelectedImage(null);
    setFormError(null);
  }, [isSaving, setSelectedImage]);

  function validateImage(file: File | null) {
    setFormError(null);
    if (!file) return;

    if (!IMAGE_EXTENSIONS[file.type]) {
      setSelectedImage(null);
      setFormError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setSelectedImage(null);
      setFormError("The image must be 10 MB or smaller.");
      return;
    }
    setSelectedImage(file);
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    validateImage(file);
  }

  function handleImageDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingImage(false);
    validateImage(event.dataTransfer.files[0] ?? null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!project || !projectId || !student || !authenticatedId) {
      setFormError("Your project or sign-in session is unavailable.");
      return;
    }
    if (!housemasterName.trim() || !message.trim()) {
      setFormError("Enter the housemaster's name and a message.");
      return;
    }
    if (!imageFile) {
      setFormError("Choose an Exeat image before saving.");
      return;
    }

    const extension = IMAGE_EXTENSIONS[imageFile.type];
    if (!extension) {
      setFormError("Choose a JPG, PNG, or WebP image.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    setSavedMessage(null);

    const imagePath = `exeat/${projectId}/${authenticatedId}/exeat-${crypto.randomUUID()}.${extension}`;
    let imageUploaded = false;

    try {
      const { error: uploadError } = await supabase.storage
        .from(EXEAT_IMAGE_BUCKET)
        .upload(imagePath, imageFile, {
          cacheControl: "3600",
          contentType: imageFile.type,
          upsert: false,
        });
      if (uploadError) throw uploadError;
      imageUploaded = true;

      const { data: imageData } = supabase.storage
        .from(EXEAT_IMAGE_BUCKET)
        .getPublicUrl(imagePath);
      const { data, error: insertError } = await supabase
        .from("exeat")
        .insert({
          project_id: projectId,
          student_id: student.id,
          exeat_image: imageData.publicUrl,
          date: getTodayDate(),
          housemaster_name: housemasterName.trim(),
          message: message.trim(),
        })
        .select("*")
        .single();

      if (insertError) throw insertError;
      if (!data) throw new Error("The Exeat record could not be saved.");

      setExeats((current) => [data as Exeat, ...current]);
      setSavedMessage("Exeat recorded successfully.");
      setIsFormOpen(false);
      setHousemasterName("");
      setMessage("");
      setSelectedImage(null);
    } catch (error) {
      console.error("Unable to save Exeat record.", error);

      let cleanupMessage = "";
      if (imageUploaded) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(EXEAT_IMAGE_BUCKET)
            .remove([imagePath]);
          if (cleanupError) {
            console.error("Unable to clean up the Exeat image.", cleanupError);
            cleanupMessage =
              " The uploaded image could not be removed; contact support if it remains unused.";
          }
        } catch (cleanupError) {
          console.error("Unable to clean up the Exeat image.", cleanupError);
          cleanupMessage =
            " The uploaded image could not be removed; contact support if it remains unused.";
        }
      }

      setFormError(
        `${getErrorMessage(error, "Unable to save this Exeat.")}${cleanupMessage}`
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoadingProject && !project) {
    return (
      <>
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
          Loading Exeat records...
        </main>
      </>
    );
  }

  if (!project || !student || loadError) {
    return (
      <>
        <Header />
        <main className="mx-auto w-full max-w-6xl px-3 py-6 text-white sm:px-5 sm:py-8 lg:px-8">
          <Link
            href={
              studentId && projectId
                ? `/home/students/view?id=${encodeURIComponent(studentId)}&projectId=${encodeURIComponent(projectId)}`
                : "/home/students"
            }
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
          >
            <ArrowLeft size={15} />
            Back to student dashboard
          </Link>
          <section className="mt-6 rounded-[28px] border border-white/[0.07] bg-[#0b1424] p-6 text-center sm:p-8">
            <DoorOpen className="mx-auto mb-4 text-blue-300" size={30} />
            <h1 className="text-lg font-semibold text-white">Exeat unavailable</h1>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {loadError ?? "The selected student or project could not be found."}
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

  const backHref = `/home/students/view?id=${encodeURIComponent(student.id)}&projectId=${encodeURIComponent(project.id)}`;

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl space-y-5 px-3 py-5 pb-24 text-white sm:px-5 sm:py-7 sm:pb-24 lg:px-8">
        <Link
          href={backHref}
          className="group inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
        >
          <ArrowLeft
            size={15}
            className="transition group-hover:-translate-x-0.5"
          />
          Back to dashboard
        </Link>

        <section className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0b1424]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.18),transparent_55%)]" />
          <div className="absolute -right-20 -top-24 size-64 rounded-full bg-blue-500/[0.07] blur-3xl" />
          <div className="relative flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:p-6 lg:p-8">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-blue-300 sm:size-20">
              <DoorOpen size={30} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
                Student record
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {student.full_name}&apos;s Exeat records
              </h1>
              <p className="mt-2 max-w-xl text-xs leading-5 text-slate-400">
                Record and review this student&apos;s Exeats, with the approval image and
                housemaster&apos;s message in one place.
              </p>
              <p className="mt-3 text-xs font-medium text-slate-300">
                {project.title}
                <span className="mx-2 text-slate-600">·</span>
                <span className="text-slate-500">{project.school_name}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-white/[0.07] bg-black/20 px-4 py-3">
                <p className="text-[10px] text-slate-500">Recorded Exeats</p>
                <p className="mt-1 text-sm font-bold text-white">
                  {exeats.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        {savedMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-blue-400/15 bg-blue-500/[0.06] px-4 py-3 text-xs text-blue-200"
          >
            <Check size={15} />
            {savedMessage}
          </div>
        )}

        <section className="rounded-[24px] border border-white/[0.07] bg-[#0B1424] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.12)] sm:p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Exeat history</h2>
            <p className="mt-1 text-xs text-slate-500">
              Exeats recorded for {student.full_name}.
            </p>
          </div>

          {exeatError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/15 bg-red-500/[0.05] px-4 py-3 text-xs text-red-200"
            >
              <span>{exeatError}</span>
              <button
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
                className="inline-flex items-center gap-1.5 font-semibold hover:text-white"
              >
                <RefreshCw size={13} />
                Retry
              </button>
            </div>
          )}

          {isLoadingExeats ? (
            <div className="flex min-h-48 items-center justify-center text-xs text-slate-500">
              Loading Exeat history...
            </div>
          ) : exeats.length > 0 ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {exeats.map((exeat) => (
                <article
                  key={exeat.id}
                  className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#080E19] transition hover:border-blue-400/20"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedExeat(exeat)}
                    aria-label={`View Exeat image for ${studentNames.get(exeat.student_id) ?? "student"}`}
                    className="group relative block aspect-[4/3] w-full overflow-hidden bg-[#060d18] text-left"
                  >
                    <Image
                      src={exeat.exeat_image}
                      alt={`Exeat image for ${studentNames.get(exeat.student_id) ?? "student"}`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      unoptimized
                      className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute bottom-3 right-3 rounded-lg border border-white/10 bg-[#060d18]/80 px-2.5 py-1.5 text-[10px] font-medium text-slate-200 backdrop-blur">
                      Click to enlarge
                    </span>
                  </button>
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-100">
                          {studentNames.get(exeat.student_id) ?? "Student"}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500">
                          Issued by {exeat.housemaster_name}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-400/[0.12] bg-blue-500/[0.06] px-2 py-1.5 text-[10px] font-medium text-blue-200">
                        <CalendarDays size={12} />
                        {formatDate(exeat.date)}
                      </span>
                    </div>
                    <p className="border-t border-white/[0.06] pt-3 text-xs leading-5 text-slate-400">
                      {exeat.message}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 flex min-h-64 flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#080E19] px-6 py-10 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl border border-blue-400/[0.12] bg-blue-500/[0.06] text-blue-300">
                <UserRound size={22} />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-200">
                No Exeats recorded yet
              </h3>
              <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
                Record an Exeat to keep its image and issue details on this student.
              </p>
            </div>
          )}
        </section>
      </main>

      <button
        type="button"
        onClick={() => {
          setSavedMessage(null);
          setFormError(null);
          setIsFormOpen(true);
        }}
        aria-label="Add Exeat"
        title="Add Exeat"
        className="fixed bottom-5 right-5 z-50 flex size-14 items-center justify-center rounded-full border border-blue-300/20 bg-blue-600 text-white shadow-[0_12px_35px_rgba(37,99,235,0.4)] transition hover:scale-105 hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:bottom-7 sm:right-7 sm:size-16"
      >
        <Plus size={24} />
      </button>

      {isFormOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#030712]/75 p-3 backdrop-blur-md sm:p-5"
            style={{ animation: "househub-backdrop-in 200ms ease-out both" }}
            onClick={closeForm}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="exeat-form-title"
              onClick={(event) => event.stopPropagation()}
              style={{ animation: "househub-modal-in 200ms ease-out both" }}
              className="max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-[24px] border border-blue-400/[0.14] bg-[#0b1424] p-4 shadow-[0_28px_100px_rgba(0,0,0,0.6)] sm:max-h-[calc(100dvh-2.5rem)] sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
                    Exeat for {student.full_name}
                  </p>
                  <h2
                    id="exeat-form-title"
                    className="mt-2 text-lg font-semibold text-white"
                  >
                    Record an Exeat
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Add the issuer, message, and Exeat image.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={isSaving}
                  aria-label="Close Exeat form"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:text-white disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <label className="block space-y-2 text-xs font-medium text-slate-300">
                  Housemaster name
                  <input
                    autoComplete="name"
                    maxLength={100}
                    required
                    value={housemasterName}
                    onChange={(event) => setHousemasterName(event.target.value)}
                    placeholder="Enter housemaster's name"
                    className="w-full rounded-xl border border-white/[0.08] bg-[#060d18] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
                  />
                </label>

                <label className="block space-y-2 text-xs font-medium text-slate-300">
                  Message
                  <textarea
                    required
                    maxLength={1000}
                    rows={1}
                    value={message}
                    onChange={(event) => {
                      const textarea = event.currentTarget;
                      textarea.style.height = "auto";
                      textarea.style.height = `${textarea.scrollHeight}px`;
                      setMessage(textarea.value);
                    }}
                    placeholder="Add a note about this Exeat"
                    className="w-full resize-none overflow-hidden rounded-xl border border-white/[0.08] bg-[#060d18] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
                  />
                </label>

                <label
                  onDragEnter={(event) => {
                    event.preventDefault();
                    setIsDraggingImage(true);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "copy";
                    setIsDraggingImage(true);
                  }}
                  onDragLeave={(event) => {
                    const nextTarget = event.relatedTarget;
                    if (
                      !(nextTarget instanceof Node) ||
                      !event.currentTarget.contains(nextTarget)
                    ) {
                      setIsDraggingImage(false);
                    }
                  }}
                  onDrop={handleImageDrop}
                  className={`group flex min-h-28 cursor-pointer items-center gap-4 overflow-hidden rounded-2xl border-2 border-dashed px-4 py-4 text-left transition-all duration-200 ${
                    isDraggingImage
                      ? "scale-[1.01] border-blue-400 bg-blue-500/[0.12]"
                      : "border-white/[0.1] bg-[#070C14]/70 hover:border-blue-400/50 hover:bg-blue-500/[0.04]"
                  }`}
                >
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="sr-only"
                  />
                  <span className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-400/20 bg-blue-500/[0.08] text-blue-300">
                    {imagePreview ? (
                      <Image
                        src={imagePreview}
                        alt="Selected Exeat"
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <Upload size={20} />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {isDraggingImage
                        ? "Drop the Exeat image to upload"
                        : imageFile?.name ?? "Drag and drop an Exeat image"}
                    </span>
                    <span className="mt-1 text-[10px] text-slate-400">
                      {imageFile
                        ? "Click or drop another image to replace it"
                        : "or click to browse · JPG, PNG, WEBP · max 10 MB"}
                    </span>
                  </span>
                  <ImagePlus
                    size={18}
                    className="shrink-0 text-slate-500 transition group-hover:text-blue-300"
                  />
                </label>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-400/15 bg-red-500/[0.05] px-3.5 py-3 text-xs leading-5 text-red-200"
                  >
                    {formError}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={isSaving}
                    className="rounded-xl border border-white/[0.08] px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.04] hover:text-white disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isSaving ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Plus size={14} />
                    )}
                    {isSaving ? "Saving Exeat..." : "Save Exeat"}
                  </button>
                </div>
              </form>
            </section>
          </div>,
          document.body
        )}

      {expandedExeat &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Exeat image"
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-4"
            style={{ animation: "househub-backdrop-in 200ms ease-out both" }}
            onClick={() => setExpandedExeat(null)}
          >
            <button
              type="button"
              onClick={() => setExpandedExeat(null)}
              aria-label="Close enlarged Exeat image"
              className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white transition hover:bg-black/70 sm:right-5 sm:top-5"
            >
              <X size={18} />
            </button>
            <div
              className="flex max-h-[100dvh] w-full max-w-6xl flex-col items-center gap-2 sm:gap-3"
              style={{ animation: "househub-modal-in 200ms ease-out both" }}
              onClick={(event) => event.stopPropagation()}
            >
              <Image
                src={expandedExeat.exeat_image}
                alt={`Exeat image for ${studentNames.get(expandedExeat.student_id) ?? "student"}`}
                width={1600}
                height={1200}
                sizes="100vw"
                unoptimized
                className="max-h-[calc(100dvh-5rem)] max-w-[calc(100vw-1rem)] rounded-xl object-contain sm:max-h-[82dvh] sm:max-w-full"
              />
              <p className="max-w-full truncate text-center text-sm font-medium text-white">
                {studentNames.get(expandedExeat.student_id) ?? "Student"} ·{" "}
                {formatDate(expandedExeat.date)}
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function ExeatDashboardFallback() {
  return (
    <>
      <Header />
      <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
        Loading Exeat records...
      </main>
    </>
  );
}

export default function ExeatDashboard() {
  return (
    <Suspense fallback={<ExeatDashboardFallback />}>
      <ExeatDashboardContent />
    </Suspense>
  );
}
