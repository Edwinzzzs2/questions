import { apiFetch } from "@/features/shared/api";

export interface Question {
  id: string;
  type: string;
  content: string;
  options: string[];
  bank_id: string;
  answer?: string;
  analysis?: string;
}

export interface PracticeStartResponse {
  session_id: string;
  questions: Question[];
  total: number;
}

export interface PracticeQuestionCounts {
  single_choice: number;
  multiple_choice: number;
  short_answer: number;
}

export interface SubmitAnswerResponse {
  is_correct: boolean;
  correct_answer: string;
  analysis: string;
  user_answer: string;
}

export interface FinishSessionResponse {
  session_id: string;
  total_questions: number;
  correct_count: number;
  finished_at: string;
}

export async function startPractice(
  userId: string,
  count: number,
  questionCounts?: PracticeQuestionCounts
): Promise<PracticeStartResponse> {
  return await apiFetch<PracticeStartResponse>("/practice/start", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      count,
      question_counts: questionCounts,
    }),
  });
}

export async function submitAnswer(
  userId: string,
  sessionId: string,
  questionId: string,
  userAnswer: string
): Promise<SubmitAnswerResponse> {
  return await apiFetch<SubmitAnswerResponse>("/practice/submit", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      session_id: sessionId,
      question_id: questionId,
      user_answer: userAnswer,
    }),
  });
}

export async function finishSession(
  sessionId: string
): Promise<FinishSessionResponse> {
  return await apiFetch<FinishSessionResponse>("/practice/finish", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId }),
  });
}
