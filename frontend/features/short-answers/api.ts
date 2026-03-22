import { apiFetch } from "@/features/shared/api";
import { Question } from "@/features/practice/api";

export async function fetchShortAnswers(): Promise<Question[]> {
  return apiFetch<Question[]>("/short-answers");
}
