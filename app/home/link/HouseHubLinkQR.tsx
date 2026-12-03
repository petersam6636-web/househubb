"use client";

import { useMemo } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Link2, ShieldCheck } from "lucide-react";

type HouseHubLinkQRProps = {
  userId: string | null;
};

export default function HouseHubLinkQR({
  userId,
}: HouseHubLinkQRProps) {
  const linkUrl = useMemo(() => {
    if (!userId || typeof window === "undefined") return "";

    return new URL(
      `/home/link/${encodeURIComponent(userId)}`,
      window.location.origin
    ).toString();
  }, [userId]);

  if (!userId || !linkUrl) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-3xl border border-blue-500/10 bg-gradient-to-br from-[#101B2D] to-[#0B1220] p-5">
        <p className="text-sm text-slate-400">
          Preparing your personal QR code...
        </p>
      </div>
    );
  }

  return (
    <section className="flex w-full items-center justify-center p-2 sm:p-3">
      <div className="relative w-full max-w-sm overflow-hidden rounded-[24px] border border-blue-400/15 bg-gradient-to-br from-[#101B2D] to-[#0B1220] p-4 shadow-[0_20px_80px_rgba(0,0,0,0.35)] sm:p-5">
        <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative flex flex-col items-center text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-blue-400">
            <Link2 size={20} />
          </div>

          <h2 className="text-lg font-semibold tracking-tight text-white">
            Link with HouseHub
          </h2>

          <p className="mt-1.5 max-w-[230px] text-xs leading-5 text-slate-400">
            Scan this code to connect with this HouseHub account.
          </p>

          <div className="mt-5 rounded-[22px] bg-white p-3 shadow-[0_0_35px_rgba(59,130,246,0.12)]">
            <QRCodeSVG
              value={linkUrl}
              size={160}
              level="H"
              bgColor="#ffffff"
              fgColor="#07111f"
              marginSize={1}
              title="HouseHub account linking QR code"
            />
          </div>

          <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck size={14} className="text-blue-400" />
            <span>Secure account link</span>
          </div>

        </div>
      </div>
    </section>
  );
}
