import { Suspense } from "react";
import FindPage from "@/components/students/FindPage";
import Loading from "@/components/Loading";

export default function FindStudentRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <FindPage />
    </Suspense>
  );
}
