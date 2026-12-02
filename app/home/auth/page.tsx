import { Suspense } from "react";
import AuthEntryButton from "@/components/AuthEntryButton";
import { getSafeAuthReturnPath } from "@/lib/authRedirect";

type AuthOptionsPageProps = {
  searchParams: Promise<{
    next?: string | string[];
  }>;
};

export default async function AuthOptionsPage({
  searchParams,
}: AuthOptionsPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#05070D]">
          <p className="text-sm text-slate-400">Loading sign-in options...</p>
        </main>
      }
    >
      <AuthOptionsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AuthOptionsContent({
  searchParams,
}: AuthOptionsPageProps) {
  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? null : params.next ?? null;
  const returnTo = getSafeAuthReturnPath(nextPath) ?? undefined;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#05070D]">
      <AuthEntryButton
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-500"
        ariaLabel="Open sign-in options"
        returnTo={returnTo}
        autoOpen
      >
        Sign in to continue
      </AuthEntryButton>
    </main>
  );
}
