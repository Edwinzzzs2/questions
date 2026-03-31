from __future__ import annotations

import re
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path
from typing import Any

import fitz
from fastapi import HTTPException, UploadFile

from app.settings import (
    CHUNK_SIZE,
    MAX_EXTRACT_PAGES,
    MAX_PREVIEW_TEXT,
    MAX_UPLOAD_PREVIEW_PAGES_RULE_WITH_OCR,
    MAX_UPLOAD_SIZE,
    OCR_RENDER_SCALE,
)


def save_upload_file(upload_file: UploadFile, target: Path) -> int:
    total_size = 0
    with target.open("wb") as out:
        while True:
            chunk = upload_file.file.read(CHUNK_SIZE)
            if not chunk:
                break
            total_size += len(chunk)
            if total_size > MAX_UPLOAD_SIZE:
                raise HTTPException(status_code=413, detail="PDF 文件超过 1GB 限制")
            out.write(chunk)
    return total_size


def build_ocr_engine() -> tuple[Any | None, str]:
    try:
        from rapidocr_onnxruntime import RapidOCR  # type: ignore
    except Exception:
        return None, "rapidocr_onnxruntime 未安装，OCR 不可用"
    try:
        engine = RapidOCR()
        return engine, ""
    except Exception as error:
        return None, str(error)


def get_ocr_status() -> dict[str, Any]:
    engine, error = build_ocr_engine()
    try:
        rapidocr_version = version("rapidocr-onnxruntime")
    except PackageNotFoundError:
        rapidocr_version = ""
    try:
        onnxruntime_version = version("onnxruntime")
    except PackageNotFoundError:
        onnxruntime_version = ""
    try:
        numpy_version = version("numpy")
    except PackageNotFoundError:
        numpy_version = ""

    return {
        "available": engine is not None,
        "error": error,
        "packages": {
            "rapidocr_onnxruntime": rapidocr_version,
            "onnxruntime": onnxruntime_version,
            "numpy": numpy_version,
        },
    }


def _extract_page_text_with_ocr(page: fitz.Page, ocr_engine: Any | None) -> tuple[str, bool, str]:
    if ocr_engine is None:
        return "", False, ""
    try:
        import numpy as np

        matrix = fitz.Matrix(OCR_RENDER_SCALE, OCR_RENDER_SCALE)
        pix = page.get_pixmap(matrix=matrix, alpha=False)
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
        ocr_result, _ = ocr_engine(img)
        if not ocr_result:
            return "", True, "OCR结果为空"
        lines = [str(item[1]).strip() for item in ocr_result if len(item) > 1 and str(item[1]).strip()]
        if not lines:
            return "", True, "OCR文本为空"
        return "\n".join(lines).strip(), True, ""
    except Exception as error:
        return "", True, str(error)


def extract_page_text(page: fitz.Page, ocr_engine: Any | None) -> tuple[str, bool, str]:
    text = page.get_text("text").strip()
    if text:
        return text, False, ""
    return _extract_page_text_with_ocr(page, ocr_engine=ocr_engine)


def normalize_line(raw: str) -> str:
    return raw.replace("\u3000", " ").strip()


def is_missing_text(value: Any) -> bool:
    normalized = normalize_line(str(value or ""))
    compact = normalized.replace(" ", "")
    if not compact:
        return True
    return compact.lower() in {"n/a", "null", "none"} or compact in {
        "未识别",
        "无法识别",
        "未提取",
        "未提供",
        "暂无",
        "无",
    }


def detect_question_type(
    explicit_type: str,
    options: list[str],
    answer: str,
    question_text: str,
) -> str:
    if explicit_type:
        return explicit_type
    if "简答题" in question_text:
        return "short_answer"
    normalized_answer = answer.replace(" ", "").upper()
    if normalized_answer in {"对", "错", "√", "×", "TRUE", "FALSE"}:
        return "true_false"
    answer_letters = re.sub(r"[^A-D]", "", normalized_answer)
    if len(answer_letters) > 1:
        return "multiple_choice"
    if len(answer_letters) == 1 and len(options) >= 2:
        return "single_choice"
    if len(options) == 0 and normalized_answer:
        return "short_answer"
    if "判断题" in question_text:
        return "true_false"
    return "unknown"


