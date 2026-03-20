import { Suspense } from "react";
import QuizClient from "./QuizClient";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-4 text-center">Loading...</div>}>
      <QuizClient />
    </Suspense>
  );
}
