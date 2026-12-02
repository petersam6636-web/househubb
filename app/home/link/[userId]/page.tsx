import Header from "@/components/Header";
import { Suspense } from "react";
import LinkAnimationFlow from "./LinkAnimationFlow";

type LinkAnimationPageProps = {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ id?: string | string[] }>;
};

export default function LinkAnimationPage({
  params,
  searchParams,
}: LinkAnimationPageProps) {
  return (
    <>
      <Header />
      <Suspense
        fallback={
          <main
            aria-label="Account linking animation"
            className="min-h-[calc(100dvh-72px)] bg-[#05070D]"
          />
        }
      >
        <LinkAnimationContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function LinkAnimationContent({
  params,
  searchParams,
}: LinkAnimationPageProps) {
  const [{ userId: routeUserId }, { id: queryUserId }] = await Promise.all([
    params,
    searchParams,
  ]);
  const userId =
    routeUserId === "anmate" && typeof queryUserId === "string"
      ? queryUserId
      : routeUserId;

  return <LinkAnimationFlow userId={userId} />;
}
