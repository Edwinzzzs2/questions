import { apiFetch } from "@/features/shared/api";

export interface StatsOverview {
  bank_count: number;
  answered_count: number;
  correct_count: number;
  accuracy: number;
  streak_days: number;
  wrong_count: number;
  review_queue_count: number;
  total_questions: number;
}

export async function fetchStatsOverview(userId: string): Promise<StatsOverview> {
  return apiFetch<StatsOverview>(`/stats/overview?user_id=${userId}`);
}
