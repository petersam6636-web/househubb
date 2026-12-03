"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Header from "@/components/Header";
import LinkPasswordPrompt from "@/components/LinkPasswordPrompt";
import { getErrorMessage } from "@/lib/errorMessage";
import { isProjectManager } from "@/lib/projectService";

const HouseHubLinkQR = dynamic(() => import("./HouseHubLinkQR"), {
  ssr: false,
});

export default function LinkPageContent() {
  const searchParams = useSearchParams();
  const userId = searchParams.get("id");
  const [authorizedUserId, setAuthorizedUserId] = useState<string | null>(null);
  const [canViewQR, setCanViewQR] = useState(false);
  const [isCheckingAccess, setIsCheckingAccess] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const validUserId =
    userId !== null &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      userId
    );

  useEffect(() => {
    let active = true;

    async function checkQRAccess() {
      if (!validUserId || !userId || !authorizedUserId) {
        setCanViewQR(false);
        setIsCheckingAccess(false);
        setAccessError(null);
        return;
      }

      setIsCheckingAccess(true);
      setAccessError(null);

      try {
        const allowed = await isProjectManager(authorizedUserId, userId);
        if (!active) return;
        setCanViewQR(allowed);
        if (!allowed) {
          setAccessError(
            "Your account is not authorized to manage links for this account."
          );
        }
      } catch (error) {
        if (!active) return;
        console.error("Unable to verify link QR permissions.", error);
        setAccessError(
          getErrorMessage(error, "Unable to verify link permissions.")
        );
      } finally {
        if (active) setIsCheckingAccess(false);
      }
    }

    void checkQRAccess();
    return () => {
      active = false;
    };
  }, [authorizedUserId, userId, validUserId]);

  return (
    <>
      <Header />
      <main className="flex min-h-[calc(100dvh-72px)] items-center justify-center overflow-hidden bg-[#0B1220] px-3 py-4 text-white sm:px-6">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/home/settings"
            className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft size={15} />
            Back to settings
          </Link>
          <div className="flex w-full items-center justify-center rounded-[28px] border border-white/[0.06] bg-gradient-to-br from-[#101B2D] to-[#0B1220] p-2 sm:p-4">
            {canViewQR && userId ? (
              <HouseHubLinkQR userId={userId} />
            ) : validUserId ? (
              <div
                role={accessError ? "alert" : undefined}
                className="flex min-h-80 w-full items-center justify-center px-6 text-center text-sm text-slate-400"
              >
                {accessError ??
                  (isCheckingAccess
                    ? "Verifying access to this account..."
                    : authorizedUserId
                      ? "This account cannot manage links for the selected account."
                      : "Verify your link password to view the QR code.")}
              </div>
            ) : (
              <div className="flex min-h-80 w-full items-center justify-center px-6 text-center text-sm text-slate-400">
                Your QR code is unavailable. Open Links from your account
                settings.
              </div>
            )}
          </div>
        </div>
      </main>
      {validUserId && userId && !authorizedUserId && (
        <LinkPasswordPrompt
          returnTo={`/home/link?id=${encodeURIComponent(userId)}`}
          backHref="/home/settings"
          onAuthorized={setAuthorizedUserId}
        />
      )}
    </>
  );
}
