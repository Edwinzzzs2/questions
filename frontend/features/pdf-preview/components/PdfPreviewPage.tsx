"use client";

import { Button, List, Space } from "antd-mobile";

import { usePdfPreview } from "@/features/pdf-preview/hooks/usePdfPreview";

export function PdfPreviewPage() {
  const {
    file,
    fileSizeText,
    startPage,
    endPage,
    extractionMode,
    loadingPreview,
    confirming,
    checkingOcr,
    preview,
    importResult,
    ocrStatus,
    selectedFileId,
    historicalFiles,
    onFileChange,
    onFileIdChange,
    setStartPage,
    setEndPage,
    setExtractionMode,
    onUploadAndPreview,
    onConfirmImport,
    onCheckOcrStatus,
  } = usePdfPreview();

  return (
    <main className="min-h-screen p-4">
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-xl font-semibold">PDF 解析预览（开发模式）</h1>
        <p className="text-sm text-neutral-600">
          先解析预览，再二次确认导入到本地 JSON，避免直接污染数据库。
        </p>
        <p className="text-xs text-amber-700">
          {extractionMode === "rule"
            ? "规则解析：纯文本单次最多 50 页；若检测到 OCR 页面会限制为 10 页。"
            : "DeepSeek 模式：单次最多 10 页（建议明确填写起始页和结束页）。"}
        </p>
        <Space direction="vertical" block>
          {historicalFiles.length > 0 && (
            <select
              value={selectedFileId}
              onChange={(e) => onFileIdChange(e.target.value)}
              className="w-full rounded border border-neutral-300 px-2 py-1 bg-neutral-50"
            >
              <option value="">-- 选择历史上传的文件 --</option>
              {historicalFiles.map((f) => (
                <option key={f.file_id} value={f.file_id}>
                  {f.filename} ({(f.size / 1024 / 1024).toFixed(2)} MB) - {new Date(f.uploaded_at).toLocaleString()}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center space-x-2">
            <span className="text-sm text-neutral-500 whitespace-nowrap">或上传新文件:</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                onFileChange(selected);
              }}
              className="flex-1 text-sm"
            />
          </div>
          
          {file ? (
            <p className="text-xs text-neutral-600">
              已选择：{file.name}（{fileSizeText}）
            </p>
          ) : selectedFileId ? (
            <p className="text-xs text-neutral-600">
              已选择历史文件
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={startPage}
              onChange={(event) => setStartPage(event.target.value)}
              placeholder="起始页（可选）"
              className="w-full rounded border border-neutral-300 px-2 py-1"
            />
            <input
              type="number"
              min={1}
              value={endPage}
              onChange={(event) => setEndPage(event.target.value)}
              placeholder="结束页（可选）"
              className="w-full rounded border border-neutral-300 px-2 py-1"
            />
          </div>
          <select
            value={extractionMode}
            onChange={(event) => setExtractionMode(event.target.value as "rule" | "deepseek")}
            className="w-full rounded border border-neutral-300 px-2 py-1"
          >
            <option value="rule">规则解析（本地OCR+规则）</option>
            <option value="deepseek">DeepSeek 图片识别</option>
          </select>
          <Button
            color="primary"
            loading={loadingPreview}
            disabled={!file && !selectedFileId}
            onClick={onUploadAndPreview}
          >
            上传并解析预览
          </Button>
          <Button
            color="warning"
            loading={checkingOcr}
            onClick={onCheckOcrStatus}
          >
            检测 OCR 环境
          </Button>
        </Space>

        {ocrStatus ? (
          <List header="OCR 诊断">
            <List.Item extra={ocrStatus.available ? "可用" : "不可用"}>
              OCR可用性
            </List.Item>
            <List.Item extra={ocrStatus.packages.rapidocr_onnxruntime || "未安装"}>
              rapidocr-onnxruntime
            </List.Item>
            <List.Item extra={ocrStatus.packages.onnxruntime || "未安装"}>
              onnxruntime
            </List.Item>
            <List.Item extra={ocrStatus.packages.numpy || "未安装"}>numpy</List.Item>
            {ocrStatus.error ? (
              <List.Item description={ocrStatus.error}>错误信息</List.Item>
            ) : null}
          </List>
        ) : null}

        {preview ? (
          <Space direction="vertical" block>
            {(() => {
              const extraction = preview.extraction ?? {
                mode: "rule" as const,
                native_text_pages: 0,
                ocr_used_pages: 0,
                ocr_failed_pages: 0,
                ocr_available: false,
                ocr_error: "",
                ocr_runtime_error: "",
                ai_model: "",
                ai_image_pages: 0,
              };
              const questionSummary = preview.question_summary ?? {
                single_choice: 0,
                multiple_choice: 0,
                true_false: 0,
                short_answer: 0,
                unknown: 0,
                total: preview.candidate_questions?.length ?? 0,
              };
              return (
                <>
            <List header="解析统计">
              <List.Item extra={preview.filename}>文件名</List.Item>
              <List.Item extra={preview.stats.page_count}>总页数</List.Item>
              <List.Item
                extra={`${preview.stats.processed_start_page} - ${preview.stats.processed_end_page}`}
              >
                当前提取页段
              </List.Item>
              <List.Item extra={preview.stats.processed_page_count}>提取页数</List.Item>
              <List.Item extra={preview.stats.total_chars}>总字符数</List.Item>
              <List.Item extra={preview.stats.avg_chars_per_page}>
                平均每页字符
              </List.Item>
              <List.Item extra={preview.stats.max_chars_per_page}>
                最大页字符数
              </List.Item>
              <List.Item extra={preview.stats.empty_pages}>空白页数</List.Item>
              <List.Item extra={extraction.native_text_pages}>
                原生可提取页
              </List.Item>
              <List.Item extra={extraction.ocr_used_pages}>
                OCR处理页
              </List.Item>
              <List.Item extra={extraction.ocr_failed_pages ?? 0}>
                OCR失败页
              </List.Item>
              <List.Item extra={extraction.ocr_available ? "可用" : "不可用"}>
                OCR状态
              </List.Item>
              <List.Item extra={extraction.mode === "deepseek" ? "DeepSeek" : "规则"}>
                解析模式
              </List.Item>
              {extraction.mode === "deepseek" ? (
                <>
                  <List.Item extra={extraction.ai_model || "未设置"}>AI模型</List.Item>
                  <List.Item extra={extraction.ai_image_pages}>AI识别页数</List.Item>
                </>
              ) : null}
            </List>

            <List header="题型汇总">
              <List.Item extra={questionSummary.single_choice}>单选题</List.Item>
              <List.Item extra={questionSummary.multiple_choice}>多选题</List.Item>
              <List.Item extra={questionSummary.true_false}>判断题</List.Item>
              <List.Item extra={questionSummary.short_answer}>简答题</List.Item>
              <List.Item extra={questionSummary.unknown}>未分类</List.Item>
              <List.Item extra={questionSummary.total}>总题量</List.Item>
            </List>
            {!extraction.ocr_available && extraction.ocr_error ? (
              <p className="text-xs text-amber-700">{extraction.ocr_error}</p>
            ) : null}
            {extraction.ocr_runtime_error ? (
              <p className="text-xs text-red-600">OCR运行错误：{extraction.ocr_runtime_error}</p>
            ) : null}

            <List header="样本页预览（首/中/尾）">
              {preview.samples.map((sample) => (
                <List.Item
                  key={sample.page}
                  description={sample.preview || "该页无可提取文本"}
                >
                  第 {sample.page} 页（{sample.chars} 字符）
                </List.Item>
              ))}
            </List>

            <List header={`候选题目（共 ${preview.candidate_questions.length} 条）`}>
              {preview.candidate_questions.map((question, index) => (
                <List.Item
                  key={`${question.question}-${index}`}
                  description={
                    <div className="space-y-1 text-xs text-neutral-600">
                      <div>{question.options.length ? question.options.join(" | ") : "未识别到选项"}</div>
                      <div>答案：{question.answer || "未识别"}</div>
                      <div>解析：{question.analysis || "未识别"}</div>
                    </div>
                  }
                >
                  {index + 1}. [{question.type || "unknown"}] {question.question}
                </List.Item>
              ))}
            </List>

            <Button color="success" loading={confirming} onClick={onConfirmImport}>
              确认导入到本地 JSON
            </Button>
                </>
              );
            })()}
          </Space>
        ) : null}

        {importResult ? (
          <List header="导入结果">
            <List.Item extra={importResult.import_id}>导入批次ID</List.Item>
            <List.Item extra={importResult.bank_id}>题库ID</List.Item>
            <List.Item extra={importResult.reused_bank ? "已归并到已有题库" : "新建题库"}>
              题库处理结果
            </List.Item>
            <List.Item extra={importResult.question_count}>本次新增题目数</List.Item>
            <List.Item extra={importResult.skipped_question_count}>跳过重复/无效题目数</List.Item>
            <List.Item extra={importResult.total_question_count}>题库当前总题数</List.Item>
          </List>
        ) : null}
      </div>
    </main>
  );
}
