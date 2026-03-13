import type {
  ImportResponse,
  OcrStatusResponse,
  PreviewResponse,
} from "@/features/pdf-preview/types";

function getBackendBaseUrl() {
  const envUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.replace(/\/$/, "");
  }
  return "http://localhost:8000";
}

function buildApiUrl(path: string) {
  return `${getBackendBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function uploadPdfPreview(
  file: File,
  startPage?: number,
  endPage?: number,
): Promise<PreviewResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (typeof startPage === "number") {
    formData.append("start_page", String(startPage));
  }
  if (typeof endPage === "number") {
    formData.append("end_page", String(endPage));
  }

  const res = await fetch(buildApiUrl("/upload-pdf-preview"), {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.detail || "预览解析失败");
  }
  return data as PreviewResponse;
}

export async function confirmPdfImport(previewId: string): Promise<ImportResponse> {
  const res = await fetch(buildApiUrl("/confirm-import"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preview_id: previewId }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.detail || "导入失败");
  }
  return data as ImportResponse;
}

export async function fetchOcrStatus(): Promise<OcrStatusResponse> {
  const res = await fetch(buildApiUrl("/debug/ocr-status"));
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.detail || "OCR 状态检测失败");
  }
  return data as OcrStatusResponse;
}
