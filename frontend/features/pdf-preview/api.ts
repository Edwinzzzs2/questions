import { apiFetch } from "@/features/shared/api";
import type {
  ImportResponse,
  OcrStatusResponse,
  PreviewResponse,
} from "@/features/pdf-preview/types";

export async function fetchUploadedFiles(): Promise<any[]> {
  const data = await apiFetch<{ files?: any[] }>("/uploaded-files");
  return data.files || [];
}

export async function uploadPdfPreview(
  file: File | null,
  fileId: string | null,
  startPage?: number,
  endPage?: number,
  extractionMode: "rule" | "deepseek" = "rule",
): Promise<PreviewResponse> {
  const formData = new FormData();
  if (file) {
    formData.append("file", file);
  } else if (fileId) {
    formData.append("file_id", fileId);
  } else {
    throw new Error("必须提供文件或文件 ID");
  }

  formData.append("extraction_mode", extractionMode);
  if (typeof startPage === "number") {
    formData.append("start_page", String(startPage));
  }
  if (typeof endPage === "number") {
    formData.append("end_page", String(endPage));
  }

  return apiFetch<PreviewResponse>("/upload-pdf-preview", {
    method: "POST",
    body: formData,
  });
}

export async function confirmPdfImport(previewId: string): Promise<ImportResponse> {
  return apiFetch<ImportResponse>("/confirm-import", {
    method: "POST",
    body: JSON.stringify({ preview_id: previewId }),
  });
}

export async function fetchOcrStatus(): Promise<OcrStatusResponse> {
  return apiFetch<OcrStatusResponse>("/debug/ocr-status");
}