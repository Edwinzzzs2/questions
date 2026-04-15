import { apiFetch } from "@/features/shared/api";

export interface ReviewQueueItem {
  id: string;
  question_id: string;
  type: string;
  content: string;
  options: string[];
  answer: string;
  analysis: string;
  bank_id: string;
  created_at: string;
  wrong_count: number;
  in_wrong_book: boolean;
}

export interface ReviewQueueResponse {
  total: number;
  items: ReviewQueueItem[];
}

export async function fetchReviewQueue(userId: string): Promise<ReviewQueueResponse> {
  return apiFetch<ReviewQueueResponse>(`/review-queue?user_id=${userId}`);
}

export async function addToReviewQueue(
  userId: string,
  questionId: string
): Promise<{ success: boolean; already_exists: boolean }> {
  return apiFetch("/review-queue/add", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      question_id: questionId,
    }),
  });
}

export async function removeFromReviewQueue(userId: string, questionId: string): Promise<void> {
  await apiFetch("/review-queue/remove", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      question_id: questionId,
    }),
  });
}

export async function deleteAllReviewQueueQuestions(
  userId: string
): Promise<{ success: boolean; deleted_count: number }> {
  return apiFetch("/review-queue/delete-all", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
    }),
  });
}
