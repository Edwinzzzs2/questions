"use client";

import { useMemo, useState } from "react";
import { Toast } from "antd-mobile";

import {
  confirmPdfImport,
  fetchOcrStatus,
  uploadPdfPreview,
} from "@/features/pdf-preview/api";
import type {
  ImportResponse,
  OcrStatusResponse,
  PreviewResponse,
} from "@/features/pdf-preview/types";

export function usePdfPreview() {
  const [file, setFile] = useState<File | null>(null);
  const [startPage, setStartPage] = useState<string>("");
  const [endPage, setEndPage] = useState<string>("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [checkingOcr, setCheckingOcr] = useState(false);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  const [ocrStatus, setOcrStatus] = useState<OcrStatusResponse | null>(null);

  const fileSizeText = useMemo(() => {
    if (!file) return "";
    return `${(file.size / 1024 / 1024).toFixed(2)} MB`;
  }, [file]);

  const onFileChange = (nextFile: File | null) => {
    setFile(nextFile);
    setPreview(null);
    setImportResult(null);
  };

  const normalizePageNumber = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const num = Number(trimmed);
    if (!Number.isInteger(num) || num <= 0) return null;
    return num;
  };

  const onUploadAndPreview = async () => {
    if (!file) {
      Toast.show({ content: "请先选择 PDF 文件" });
      return;
    }
    const parsedStart = normalizePageNumber(startPage);
    const parsedEnd = normalizePageNumber(endPage);
    if (parsedStart === null || parsedEnd === null) {
      Toast.show({ content: "页码必须是大于 0 的整数" });
      return;
    }
    if (
      typeof parsedStart === "number" &&
      typeof parsedEnd === "number" &&
      parsedStart > parsedEnd
    ) {
      Toast.show({ content: "起始页不能大于结束页" });
      return;
    }
    setLoadingPreview(true);
    setImportResult(null);
    try {
      const data = await uploadPdfPreview(file, parsedStart, parsedEnd);
      setPreview(data);
      Toast.show({ content: "预览解析完成，请确认后导入" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "预览解析失败";
      Toast.show({ content: message });
    } finally {
      setLoadingPreview(false);
    }
  };

  const onConfirmImport = async () => {
    if (!preview?.preview_id) return;
    setConfirming(true);
    try {
      const data = await confirmPdfImport(preview.preview_id);
      setImportResult(data);
      Toast.show({ content: "导入成功，已写入本地 JSON" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "导入失败";
      Toast.show({ content: message });
    } finally {
      setConfirming(false);
    }
  };

  const onCheckOcrStatus = async () => {
    setCheckingOcr(true);
    try {
      const data = await fetchOcrStatus();
      setOcrStatus(data);
      Toast.show({ content: data.available ? "OCR 已就绪" : "OCR 未就绪" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "OCR 状态检测失败";
      Toast.show({ content: message });
    } finally {
      setCheckingOcr(false);
    }
  };

  return {
    file,
    fileSizeText,
    startPage,
    endPage,
    loadingPreview,
    confirming,
    checkingOcr,
    preview,
    importResult,
    ocrStatus,
    onFileChange,
    setStartPage,
    setEndPage,
    onUploadAndPreview,
    onConfirmImport,
    onCheckOcrStatus,
  };
}
