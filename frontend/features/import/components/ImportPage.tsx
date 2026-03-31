"use client";

import React, { useState, useEffect } from "react";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { uploadPdfPreview, confirmImport, PreviewPayload, fetchUploadedFiles, UploadedFile } from "../api";
import { useRouter } from "next/navigation";
import { getQuestionTypeLabel } from "@/features/practice/utils";

const RULE_MAX_PREVIEW_PAGES = 50;
const DEEPSEEK_MAX_PREVIEW_PAGES = 10;

export function ImportPage() {
  const router = useRouter();
  const [step, setStep] = useState<"upload" | "processing" | "review">("upload");

  // Form State
  const [file, setFile] = useState<File | null>(null);
  const [startPage, setStartPage] = useState<number | "">("");
  const [endPage, setEndPage] = useState<number | "">("");
  const [mode, setMode] = useState<"rule" | "deepseek">("rule");
  const [apiKey, setApiKey] = useState("");

  const [historyFiles, setHistoryFiles] = useState<UploadedFile[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedHistoryFile, setSelectedHistoryFile] = useState<UploadedFile | null>(null);

  const [previewData, setPreviewData] = useState<PreviewPayload | null>(null);
  const [showOcrTexts, setShowOcrTexts] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const savedKey = localStorage.getItem("deepseek_api_key");
    if (savedKey) setApiKey(savedKey);
    
    fetchUploadedFiles().then(setHistoryFiles).catch(console.error);
  }, []);

  useEffect(() => {
    setShowOcrTexts(false);
  }, [previewData?.preview_id]);

  const handleUpload = async () => {
    if (!file && !selectedHistoryFile) {
      setErrorMsg("请先选择 PDF 文件或从历史记录中选择");
      return;
    }
    if (mode === "deepseek" && apiKey) {
      localStorage.setItem("deepseek_api_key", apiKey);
    }
    
    const start = startPage === "" ? null : parseInt(String(startPage), 10);
    const end = endPage === "" ? null : parseInt(String(endPage), 10);
    const maxPages = mode === "deepseek" ? DEEPSEEK_MAX_PREVIEW_PAGES : RULE_MAX_PREVIEW_PAGES;

    if (mode === "deepseek" && (start === null || end === null)) {
      setErrorMsg(`DeepSeek 模式必须填写起始页和结束页（单次最多 ${DEEPSEEK_MAX_PREVIEW_PAGES} 页）。`);
      setStep("upload");
      return;
    }

    if (start !== null && end !== null) {
      if (end < start) {
        setErrorMsg("结束页不能小于起始页");
        setStep("upload");
        return;
      }
      if (end - start + 1 > maxPages) {
        if (mode === "deepseek") {
          setErrorMsg(`当前区间 ${start}-${end} 超过 ${maxPages} 页上限，请改成分段导入。`);
        } else {
          setErrorMsg(
            `当前区间 ${start}-${end} 超过规则抽取 ${maxPages} 页上限。提示：规则抽取若检测到 OCR 页面，后端会再限制为 10 页内。`,
          );
        }
        setStep("upload");
        return;
      }
    }

    setStep("processing");
    setErrorMsg("");

    try {
      const payload = await uploadPdfPreview(
        file,
        selectedHistoryFile ? selectedHistoryFile.file_id : null,
        start,
        end,
        mode,
        apiKey || null
      );
      setPreviewData(payload);
      setStep("review");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "上传或解析失败");
      setStep("upload");
    }
  };

  const handleConfirm = async () => {
    if (!previewData) return;
    setStep("processing");
    try {
      const res = await confirmImport(previewData.preview_id);
      alert(`成功导入 ${res.question_count} 题！（重复跳过 ${res.skipped_question_count} 题）`);
      // 回到上传步骤，保留文件选择和抽取模式，自动接续页码方便继续导入
      setPreviewData(null);
      const nextStart = endPage !== "" ? Number(endPage) + 1 : "";
      setStartPage(nextStart);
      setEndPage("");
      setStep("upload");
    } catch (err: any) {
      alert("导入保存失败: " + err.message);
      setStep("review");
    }
  };

  const handleBackToPageSelector = () => {
    setStep("upload");
  };

  return (
    <PageLayout title="导入题库" showBack onBack={() => router.push("/")}>
      <div className="flex flex-col h-full space-y-4 px-4 pt-2 pb-20">
        {step === "upload" && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-6">
            <div>
               <div className="flex justify-between items-end mb-2">
                 <h3 className="text-gray-800 font-bold">1. 选择 PDF 文件</h3>
                 <button 
                   onClick={() => setShowHistory(!showHistory)}
                   className="text-xs text-primary font-medium hover:underline"
                 >
                   {showHistory ? "收起历史记录" : "从历史记录选择"}
                 </button>
               </div>

               {showHistory && (
                 <div className="mb-3 max-h-40 overflow-y-auto border border-gray-100 rounded-xl divide-y divide-gray-50">
                   {historyFiles.length > 0 ? (
                     historyFiles.map(hf => (
                       <div 
                         key={hf.file_id}
                         onClick={() => {
                           setSelectedHistoryFile(hf);
                           setFile(null);
                           setShowHistory(false);
                           setErrorMsg("");
                         }}
                         className="p-3 hover:bg-blue-50 cursor-pointer flex justify-between items-center transition-colors"
                       >
                         <span className="text-sm font-medium text-gray-700 truncate mr-4">{hf.filename}</span>
                         <span className="text-xs text-gray-400 shrink-0">{new Date(hf.uploaded_at).toLocaleDateString()}</span>
                       </div>
                     ))
                   ) : (
                     <div className="p-4 text-center text-gray-500 text-sm">暂无历史上传记录</div>
                   )}
                 </div>
               )}

               {selectedHistoryFile ? (
                 <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-100 rounded-xl">
                   <span className="text-sm font-medium text-primary truncate mr-4">{selectedHistoryFile.filename}</span>
                   <button 
                     onClick={() => setSelectedHistoryFile(null)}
                     className="text-xs text-gray-500 hover:text-error whitespace-nowrap font-medium"
                   >
                     重新上传
                   </button>
                 </div>
               ) : (
                 <input
                   type="file"
                   accept="application/pdf"
                   onChange={(e) => {
                     if (e.target.files && e.target.files.length > 0) {
                       setFile(e.target.files[0]);
                       setSelectedHistoryFile(null);
                       setErrorMsg("");
                     }
                   }}
                   className="block w-full text-sm text-gray-500
                     file:mr-4 file:py-2.5 file:px-4
                     file:rounded-xl file:border-0
                     file:text-sm file:font-semibold
                     file:bg-blue-50 file:text-primary
                     hover:file:bg-blue-100
                   "
                 />
               )}
            </div>

            <div className="flex gap-4">
              <div className="flex-1">
                <label className="text-gray-800 font-bold mb-1 block text-sm">解析起始页 (选填)</label>
                <input type="number" min="1" value={startPage} onChange={e => setStartPage(e.target.value as any)} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary" placeholder="例如: 1" />
              </div>
              <div className="flex-1">
                <label className="text-gray-800 font-bold mb-1 block text-sm">解析结束页 (选填)</label>
                <input type="number" min="1" value={endPage} onChange={e => setEndPage(e.target.value as any)} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary" placeholder="例如: 10" />
              </div>
            </div>
            <p className="text-xs text-amber-700 -mt-3">
              {mode === "rule"
                ? "规则抽取：纯文本单次最多 50 页；若检测到 OCR 页面，后端会自动限制为 10 页。"
                : "DeepSeek 智能抽取：单次最多 10 页（需填写起始页和结束页）。"}
            </p>

            <div>
               <h3 className="text-gray-800 font-bold mb-2">2. 抽取模式</h3>
               <div className="grid grid-cols-2 gap-3">
                 <button onClick={() => setMode("rule")} className={`p-3 rounded-xl border flex flex-col items-center justify-center transition-all ${mode === "rule" ? "bg-blue-50 border-primary text-primary" : "bg-white border-gray-200 text-gray-500"}`}>
                   <span className="font-semibold text-sm">规则抽取</span>
                   <span className="text-[11px] mt-1 opacity-80">快，适合标准试卷</span>
                 </button>
                 <button onClick={() => setMode("deepseek")} className={`p-3 rounded-xl border flex flex-col items-center justify-center transition-all ${mode === "deepseek" ? "bg-blue-50 border-primary text-primary" : "bg-white border-gray-200 text-gray-500"}`}>
                   <span className="font-semibold text-sm">DeepSeek 智能抽取</span>
                   <span className="text-[11px] mt-1 opacity-80">准，支持任何格式</span>
                 </button>
               </div>
            </div>

            {mode === "deepseek" && (
              <div className="animate-fade-in">
                 <label className="text-gray-800 font-bold mb-1 block text-sm">配置 DeepSeek API Key</label>
                 <input
                   type="password"
                   value={apiKey}
                   onChange={(e) => setApiKey(e.target.value)}
                   className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm"
                   placeholder="sk-..."
                 />
                 <p className="text-xs text-gray-400 mt-1">留空将使用服务器配置的环境变量</p>
              </div>
            )}

            {errorMsg && (
              <div className="text-error text-sm font-medium bg-red-50 p-3 rounded-xl">
                {errorMsg}
              </div>
            )}

            <button
               onClick={handleUpload}
               className="w-full py-3.5 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/30 hover:bg-primary-dark transition-all"
             >
               开始解析
            </button>
          </div>
        )}

        {step === "processing" && (
           <div className="flex flex-col items-center justify-center h-[50vh] bg-white rounded-2xl shadow-sm border border-gray-100">
             <div className="w-16 h-16 border-4 border-blue-100 border-t-primary rounded-full animate-spin mb-6"></div>
             <h3 className="text-lg font-bold text-gray-800 mb-2">正在全力解析中...</h3>
             <p className="text-sm text-gray-500 text-center px-8">DeepSeek 模式可能需要 20-60 秒，<br/>视页码范围而定，喝口水休息一下吧。</p>
           </div>
        )}

        {step === "review" && previewData && (
           <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col mb-24">
             <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center gap-3">
               <div className="flex-1 min-w-0">
                 <h3 className="font-bold text-gray-800 truncate text-sm">{previewData.filename}</h3>
                 <div className="text-xs text-primary font-medium mt-0.5">成功提取出 {previewData.candidate_questions?.length || 0} 道题</div>
               </div>
               <div className="shrink-0 flex items-center gap-2">
                 <button
                   onClick={handleBackToPageSelector}
                   className="px-3 py-2 rounded-xl text-sm font-medium border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 transition-all"
                 >
                   返回改页码
                 </button>
                 <button 
                   onClick={handleConfirm}
                   disabled={!previewData.candidate_questions?.length}
                   className="bg-success text-white px-4 py-2 rounded-xl text-sm font-bold shadow-md shadow-success/20 hover:bg-green-600 disabled:opacity-50 disabled:shadow-none transition-all"
                 >
                   确认导入
                 </button>
               </div>
             </div>

             <div className="p-4 space-y-4">
              {previewData.extraction?.ocr_error && !previewData.extraction?.ocr_available && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                  OCR 环境未就绪：{previewData.extraction.ocr_error}
                </div>
              )}
              {previewData.extraction?.ocr_runtime_error && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                  OCR 运行错误：{previewData.extraction.ocr_runtime_error}
                </div>
              )}
              {previewData.extraction && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-gray-600">
                    原生文本页：{previewData.extraction.native_text_pages ?? 0}
                  </div>
                  <div className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-gray-600">
                    OCR处理页：{previewData.extraction.ocr_used_pages ?? 0}
                  </div>
                  <div className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-gray-600">
                    OCR失败页：{previewData.extraction.ocr_failed_pages ?? 0}
                  </div>
                  <div className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-gray-600">
                    OCR状态：{previewData.extraction.ocr_available ? "可用" : "不可用"}
                  </div>
                </div>
              )}
              {previewData.ocr_texts && previewData.ocr_texts.length > 0 && (
                <div className="bg-gray-50/50 rounded-xl p-4 border border-gray-100">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="text-sm font-semibold text-gray-800">OCR 原文（按页）</div>
                    <button
                      type="button"
                      onClick={() => setShowOcrTexts((prev) => !prev)}
                      className="text-xs text-primary font-medium hover:underline"
                    >
                      {showOcrTexts ? "收起原文" : `展开原文（${previewData.ocr_texts.length}页）`}
                    </button>
                  </div>
                  {showOcrTexts ? (
                    <div className="space-y-2 max-h-96 overflow-auto">
                      {previewData.ocr_texts.map((page) => (
                        <details key={page.page} className="bg-white border border-gray-100 rounded-lg">
                          <summary className="cursor-pointer select-none text-xs font-semibold text-gray-700 px-3 py-2">
                            第 {page.page} 页（{page.used_ocr ? "OCR" : "原生"}）
                          </summary>
                          <div className="px-3 pb-3 text-xs text-gray-600 whitespace-pre-wrap">
                            {page.text || "该页无可提取文本"}
                            {!page.text && page.error ? (
                              <div className="text-red-600 mt-2">错误：{page.error}</div>
                            ) : null}
                          </div>
                        </details>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-gray-500">默认折叠，按需展开查看逐页原文。</div>
                  )}
                </div>
              )}
               {previewData.candidate_questions?.map((q, i) => (
                 <div key={i} className="bg-gray-50/50 rounded-xl p-4 border border-gray-100">
                    <div className="flex gap-2 mb-2 items-center">
                      <span className="text-xs font-bold text-gray-500 bg-gray-200 px-2 py-0.5 rounded">{i+1}</span>
                      <span className="text-xs font-semibold text-primary bg-blue-50 border border-blue-100 px-2 py-0.5 rounded">{getQuestionTypeLabel(q.type)}</span>
                    </div>
                    <div className="text-sm font-medium text-gray-800 leading-relaxed mb-3">
                      {q.question}
                    </div>
                    {q.options && q.options.length > 0 && (
                      <div className="space-y-1 mb-3">
                         {q.options.map((opt: string, idx: number) => (
                           <div key={idx} className="text-xs text-gray-600 px-3 py-1.5 bg-white border border-gray-100 rounded-lg">{opt}</div>
                         ))}
                      </div>
                    )}
                    <div className="text-xs space-y-1">
                      <div className="flex items-start gap-2 text-success font-medium">回答：{q.answer}</div>
                      {q.analysis && <div className="flex items-start gap-2 text-gray-500">解析：{q.analysis}</div>}
                    </div>
                 </div>
               ))}
               {(!previewData.candidate_questions || previewData.candidate_questions.length === 0) && (
                 <div className="py-12 text-center text-gray-500 text-sm">由于格式问题，未能提取出任何题目。</div>
               )}
             </div>
           </div>
        )}
      </div>
    </PageLayout>
  );
}
