import { Suspense } from "react";
import Loading from "@/components/Loading";
import SharedStudentResults from "@/components/students/SharedStudentResults";

export default function SharedStudentResultsRoute() {
  return (
    <Suspense
      fallback={<Loading />}
    >
      <SharedStudentResults />
    </Suspense>
  );
}
