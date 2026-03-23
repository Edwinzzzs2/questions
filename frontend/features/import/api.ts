import { apiFetch } from "@/features/shared/api";

export interface PreviewPayload {
  preview_id: string;
  file_id: string;
  filename: string;
  saved_size: number;
  created_at: string;
  images: string[];
  candidate_questions: any[];
  extraction?: {
    mode?: "rule" | "deepseek";
    native_text_pages?: number;
    ocr_used_pages?: number;
    ocr_failed_pages?: number;
    ocr_available?: boolean;
    ocr_error?: string;
    ocr_runtime_error?: string;
    ai_model?: string;
    ai_image_pages?: number;
  };
  ocr_texts?: {
    page: number;
    text: string;
    used_ocr?: boolean;
    error?: string;
  }[];
}

export interface ConfirmImportResult {
  import_id: string;
  filename: string;
  question_count: number;
  bank_id: string;
  reused_bank: boolean;
  skipped_question_count: number;
  total_question_count: number;
}

export interface UploadedFile {
  file_id: string;
  filename: string;
  size: number;
  uploaded_at: string;
}

export async function fetchUploadedFiles(): Promise<UploadedFile[]> {
  const res = await apiFetch<{ files: UploadedFile[] }>("/uploaded-files");
  return res.files;
}

export async function uploadPdfPreview(
  file: File | null,
  fileId: string | null,
  startPage: number | null,
  endPage: number | null,
  extractionMode: string,
  deepseekApiKey: string | null
): Promise<PreviewPayload> {
  const formData = new FormData();
  if (file) {
    formData.append("file", file);
  } else {
    // REQUIRED workaround: Next.js proxy throws ECONNRESET if FormData lacks Blob/File
    formData.append("dummy", new Blob([""], { type: "text/plain" }), "dummy.txt");
  }

  if (fileId) formData.append("file_id", fileId);
  if (startPage) formData.append("start_page", startPage.toString());
  if (endPage) formData.append("end_page", endPage.toString());
  formData.append("extraction_mode", extractionMode);
  if (deepseekApiKey) formData.append("deepseek_api_key", deepseekApiKey);

  let url = "/upload-pdf-preview";
  if (fileId) {
    url += `?file_id=${encodeURIComponent(fileId)}`;
  }

  return apiFetch<PreviewPayload>(url, {
    method: "POST",
    body: formData,
  });
}

export async function confirmImport(previewId: string): Promise<ConfirmImportResult> {
  return apiFetch<ConfirmImportResult>("/confirm-import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preview_id: previewId }),
  });
}
