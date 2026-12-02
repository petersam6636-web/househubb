import { Suspense } from "react";
import LinkPageContent from "./LinkPageContent";

export default function LinkPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#05070D] px-4 text-sm text-slate-400">
          Loading link code...
        </main>
      }
    >
      <LinkPageContent />
    </Suspense>
  );
}