def normalize_question_payload(
    question_type: str,
    question: Any,
    answer: Any,
    analysis: Any,
) -> tuple[str, str, str]:
    normalized_question = normalize_line(str(question or ""))
    normalized_answer = normalize_line(str(answer or ""))
    normalized_analysis = normalize_line(str(analysis or ""))
    if question_type == "short_answer" and is_missing_text(normalized_answer) and not is_missing_text(normalized_analysis):
        normalized_answer = normalized_analysis
        normalized_analysis = ""
    return normalized_question, normalized_answer, normalized_analysis


def parse_questions_from_text(
    raw_text: str,
    max_questions: int,
) -> tuple[list[dict[str, Any]], dict[str, list[dict[str, Any]]], dict[str, int]]:
    lines = [normalize_line(line) for line in raw_text.splitlines() if normalize_line(line)]
    question_pattern = re.compile(r"^(\d{1,4})[\.、]\s*(?:[（(]\s*(单选题|多选题|判断题|简答题)\s*[)）])?\s*(.*)$")
    option_pattern = re.compile(r"^([A-Da-d])[\.、\)]\s*(.+)$")
    answer_pattern = re.compile(r"^(?:答案|参考答案)\s*[:：]\s*(.+)$", re.IGNORECASE)
    inline_answer_pattern = re.compile(r"^(.*?)(?:答案|参考答案)\s*[:：]\s*(.+)$", re.IGNORECASE)

    marker_map = {
        "单选题": "single_choice",
        "多选题": "multiple_choice",
        "判断题": "true_false",
        "简答题": "short_answer",
    }

    questions: list[dict[str, Any]] = []
    grouped_questions: dict[str, list[dict[str, Any]]] = {
        "single_choice": [],
        "multiple_choice": [],
        "true_false": [],
        "short_answer": [],
        "unknown": [],
    }
    current: dict[str, Any] | None = None
    parse_mode: str = "question"

    def split_inline_answer(text: str) -> tuple[str, str]:
        match = inline_answer_pattern.match(text)
        if not match:
            return text, ""
        return match.group(1).strip(), match.group(2).strip()

    def normalize_answer_text(text: str) -> str:
        return text.replace(" ", "").upper()

    def flush_current() -> None:
        nonlocal current, parse_mode
        if not current:
            return
        stem = str(current.get("question", "")).strip()
        answer = str(current.get("answer", "")).strip()
        resolved_type = detect_question_type(
            explicit_type=str(current.get("type", "")),
            options=current.get("options", []),
            answer=answer,
            question_text=stem,
        )
        stem, answer, analysis = normalize_question_payload(
            resolved_type,
            question=stem,
            answer=answer,
            analysis=current.get("analysis", ""),
        )
        if is_missing_text(stem) or is_missing_text(answer):
            current = None
            parse_mode = "question"
            return
        item = {
            "question_no": current.get("question_no", ""),
            "type": resolved_type,
            "question": stem,
            "options": current.get("options", []),
            "answer": answer,
            "analysis": analysis,
        }
        questions.append(item)
        grouped_questions.setdefault(resolved_type, []).append(item)
        current = None
        parse_mode = "question"

    for line in lines:
        q_match = question_pattern.match(line)
        if q_match:
            flush_current()
            if len(questions) >= max_questions:
                break
            marker = q_match.group(2) or ""
            stem = (q_match.group(3) or "").strip()
            stem, inline_answer = split_inline_answer(stem)
            current = {
                "question_no": q_match.group(1),
                "type": marker_map.get(marker, ""),
                "question": stem,
                "options": [],
                "answer": normalize_answer_text(inline_answer) if inline_answer else "",
                "analysis": "",
            }
            parse_mode = "answer" if inline_answer else "question"
            continue

        if current is None:
            continue

        answer_match = answer_pattern.match(line)
        if answer_match:
            answer_raw = answer_match.group(1).strip()
            current["answer"] = normalize_answer_text(answer_raw)
            parse_mode = "answer"
            continue

        option_match = option_pattern.match(line)
        if option_match and parse_mode == "question":
            current["options"].append(f"{option_match.group(1).upper()}. {option_match.group(2).strip()}")
            continue

        inline_question, inline_answer = split_inline_answer(line)
        if inline_answer:
            if inline_question:
                current["question"] = f"{current['question']} {inline_question}".strip()
            current["answer"] = f"{current['answer']} {normalize_answer_text(inline_answer)}".strip()
            parse_mode = "answer"
            continue

        if "解析" in line:
            analysis_text = line.split("：", 1)[1].strip() if "：" in line else line.split(":", 1)[-1].strip()
            if analysis_text:
                current["analysis"] = f"{current['analysis']} {analysis_text}".strip()
            parse_mode = "analysis"
            continue

        if parse_mode == "analysis":
            current["analysis"] = f"{current['analysis']} {line}".strip()
        elif parse_mode == "answer":
            answer_letters = re.sub(r"[^A-D]", "", str(current.get("answer", "")))
            is_short_answer_mode = (
                current.get("type") == "short_answer"
                or (len(current.get("options", [])) == 0 and len(str(current.get("answer", ""))) > 1)
                or len(answer_letters) > 1
            )
            if is_short_answer_mode:
                current["answer"] = f"{current['answer']} {line}".strip()
            else:
                current["analysis"] = f"{current['analysis']} {line}".strip()
        else:
            current["question"] = f"{current['question']} {line}".strip()

    flush_current()

    summary = {
        "single_choice": len(grouped_questions.get("single_choice", [])),
        "multiple_choice": len(grouped_questions.get("multiple_choice", [])),
        "true_false": len(grouped_questions.get("true_false", [])),
        "short_answer": len(grouped_questions.get("short_answer", [])),
        "unknown": len(grouped_questions.get("unknown", [])),
        "total": len(questions),
    }
    return questions[:max_questions], grouped_questions, summary


