"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Link2,
  LoaderCircle,
  MoreHorizontal,
  Shield,
  ShieldOff,
  Trash2,
  UsersRound,
} from "lucide-react";
import Header from "@/components/Header";
import LinkPasswordPrompt from "@/components/LinkPasswordPrompt";
import { getErrorMessage } from "@/lib/errorMessage";
import { getProjectOwnerIds } from "@/lib/projectService";
import { supabase } from "@/lib/supabase-client";
import type { LinkUser } from "@/types";

function getLinkKey(link: LinkUser) {
  return `${link.user_id}:${link.link_user_id}`;
}

function formatCreatedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : `Linked ${date.toLocaleDateString()}`;
}

export default function LinkUserPage() {
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [links, setLinks] = useState<LinkUser[]>([]);
  const [managedOwnerIds, setManagedOwnerIds] = useState<string[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LinkUser | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadLinks() {
      if (!verifiedUserId) {
        setLinks([]);
        setManagedOwnerIds([]);
        setSelectedOwnerId(null);
        setIsLoading(false);
        setLoadError(null);
        return;
      }

      setIsLoading(true);
      setLoadError(null);
      const ownerIds = await getProjectOwnerIds(verifiedUserId);
      const { data, error } = await supabase
        .from("link_user")
        .select("user_id, link_user_id, block, created_at")
        .in("link_user_id", ownerIds)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        setLoadError(
          getErrorMessage(error, "Unable to load your linked accounts.")
        );
        setIsLoading(false);
        return;
      }

      setLinks((data ?? []) as LinkUser[]);
      setManagedOwnerIds(ownerIds);
      setSelectedOwnerId((current) =>
        current && ownerIds.includes(current) ? current : ownerIds[0] ?? null
      );
      setIsLoading(false);
    }

    void loadLinks().catch((error: unknown) => {
      if (cancelled) return;
      setLoadError(
        getErrorMessage(error, "Unable to load your linked accounts.")
      );
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, verifiedUserId]);

  async function updateBlock(link: LinkUser) {
    if (!verifiedUserId) return;

    const key = getLinkKey(link);
    setPendingKey(key);
    setActionError(null);
    setOpenMenu(null);

    try {
      const { data, error } = await supabase
        .from("link_user")
        .update({ block: !link.block })
        .eq("user_id", link.user_id)
        .eq("link_user_id", link.link_user_id)
        .select("user_id")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("This linked account could not be updated.");
      }

      setReloadKey((current) => current + 1);
    } catch (error) {
      setActionError(
        getErrorMessage(error, "Unable to update this linked account.")
      );
    } finally {
      setPendingKey(null);
    }
  }

  async function deleteLink() {
    if (!verifiedUserId || !deleteTarget) return;

    const key = getLinkKey(deleteTarget);
    setPendingKey(key);
    setActionError(null);

    try {
      const { data, error } = await supabase
        .from("link_user")
        .delete()
        .eq("user_id", deleteTarget.user_id)
        .eq("link_user_id", deleteTarget.link_user_id)
        .select("user_id")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("This linked account could not be removed.");
      }

      setDeleteTarget(null);
      setReloadKey((current) => current + 1);
    } catch (error) {
      setActionError(
        getErrorMessage(error, "Unable to remove this linked account.")
      );
    } finally {
      setPendingKey(null);
    }
  }

  const activeOwnerId =
    selectedOwnerId && managedOwnerIds.includes(selectedOwnerId)
      ? selectedOwnerId
      : verifiedUserId;
  const visibleLinks = links.filter(
    (link) => link.link_user_id === activeOwnerId
  );
  const qrHref = activeOwnerId
    ? `/home/link?id=${encodeURIComponent(activeOwnerId)}`
    : "/home/link";

  return (
    <>
      <Header />
      <main className="min-h-[calc(100dvh-72px)] bg-[#0B1220] px-4 py-7 text-white sm:px-6 sm:py-10">
        <div className="mx-auto w-full max-w-4xl">
          <Link
            href="/home/settings"
            className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={15} />
            Back to settings
          </Link>

          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-blue-300/15 bg-blue-500/[0.08] text-blue-200">
              <UsersRound size={20} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">
                Account access
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                Linked accounts
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Review who can see your projects. Block access temporarily or
                remove a link whenever you need to.
              </p>
            </div>
          </div>

          {actionError && (
            <p
              role="alert"
              className="mt-6 flex items-start gap-2 rounded-2xl border border-rose-300/15 bg-rose-400/[0.06] px-4 py-3 text-xs leading-5 text-rose-200"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {actionError}
            </p>
          )}

          <section className="mt-7 rounded-[26px] border border-white/[0.07] bg-gradient-to-br from-[#101B2D] to-[#0B1220] p-4 shadow-[0_20px_65px_rgba(0,0,0,0.2)] sm:p-6">
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Linked account access
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {visibleLinks.length}{" "}
                  {visibleLinks.length === 1 ? "account" : "accounts"} in this
                  access group
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {managedOwnerIds.length > 1 && (
                  <select
                    aria-label="Select linked account access group"
                    value={activeOwnerId ?? ""}
                    onChange={(event) =>
                      setSelectedOwnerId(event.target.value || null)
                    }
                    className="h-10 min-w-0 rounded-xl border border-white/[0.08] bg-[#080f1c] px-3 text-xs text-slate-200 outline-none focus:border-blue-400/30 sm:max-w-56"
                  >
                    {managedOwnerIds.map((ownerId) => (
                      <option key={ownerId} value={ownerId}>
                        {ownerId === verifiedUserId
                          ? "Your account"
                          : `Shared account · ${ownerId.slice(0, 8)}`}
                      </option>
                    ))}
                  </select>
                )}
                <Link
                  href={qrHref}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-300/15 bg-blue-500/[0.08] px-3 text-xs font-semibold text-blue-100 transition hover:bg-blue-500/[0.14]"
                >
                  <Link2 size={15} />
                  Share access
                </Link>
              </div>
            </div>

            {isLoading ? (
              <div className="flex min-h-44 items-center justify-center gap-2 text-sm text-slate-400">
                <LoaderCircle size={18} className="animate-spin" />
                Loading linked accounts...
              </div>
            ) : loadError ? (
              <div className="flex min-h-44 flex-col items-center justify-center text-center">
                <AlertCircle size={21} className="text-rose-300" />
                <p className="mt-3 max-w-md text-sm text-rose-200">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => setReloadKey((current) => current + 1)}
                  className="mt-4 min-h-10 rounded-xl border border-white/10 px-4 text-xs font-semibold text-white transition hover:bg-white/[0.06]"
                >
                  Try again
                </button>
              </div>
            ) : visibleLinks.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.09] px-5 text-center">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-blue-500/[0.08] text-blue-200">
                  <UsersRound size={19} />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-white">
                  No linked accounts yet
                </h3>
                <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
                  Connected accounts for the selected access group will appear
                  here. You can block access or remove a link.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {visibleLinks.map((link) => {
                  const key = getLinkKey(link);
                  const isPending = pendingKey === key;

                  return (
                    <li
                      key={key}
                      className={`relative rounded-2xl border p-4 transition-colors sm:p-5 ${
                        link.block
                          ? "border-amber-300/20 bg-amber-400/[0.045]"
                          : "border-white/[0.07] bg-[#080f1c]"
                      }`}
                    >
                      <div className="absolute right-3 top-3">
                        <button
                          type="button"
                          aria-label={`Actions for linked account ${link.user_id}`}
                          aria-haspopup="menu"
                          aria-expanded={openMenu === key}
                          disabled={isPending}
                          onClick={() =>
                            setOpenMenu((current) => (current === key ? null : key))
                          }
                          className="flex size-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
                        >
                          {isPending ? (
                            <LoaderCircle size={17} className="animate-spin" />
                          ) : (
                            <MoreHorizontal size={19} />
                          )}
                        </button>
                        {openMenu === key && (
                          <div
                            role="menu"
                            className="absolute right-0 top-10 z-20 w-44 overflow-hidden rounded-xl border border-white/10 bg-[#111b2b] p-1.5 shadow-xl"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => void updateBlock(link)}
                              className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium transition ${
                                link.block
                                  ? "text-emerald-200 hover:bg-emerald-400/10"
                                  : "text-amber-200 hover:bg-amber-400/10"
                              }`}
                            >
                              {link.block ? (
                                <ShieldOff size={15} />
                              ) : (
                                <Shield size={15} />
                              )}
                              {link.block ? "Unblock access" : "Block access"}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenu(null);
                                setActionError(null);
                                setDeleteTarget(link);
                              }}
                              className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-medium text-rose-200 transition hover:bg-rose-400/10"
                            >
                              <Trash2 size={15} />
                              Remove link
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-start gap-3 pr-10">
                        <div
                          className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl ${
                            link.block
                              ? "bg-amber-400/10 text-amber-200"
                              : "bg-blue-500/[0.09] text-blue-200"
                          }`}
                        >
                          {link.block ? (
                            <ShieldOff size={17} />
                          ) : (
                            <CheckCircle2 size={17} />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-white">
                              Linked HouseHub account
                            </h3>
                            <span
                              className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                                link.block
                                  ? "bg-amber-300/10 text-amber-200"
                                  : "bg-emerald-300/10 text-emerald-200"
                              }`}
                            >
                              {link.block ? "Access blocked" : "Access active"}
                            </span>
                          </div>
                          <p className="mt-2 break-all font-mono text-[11px] leading-5 text-slate-400">
                            {link.user_id}
                          </p>
                          {link.link_user_id !== verifiedUserId && (
                            <p className="mt-1 text-[10px] text-blue-200/70">
                              Shared account · {link.link_user_id.slice(0, 8)}
                            </p>
                          )}
                          <p className="mt-1 text-[10px] text-slate-500">
                            {formatCreatedAt(link.created_at)}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              pendingKey !== getLinkKey(deleteTarget)
            ) {
              setDeleteTarget(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-link-title"
            className="w-full max-w-sm rounded-[24px] border border-white/10 bg-[#0B1424] p-6 text-white shadow-[0_28px_90px_rgba(0,0,0,0.65)]"
          >
            <div className="flex size-11 items-center justify-center rounded-2xl border border-rose-300/15 bg-rose-400/[0.08] text-rose-200">
              <Trash2 size={19} />
            </div>
            <h2 id="remove-link-title" className="mt-4 text-lg font-bold">
              Remove this linked account?
            </h2>
            <p className="mt-2 break-all text-xs leading-5 text-slate-400">
              This removes{" "}
              <span className="font-mono text-slate-300">
                {deleteTarget.user_id}
              </span>{" "}
              and prevents it from accessing projects connected through this
              link.
            </p>
            {actionError && (
              <p role="alert" className="mt-4 text-xs leading-5 text-rose-200">
                {actionError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={pendingKey === getLinkKey(deleteTarget)}
                onClick={() => setDeleteTarget(null)}
                className="min-h-10 rounded-xl border border-white/10 px-4 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.05] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pendingKey === getLinkKey(deleteTarget)}
                onClick={() => void deleteLink()}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-wait disabled:opacity-60"
              >
                {pendingKey === getLinkKey(deleteTarget) && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                Remove link
              </button>
            </div>
          </section>
        </div>
      )}
      {!verifiedUserId && (
        <LinkPasswordPrompt
          returnTo="/home/linkUser"
          backHref="/home/settings"
          onAuthorized={setVerifiedUserId}
        />
      )}
    </>
  );
}
