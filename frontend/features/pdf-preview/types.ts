export type PreviewStats = {
  page_count: number;
  processed_start_page: number;
  processed_end_page: number;
  processed_page_count: number;
  total_chars: number;
  avg_chars_per_page: number;
  max_chars_per_page: number;
  empty_pages: number;
};

export type SamplePage = {
  page: number;
  chars: number;
  preview: string;
};

export type OcrTextPage = {
  page: number;
  text: string;
  used_ocr?: boolean;
  error?: string;
};

export type CandidateQuestion = {
  question_no?: string;
  type?: string;
  question: string;
  options: string[];
  answer: string;
  analysis: string;
};

export type ExtractionInfo = {
  mode: "rule" | "deepseek";
  native_text_pages: number;
  ocr_used_pages: number;
  ocr_failed_pages?: number;
  ocr_available: boolean;
  ocr_error: string;
  ocr_runtime_error?: string;
  ai_model: string;
  ai_image_pages: number;
};

export type QuestionSummary = {
  single_choice: number;
  multiple_choice: number;
  true_false: number;
  short_answer: number;
  unknown: number;
  total: number;
};

export type PreviewResponse = {
  preview_id: string;
  file_id?: string;
  filename: string;
  saved_size: number;
  created_at: string;
  stats: PreviewStats;
  extraction: ExtractionInfo;
  question_summary: QuestionSummary;
  grouped_questions: Record<string, CandidateQuestion[]>;
  samples: SamplePage[];
  candidate_questions: CandidateQuestion[];
  ocr_texts?: OcrTextPage[];
};

export interface ImportResponse {
  import_id: string;
  filename: string;
  question_count: number;
  bank_id: string;
  reused_bank: boolean;
  skipped_question_count: number;
  total_question_count: number;
}

export type OcrStatusResponse = {
  available: boolean;
  error: string;
  packages: {
    rapidocr_onnxruntime: string;
    onnxruntime: string;
    numpy: string;
  };
};