def parse_pdf_preview(
    pdf_path: Path,
    start_page: int | None = None,
    end_page: int | None = None,
    max_rule_ocr_pages: int = MAX_UPLOAD_PREVIEW_PAGES_RULE_WITH_OCR,
) -> dict[str, Any]:
    ocr_engine: Any | None = None
    ocr_error = ""
    ocr_initialized = False
    try:
        __import__("rapidocr_onnxruntime")
        ocr_dependency_available = True
    except Exception:
        ocr_dependency_available = False
        ocr_error = "rapidocr_onnxruntime 未安装，OCR 不可用"

    def ensure_ocr_engine() -> Any | None:
        nonlocal ocr_engine, ocr_error, ocr_initialized
        if ocr_initialized:
            return ocr_engine
        ocr_initialized = True
        if not ocr_dependency_available:
            return None
        ocr_engine, init_error = build_ocr_engine()
        ocr_error = init_error if ocr_engine is None else ""
        return ocr_engine

    with fitz.open(pdf_path) as doc:
        page_count = doc.page_count
        if page_count == 0:
            raise HTTPException(status_code=400, detail="PDF 没有可解析页面")

        effective_start = 1 if start_page is None else start_page
        effective_end = page_count if end_page is None else end_page
        if effective_start < 1 or effective_start > page_count:
            raise HTTPException(status_code=400, detail=f"start_page 必须在 1 到 {page_count} 之间")
        if effective_end < 1 or effective_end > page_count:
            raise HTTPException(status_code=400, detail=f"end_page 必须在 1 到 {page_count} 之间")
        if effective_start > effective_end:
            raise HTTPException(status_code=400, detail="start_page 不能大于 end_page")

        process_start_index = effective_start - 1
        process_end_index = effective_end - 1
        process_page_count = process_end_index - process_start_index + 1

        # Determine pages to preview (samples)
        # If page count is small (<= 20), show all pages
        # Otherwise, pick first, middle, last and some in between
        max_preview_pages = 20
        if process_page_count <= max_preview_pages:
            sample_indexes = set(range(process_start_index, process_end_index + 1))
        else:
            # Always include start, middle, end
            sample_indexes = {
                process_start_index,
                process_start_index + (process_page_count - 1) // 2,
                process_end_index,
            }
            # Add more samples evenly distributed
            step = process_page_count / max_preview_pages
            for i in range(max_preview_pages):
                idx = int(process_start_index + i * step)
                if process_start_index <= idx <= process_end_index:
                    sample_indexes.add(idx)

        page_char_counts: list[int] = []
        sample_pages: list[dict[str, Any]] = []
        text_for_extract: list[str] = []
        native_text_pages = 0
        ocr_used_pages = 0
        ocr_failed_pages = 0
        ocr_runtime_error = ""
        ocr_texts: list[dict[str, Any]] = []

        extracted_pages = 0
        for i in range(process_start_index, process_end_index + 1):
            page = doc.load_page(i)
            text = page.get_text("text").strip()
            used_ocr = False
            page_ocr_error = ""
            if not text:
                text, used_ocr, page_ocr_error = _extract_page_text_with_ocr(
                    page,
                    ocr_engine=ensure_ocr_engine(),
                )
            text = text.strip()
            count = len(text)
            page_char_counts.append(count)
            if used_ocr:
                if process_page_count > max_rule_ocr_pages:
                    raise HTTPException(
                        status_code=400,
                        detail=(
                            f"检测到第 {i + 1} 页需要 OCR，规则抽取在 OCR 场景下单次最多支持 "
                            f"{max_rule_ocr_pages} 页，请按该上限分段导入"
                        ),
                    )
                ocr_used_pages += 1
                if not text:
                    ocr_failed_pages += 1
                    if not ocr_runtime_error and page_ocr_error:
                        ocr_runtime_error = page_ocr_error
            elif count > 0:
                native_text_pages += 1

            if used_ocr or not text:
                ocr_texts.append(
                    {
                        "page": i + 1,
                        "text": text,
                        "used_ocr": used_ocr,
                        "error": page_ocr_error if used_ocr and not text else (ocr_error if not text else ""),
                    }
                )

            if i in sample_indexes:
                sample_pages.append(
                    {
                        "page": i + 1,
                        "chars": count,
                        "preview": text[:MAX_PREVIEW_TEXT],
                    }
                )

            if extracted_pages < MAX_EXTRACT_PAGES and text:
                text_for_extract.append(text)
                extracted_pages += 1

        full_for_extract = "\n".join(text_for_extract)
        candidate_questions, grouped_questions, question_summary = parse_questions_from_text(
            full_for_extract,
            max_questions=9999,
        )

        empty_pages = sum(1 for x in page_char_counts if x == 0)
        total_chars = sum(page_char_counts)
        max_chars = max(page_char_counts) if page_char_counts else 0
        avg_chars = int(total_chars / page_count) if page_count else 0

        return {
            "stats": {
                "page_count": page_count,
                "processed_start_page": effective_start,
                "processed_end_page": effective_end,
                "processed_page_count": process_page_count,
                "total_chars": total_chars,
                "avg_chars_per_page": avg_chars,
                "max_chars_per_page": max_chars,
                "empty_pages": empty_pages,
            },
            "extraction": {
                "mode": "rule",
                "native_text_pages": native_text_pages,
                "ocr_used_pages": ocr_used_pages,
                "ocr_failed_pages": ocr_failed_pages,
                "ocr_available": (ocr_engine is not None) if ocr_initialized else ocr_dependency_available,
                "ocr_error": ocr_error,
                "ocr_runtime_error": ocr_runtime_error,
                "ai_model": "",
                "ai_image_pages": 0,
            },
            "samples": sorted(sample_pages, key=lambda x: x["page"]),
            "question_summary": question_summary,
            "grouped_questions": grouped_questions,
            "candidate_questions": candidate_questions,
            "ocr_texts": ocr_texts,
        }
