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
  return "http://localhost:7011";
}

function buildApiUrl(path: string) {
  return `${getBackendBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function fetchUploadedFiles(): Promise<any[]> {
  const res = await fetch(buildApiUrl("/uploaded-files"));
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.detail || "获取历史文件失败");
  }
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
