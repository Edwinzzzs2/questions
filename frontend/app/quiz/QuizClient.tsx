"use client";

import { useSearchParams } from "next/navigation";
import { QuizPage } from "@/features/practice/components/QuizPage";

export default function QuizClient() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  const isWrongBook = searchParams.get("isWrongBook") === "1";
  const initialIndex = parseInt(searchParams.get("initialIndex") || "0", 10);

  if (!sessionId) return <div className="p-4">参数错误，缺少 sessionId</div>;

  return (
    <QuizPage
      sessionId={sessionId}
      isWrongBook={isWrongBook}
      isCustom={searchParams.get("mode") === "custom"}
      initialIndex={initialIndex}
    />
  );
}
