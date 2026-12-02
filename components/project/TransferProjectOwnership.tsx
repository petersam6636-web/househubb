"use client";

import { useState } from "react";
import {
  ArrowRightLeft,
  LoaderCircle,
  ShieldAlert,
  X,
} from "lucide-react";

import { getErrorMessage } from "@/lib/errorMessage";
import { isProjectManager } from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";

type TransferProjectOwnershipProps = {
  projectId: string;
  projectTitle: string;
  ownerId: string;
  authenticatedId: string | null;
  onTransferred: () => void;
};

export default function TransferProjectOwnership({
  projectId,
  projectTitle,
  ownerId,
  authenticatedId,
  onTransferred,
}: TransferProjectOwnershipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [eligibleAccounts, setEligibleAccounts] = useState<string[]>([]);
  const [targetUserId, setTargetUserId] = useState("");
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function openTransferDialog() {
    setIsOpen(true);
    setErrorMessage(null);

    if (!authenticatedId) {
      setErrorMessage("Sign in to manage this project.");
      return;
    }

    setIsLoadingAccounts(true);
    try {
      const canManage = await isProjectManager(authenticatedId, ownerId);
      if (!canManage) {
        throw new Error("You no longer have permission to manage this project.");
      }

      const { data, error } = await supabase
        .from("link_user")
        .select("user_id")
        .eq("link_user_id", ownerId)
        .eq("block", false);

      if (error) throw error;

      const accounts: string[] = [];
      for (const link of data ?? []) {
        const linkedUserId = link.user_id;
        if (
          typeof linkedUserId === "string" &&
          linkedUserId !== ownerId
        ) {
          accounts.push(linkedUserId);
        }
      }

      const uniqueAccounts = [...new Set(accounts)];
      setEligibleAccounts(uniqueAccounts);
      setTargetUserId(
        uniqueAccounts.includes(authenticatedId)
          ? authenticatedId
          : uniqueAccounts[0] ?? ""
      );
    } catch (error) {
      console.error("Unable to load project ownership transfer options.", error);
      setErrorMessage(
        getErrorMessage(
          error,
          "Unable to load accounts that can receive this project."
        )
      );
    } finally {
      setIsLoadingAccounts(false);
    }
  }

  async function transferOwnership() {
    if (!authenticatedId || !targetUserId || isTransferring) return;

    setIsTransferring(true);
    setErrorMessage(null);

    try {
      const canManage = await isProjectManager(authenticatedId, ownerId);
      if (!canManage) {
        throw new Error("You no longer have permission to manage this project.");
      }

      const { data: currentLinks, error: linksError } = await supabase
        .from("link_user")
        .select("user_id")
        .eq("link_user_id", ownerId)
        .eq("block", false);

      if (linksError) throw linksError;
      if (
        !currentLinks?.some((link) => link.user_id === targetUserId) ||
        targetUserId === ownerId
      ) {
        throw new Error(
          "The selected account is no longer linked to this project owner."
        );
      }

      const { data, error } = await supabase
        .from("projects")
        .update({ user_id: targetUserId })
        .eq("id", projectId)
        .eq("user_id", ownerId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error(
          "The project could not be transferred. Check your account access and database permissions."
        );
      }

      setIsOpen(false);
      onTransferred();
    } catch (error) {
      console.error("Unable to transfer project ownership.", error);
      setErrorMessage(
        getErrorMessage(error, "Unable to transfer project ownership.")
      );
    } finally {
      setIsTransferring(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void openTransferDialog()}
        className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300/15 bg-amber-400/[0.05] px-3.5 text-xs font-semibold text-amber-100 transition hover:border-amber-300/30 hover:bg-amber-400/[0.09]"
      >
        <ArrowRightLeft size={15} />
        Transfer ownership
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isTransferring) {
              setIsOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-project-title"
            className="w-full max-w-md rounded-[26px] border border-white/[0.09] bg-[#0B1424] p-5 text-white shadow-[0_28px_90px_rgba(0,0,0,0.65)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/15 bg-amber-400/[0.06] text-amber-200">
                  <ArrowRightLeft size={17} />
                </span>
                <div>
                  <h2
                    id="transfer-project-title"
                    className="text-sm font-semibold"
                  >
                    Transfer project ownership
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {projectTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isTransferring}
                aria-label="Close transfer dialog"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-300/15 bg-amber-400/[0.05] p-3 text-[11px] leading-5 text-amber-100/80">
              <ShieldAlert size={15} className="mt-0.5 shrink-0" />
              The selected account becomes the project owner. Other accounts
              linked to the current owner may lose access to this project.
            </div>

            {isLoadingAccounts ? (
              <div className="flex min-h-20 items-center justify-center text-xs text-slate-400">
                <LoaderCircle
                  size={16}
                  className="mr-2 animate-spin text-blue-300"
                />
                Loading linked accounts...
              </div>
            ) : eligibleAccounts.length > 0 ? (
              <label className="mt-5 block text-xs font-medium text-slate-300">
                New project owner
                <select
                  value={targetUserId}
                  onChange={(event) => setTargetUserId(event.target.value)}
                  disabled={isTransferring}
                  className="mt-2 h-11 w-full rounded-xl border border-white/[0.08] bg-[#080E19] px-3 text-sm text-white outline-none transition focus:border-blue-400/40 disabled:opacity-60"
                >
                  {eligibleAccounts.map((accountId) => (
                    <option key={accountId} value={accountId}>
                      {accountId === authenticatedId
                        ? "Your account"
                        : `Linked account · ${accountId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs leading-5 text-slate-400">
                No other active linked account can receive this project. Link
                an account first, then try again.
              </p>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-rose-300/15 bg-rose-400/[0.06] px-3.5 py-3 text-xs leading-5 text-rose-200"
              >
                {errorMessage}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isTransferring}
                className="min-h-10 rounded-xl border border-white/[0.08] px-4 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void transferOwnership()}
                disabled={
                  isLoadingAccounts ||
                  isTransferring ||
                  !targetUserId ||
                  eligibleAccounts.length === 0
                }
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isTransferring && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                Transfer project
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
