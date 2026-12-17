import { apiFetch } from "@/features/shared/api";

export interface QuestionBank {
  id: string;
  name: string;
  total_questions: number;
  updated_at: string | null;
}

export interface BankQuestion {
  id: string;
  type: string;
  content: string;
  options: string[];
  answer: string;
  analysis: string;
}

export function fetchQuestionBanks() {
  return apiFetch<QuestionBank[]>("/question-banks");
}

export function fetchBankQuestions(bankId: string) {
  return apiFetch<BankQuestion[]>(`/question-banks/${bankId}/questions`);
}

export function deleteBankQuestion(bankId: string, questionId: string) {
  return apiFetch<{ success: boolean }>(`/question-banks/${bankId}/questions/${questionId}`, {
    method: "DELETE",
  });
}
