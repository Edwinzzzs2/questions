import { apiFetch } from "@/features/shared/api";
import { Question } from "@/features/practice/api";

export interface WrongBookItem {
  id: string;
  question_id: string;
  type: string;
  content: string;
  options: string[];
  answer: string;
  analysis: string;
  wrong_count: number;
  last_wrong_at: string;
}

export interface WrongBookListResponse {
  total: number;
  items: WrongBookItem[];
}

export interface WrongBookProgress {
  has_progress: boolean;
  current_index?: number;
  question_ids?: string[];
  filter_type?: string;
  updated_at?: string;
}

export async function fetchWrongBook(
  userId: string,
  type?: string
): Promise<WrongBookListResponse> {
  const query = type && type !== "all" ? `&type=${type}` : "";
  return apiFetch<WrongBookListResponse>(`/wrong-book?user_id=${userId}${query}`);
}

export async function markMastered(userId: string, questionId: string): Promise<void> {
  await apiFetch("/wrong-book/master", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, question_id: questionId }),
  });
}

export async function getProgress(
  userId: string,
  progressType: "wrong_book_memory" | "wrong_book_practice" | "short_answer_review"
): Promise<WrongBookProgress> {
  return apiFetch<WrongBookProgress>(
    `/wrong-book/progress?user_id=${userId}&progress_type=${progressType}`
  );
}

export async function saveProgress(
  userId: string,
  progressType: "wrong_book_memory" | "wrong_book_practice" | "short_answer_review",
  currentIndex: number,
  questionIds?: string[],
  filterType?: string
): Promise<void> {
  await apiFetch("/wrong-book/save-progress", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      progress_type: progressType,
      current_index: currentIndex,
      question_ids: questionIds,
      filter_type: filterType,
    }),
  });
}

export async function startWrongPractice(
  userId: string,
  type?: string,
  count?: number
): Promise<{ session_id: string; questions: Question[]; total: number }> {
  return apiFetch("/wrong-book/start-practice", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      type: type === "all" ? undefined : type,
      count,
    }),
  });
}
