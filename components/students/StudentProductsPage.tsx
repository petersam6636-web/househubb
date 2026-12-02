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
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  X,
} from "lucide-react";

import Header from "@/components/Header";
import useApp from "@/lib/useApp";
import { getErrorMessage } from "@/lib/errorMessage";
import { fetchProjectForUser } from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import type { Product, ProjectWithRelations } from "@/types";

const PRODUCT_IMAGE_BUCKET = "Students";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type ProductDraft = {
  name: string;
  price: string;
  quantity: string;
};

const EMPTY_DRAFT: ProductDraft = {
  name: "",
  price: "",
  quantity: "1",
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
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

function StudentProductsContent() {
  const searchParams = useSearchParams();
  const studentId = searchParams.get("studentId");
  const projectId = searchParams.get("projectId");
  const { projects, setProjects, authenticatedId } = useApp();

  const [loadedProject, setLoadedProject] =
    useState<ProjectWithRelations | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isFormMounted, setIsFormMounted] = useState(false);
  const [formStep, setFormStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState<ProductDraft>(EMPTY_DRAFT);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [expandedProduct, setExpandedProduct] =
    useState<Product | null>(null);
  const modalCloseTimer = useRef<number | null>(null);
  const imagePreviewUrlRef = useRef<string | null>(null);

  const setSelectedImage = useCallback((file: File | null) => {
    if (imagePreviewUrlRef.current) {
      URL.revokeObjectURL(imagePreviewUrlRef.current);
    }

    const previewUrl = file ? URL.createObjectURL(file) : null;
    imagePreviewUrlRef.current = previewUrl;
    setImageFile(file);
    setImagePreview(previewUrl);
  }, []);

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

  const closeForm = useCallback(() => {
    setIsFormOpen(false);
    if (modalCloseTimer.current !== null) {
      window.clearTimeout(modalCloseTimer.current);
    }
    modalCloseTimer.current = window.setTimeout(() => {
      setIsFormMounted(false);
      modalCloseTimer.current = null;
    }, 220);
    setFormError(null);
    setSelectedImage(null);
    setDraft(EMPTY_DRAFT);
    setFormStep(1);
  }, [setSelectedImage]);

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      if (!projectId) {
        setLoadError("This page link is missing a project ID.");
        setIsLoading(false);
        return;
      }

      if (!authenticatedId) {
        setLoadError("Sign in to view this student's products.");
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
        console.error("Unable to load student products.", error);

        if (!cancelled) {
          setLoadError(
            getErrorMessage(error, "Unable to load student products.")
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
    cachedProject,
    projectId,
    reloadKey,
    setProjects,
  ]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrlRef.current) {
        URL.revokeObjectURL(imagePreviewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!expandedProduct) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setExpandedProduct(null);
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [expandedProduct]);

  useEffect(() => {
    if (!isFormOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSaving) closeForm();
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [closeForm, isFormOpen, isSaving]);

  useEffect(
    () => () => {
      if (modalCloseTimer.current !== null) {
        window.clearTimeout(modalCloseTimer.current);
      }
    },
    []
  );

  const products = useMemo(
    () =>
      [...(student?.products ?? [])].sort(
        (first, second) =>
          new Date(second.created_at).getTime() -
          new Date(first.created_at).getTime()
      ),
    [student?.products]
  );
  const totalProductValue = products.reduce(
    (total, product) =>
      total + Number(product.price || 0) * Number(product.quantity || 0),
    0
  );

  const backHref =
    studentId && projectId
      ? `/home/students/view?id=${encodeURIComponent(
          studentId
        )}&projectId=${encodeURIComponent(projectId)}`
      : "/home/students";

  function openForm() {
    if (modalCloseTimer.current !== null) {
      window.clearTimeout(modalCloseTimer.current);
      modalCloseTimer.current = null;
    }

    setDraft(EMPTY_DRAFT);
    setImageFile(null);
    setFormStep(1);
    setFormError(null);
    setSavedMessage(null);
    setIsFormMounted(true);
    window.requestAnimationFrame(() => setIsFormOpen(true));
  }

  function validateImageFile(file: File | null) {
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
    validateImageFile(file);
  }

  function handleImageDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingImage(true);
  }

  function handleImageDragLeave(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingImage(false);
  }

  function handleImageDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDraggingImage(false);
    validateImageFile(event.dataTransfer.files[0] ?? null);
  }

  function continueToImageStep() {
    const price = Number(draft.price);
    const quantity = Number(draft.quantity);

    if (!draft.name.trim()) {
      setFormError("Enter the product name.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setFormError("Enter a valid product price.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setFormError("Quantity must be a whole number greater than zero.");
      return;
    }

    setFormError(null);
    setFormStep(2);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (formStep === 1) {
      continueToImageStep();
      return;
    }

    if (!project || !student || !projectId || !imageFile) {
      setFormError("Select a product image before saving.");
      return;
    }

    if (!authenticatedId) {
      setFormError("Your sign-in session has expired. Please sign in again.");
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

    const imagePath = `students/${projectId}/${authenticatedId}/product-${crypto.randomUUID()}.${extension}`;
    let imageUploaded = false;

    try {
      const { error: uploadError } = await supabase.storage
        .from(PRODUCT_IMAGE_BUCKET)
        .upload(imagePath, imageFile, {
          cacheControl: "3600",
          contentType: imageFile.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;
      imageUploaded = true;

      const { data: imageData } = supabase.storage
        .from(PRODUCT_IMAGE_BUCKET)
        .getPublicUrl(imagePath);

      const { data, error: insertError } = await supabase
        .from("products")
        .insert({
          student_id: student.id,
          name: draft.name.trim(),
          price: Number(draft.price),
          quantity: Number(draft.quantity),
          product_image: imageData.publicUrl,
        })
        .select("*")
        .single();

      if (insertError) throw insertError;
      if (!data) throw new Error("The product could not be saved.");

      const savedProduct = data as Product;
      setProjects((currentProjects) =>
        currentProjects.map((currentProject) =>
          currentProject.id === project.id
            ? {
                ...currentProject,
                students: currentProject.students.map((currentStudent) =>
                  currentStudent.id === student.id
                    ? {
                        ...currentStudent,
                        products: [
                          savedProduct,
                          ...currentStudent.products,
                        ],
                      }
                    : currentStudent
                ),
              }
            : currentProject
        )
      );
      setSavedMessage("Product recorded successfully.");
      closeForm();
    } catch (error) {
      console.error("Unable to save student product.", error);

      let cleanupMessage = "";
      if (imageUploaded) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(PRODUCT_IMAGE_BUCKET)
            .remove([imagePath]);

          if (cleanupError) {
            console.error(
              "Unable to clean up the product image.",
              cleanupError
            );
            cleanupMessage =
              " The uploaded image could not be removed; contact support if it remains unused.";
          }
        } catch (cleanupError) {
          console.error("Unable to clean up the product image.", cleanupError);
          cleanupMessage =
            " The uploaded image could not be removed; contact support if it remains unused.";
        }
      }

      setFormError(
        `${getErrorMessage(error, "Unable to save this product.")}${cleanupMessage}`
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading && !project) {
    return (
      <>
        <Header />
        <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
          Loading student products...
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
            <Package className="mx-auto mb-4 text-blue-400" size={30} />
            <h1 className="text-lg font-semibold text-white">
              {loadError ? "Unable to load products" : "Products unavailable"}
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
      <main className="mx-auto w-full max-w-6xl space-y-5 px-3 py-5 pb-24 text-white sm:px-5 sm:py-7 sm:pb-24 lg:px-8">
        <Link
          href={backHref}
          className="group inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1424] px-3.5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-400/30 hover:text-white"
        >
          <ArrowLeft
            size={15}
            className="transition group-hover:-translate-x-0.5"
          />
          Back to student dashboard
        </Link>

        <section className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0b1424]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.18),transparent_55%)]" />
          <div className="absolute -right-20 -top-24 size-64 rounded-full bg-blue-500/[0.07] blur-3xl" />

          <div className="relative flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:p-6 lg:p-8">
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
              {student.index_number && (
                <span className="mb-2 inline-flex rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
                  {student.index_number}
                </span>
              )}
              <h1 className="break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {student.full_name}
              </h1>
              <p className="mt-2 max-w-xl text-xs leading-5 text-slate-400">
                Keep a clear record of items purchased for the student, including
                a photo for verification.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-white/[0.07] bg-black/20 px-4 py-3">
                <p className="text-[10px] text-slate-500">Recorded items</p>
                <p className="mt-1 text-sm font-bold text-white">
                  {products.length}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-400/[0.12] bg-emerald-500/[0.06] px-4 py-3">
                <p className="text-[10px] text-emerald-300/70">
                  Total recorded value
                </p>
                <p className="mt-1 text-sm font-bold text-emerald-200">
                  {formatCurrency(totalProductValue)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {savedMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-500/[0.06] px-4 py-3 text-xs text-emerald-200"
          >
            <Check size={15} />
            {savedMessage}
          </div>
        )}

        {isFormMounted &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              aria-hidden={!isFormOpen}
              className={`fixed inset-0 z-[1000] flex items-center justify-center bg-[#030712]/75 p-3 backdrop-blur-md transition-opacity duration-200 sm:p-5 ${
                isFormOpen
                  ? "opacity-100"
                  : "pointer-events-none opacity-0"
              }`}
              onClick={() => {
                if (!isSaving) closeForm();
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="product-form-title"
                onClick={(event) => event.stopPropagation()}
                className={`max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-blue-400/[0.14] bg-[#0b1424] p-4 shadow-[0_28px_100px_rgba(0,0,0,0.6)] transition-all duration-200 ease-out sm:max-h-[calc(100dvh-2.5rem)] sm:p-6 ${
                  isFormOpen
                    ? "translate-y-0 scale-100 opacity-100"
                    : "translate-y-3 scale-[0.98] opacity-0"
                }`}
              >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
                  New product · Step {formStep} of 2
                </p>
                <h2
                  id="product-form-title"
                  className="mt-2 text-lg font-semibold text-white"
                >
                  {formStep === 1
                    ? "Product details"
                    : "Add a verification photo"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {formStep === 1
                    ? "Enter the product name, price, and quantity."
                    : "Choose a clear photo of the purchased item."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                aria-label="Close product form"
                className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-400 transition hover:text-white disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 flex items-center gap-2">
              {[1, 2].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    formStep >= step ? "bg-blue-500" : "bg-white/[0.08]"
                  }`}
                />
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-5">
              {formStep === 1 ? (
                <div className="space-y-4">
                  <label className="space-y-2 text-xs font-medium text-slate-300">
                    Product name
                    <input
                      autoComplete="off"
                      maxLength={100}
                      required
                      value={draft.name}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      placeholder="e.g. Mathematics textbook"
                      className="w-full rounded-xl border border-white/[0.08] bg-[#060d18] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </label>

                  <label className="space-y-2 text-xs font-medium text-slate-300">
                    Unit price (GHS)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={draft.price}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          price: event.target.value,
                        }))
                      }
                      placeholder="0.00"
                      className="w-full rounded-xl border border-white/[0.08] bg-[#060d18] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </label>

                  <label className="space-y-2 text-xs font-medium text-slate-300">
                    Quantity
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={draft.quantity}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          quantity: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-white/[0.08] bg-[#060d18] px-3.5 py-3 text-sm text-white outline-none transition focus:border-blue-400/40 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-4">
                  <label
                    onDragEnter={handleImageDragOver}
                    onDragOver={handleImageDragOver}
                    onDragLeave={handleImageDragLeave}
                    onDrop={handleImageDrop}
                    className={`group flex min-h-64 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed p-4 text-center transition ${
                      isDraggingImage
                        ? "border-blue-300/70 bg-blue-500/[0.12]"
                        : "border-white/[0.12] bg-[#060d18] hover:border-blue-400/40 hover:bg-[#080f1c]"
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                    {imageFile && imagePreview ? (
                      <div className="flex w-full flex-col items-center gap-3">
                        <img
                          src={imagePreview}
                          alt="Selected product"
                          className="max-h-64 w-full rounded-xl object-contain"
                        />
                        <span className="text-xs font-medium text-slate-300">
                          {isDraggingImage
                            ? "Drop to replace this photo"
                            : "Photo selected · click or drop to change"}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <div className="flex size-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-400 transition group-hover:text-blue-300">
                          <ImagePlus size={20} />
                        </div>
                        <span className="mt-4 text-sm font-semibold text-slate-200">
                          {isDraggingImage
                            ? "Drop the photo to upload"
                            : "Upload or drop item photo"}
                        </span>
                        <span className="mt-2 text-xs text-slate-500">
                          JPG, PNG, or WebP · up to 10 MB
                        </span>
                      </div>
                    )}
                  </label>
                </div>
              )}

              {formError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-red-400/15 bg-red-500/[0.06] px-3.5 py-3 text-xs text-red-300"
                >
                  {formError}
                </p>
              )}

              <div className="mt-5 flex flex-wrap justify-between gap-3 border-t border-white/[0.06] pt-4">
                {formStep === 2 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setFormStep(1);
                    }}
                    disabled={isSaving}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    <ChevronLeft size={15} />
                    Back to details
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeForm}
                    className="inline-flex min-h-10 items-center rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSaving || (formStep === 2 && !imageFile)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Saving...
                    </>
                  ) : formStep === 1 ? (
                    <>
                      Add photo
                      <ChevronRight size={15} />
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      Save product
                    </>
                  )}
                </button>
              </div>
            </form>
              </section>
            </div>,
            document.body
          )}

        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Recorded products
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Product details and photos for purchase verification.
              </p>
            </div>
            <span className="shrink-0 text-[10px] text-slate-500">
              {products.length} {products.length === 1 ? "item" : "items"}
            </span>
          </div>

          {products.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const quantity = Number(product.quantity || 0);
                const unitPrice = Number(product.price || 0);

                return (
                  <article
                    key={product.id}
                    className="overflow-hidden rounded-[22px] border border-white/[0.07] bg-[#0b1424] shadow-[0_12px_40px_rgba(0,0,0,0.12)] transition-colors hover:border-blue-400/[0.16]"
                  >
                    <div className="relative aspect-square bg-[#060d18]">
                      {product.product_image ? (
                        <button
                          type="button"
                          onClick={() => setExpandedProduct(product)}
                          aria-label={`View larger photo of ${product.name}`}
                          className="group size-full cursor-zoom-in"
                        >
                          <img
                            src={product.product_image}
                            alt={product.name}
                            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/20 group-hover:opacity-100">
                            <span className="rounded-full border border-white/20 bg-black/50 px-3 py-1.5 text-[10px] font-medium">
                              View photo
                            </span>
                          </span>
                        </button>
                      ) : (
                        <div className="flex size-full items-center justify-center text-slate-600">
                          <Package size={32} />
                        </div>
                      )}
                      <span className="absolute right-3 top-3 rounded-full border border-white/10 bg-[#060d18]/80 px-2.5 py-1 text-[10px] font-medium text-slate-200 backdrop-blur">
                        Qty {quantity}
                      </span>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-slate-100">
                            {product.name}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-lg border border-emerald-400/[0.12] bg-emerald-500/[0.06] px-2 py-1 text-[10px] font-semibold text-emerald-200">
                          {formatCurrency(unitPrice)}
                        </span>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                        <span className="text-[10px] text-slate-500">
                          Added {formatDate(product.created_at)}
                        </span>
                        <span className="text-[10px] font-medium text-slate-300">
                          Total {formatCurrency(unitPrice * quantity)}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-[24px] border border-white/[0.07] bg-[#0b1424] px-6 py-10 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl border border-blue-400/[0.12] bg-blue-500/[0.08] text-blue-300">
                <ShoppingBag size={22} />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-200">
                No products recorded yet
              </h3>
              <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
                Record an item with its details and a photo so it can be checked
                later.
              </p>
            </div>
          )}
        </section>
      </main>

      <button
        type="button"
        onClick={openForm}
        aria-label="Add product"
        title="Add product"
        className="fixed bottom-5 right-5 z-50 flex size-14 items-center justify-center rounded-full border border-blue-300/20 bg-blue-600 text-white shadow-[0_12px_35px_rgba(37,99,235,0.4)] transition hover:scale-105 hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:bottom-7 sm:right-7 sm:size-16"
      >
        <Plus size={24} />
      </button>

      {expandedProduct &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Product photo"
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-4"
            onClick={() => setExpandedProduct(null)}
          >
            <button
              type="button"
              onClick={() => setExpandedProduct(null)}
              aria-label="Close enlarged photo"
              className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white transition hover:bg-black/70 sm:right-5 sm:top-5"
            >
              <X size={18} />
            </button>
            <div
              className="flex max-h-[100dvh] w-full max-w-6xl flex-col items-center gap-2 sm:gap-3"
              onClick={(event) => event.stopPropagation()}
            >
              <img
                src={expandedProduct.product_image}
                alt={expandedProduct.name}
                className="max-h-[calc(100dvh-5rem)] max-w-[calc(100vw-1rem)] rounded-xl object-contain sm:max-h-[82dvh] sm:max-w-full"
              />
              <p className="max-w-full truncate text-center text-sm font-medium text-white">
                {expandedProduct.name}
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function StudentProductsFallback() {
  return (
    <>
      <Header />
      <main className="flex min-h-[60vh] items-center justify-center bg-[#060d18] px-4 text-sm text-slate-400">
        Loading student products...
      </main>
    </>
  );
}

export default function StudentProductsPage() {
  return (
    <Suspense fallback={<StudentProductsFallback />}>
      <StudentProductsContent />
    </Suspense>
  );
}
