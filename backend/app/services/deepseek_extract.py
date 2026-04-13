from __future__ import annotations

import base64
import json
import re
import os
from urllib.parse import urlparse
from typing import Any

import fitz
from fastapi import HTTPException
from openai import OpenAI

from app.services.pdf_preview import (
    build_ocr_engine,
    extract_page_text,
    is_missing_text,
    normalize_question_payload,
)
from app.settings import (
    DEEPSEEK_API_KEY,
    DEEPSEEK_BASE_URL,
    DEEPSEEK_MAX_IMAGE_PAGES,
    DEEPSEEK_MODEL,
    OCR_RENDER_SCALE,
)

INCLUDE_DEEPSEEK_DEBUG = os.getenv("INCLUDE_DEEPSEEK_DEBUG", "").strip().lower() in {
    "1",
    "true",
    "yes",
}


def _sanitize_ascii_config(value: str, field_name: str) -> str:
    cleaned = value.strip().strip("\"'")
    cleaned = re.sub(r"[\u200b-\u200d\ufeff]", "", cleaned)
    if not cleaned:
        raise HTTPException(status_code=400, detail=f"{field_name} 为空")
    try:
        cleaned.encode("ascii")
    except UnicodeEncodeError:
        raise HTTPException(
            status_code=400,
            detail=f"{field_name} 包含非 ASCII 字符，请检查是否误填中文或全角符号",
        )
    return cleaned


def _validate_deepseek_config() -> tuple[str, str, str]:
    api_key = _sanitize_ascii_config(DEEPSEEK_API_KEY, "DEEPSEEK_API_KEY")
    base_url = _sanitize_ascii_config(DEEPSEEK_BASE_URL, "DEEPSEEK_BASE_URL")
    model = _sanitize_ascii_config(DEEPSEEK_MODEL, "DEEPSEEK_MODEL")
    parsed = urlparse(base_url)
    if not parsed.scheme or not parsed.netloc:
        raise HTTPException(status_code=400, detail="DEEPSEEK_BASE_URL 不是有效地址")
    return api_key, base_url, model


def _extract_json_payload(text: str) -> dict[str, Any]:
    from json_repair import repair_json

    content = text.strip()
    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?\s*", "", content, flags=re.IGNORECASE)
        content = re.sub(r"\s*```$", "", content)
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", content)
        candidate = match.group(0) if match else content
        try:
            parsed = json.loads(candidate)
        except json.JSONDecodeError:
            repaired = repair_json(candidate, return_objects=False)
            try:
                parsed = json.loads(repaired)
            except json.JSONDecodeError:
                raise HTTPException(
                    status_code=502,
                    detail="DeepSeek 返回内容无法解析为 JSON（已尝试自动修复）",
                )
    if not isinstance(parsed, dict):
        raise HTTPException(status_code=502, detail="DeepSeek 返回格式错误")
    return parsed


def _normalize_question_type(raw_type: str) -> str:
    normalized = raw_type.strip().lower()
    mapping = {
        "single_choice": "single_choice",
        "multiple_choice": "multiple_choice",
        "true_false": "true_false",
        "short_answer": "short_answer",
        "单选题": "single_choice",
        "多选题": "multiple_choice",
        "判断题": "true_false",
        "简答题": "short_answer",
    }
    return mapping.get(normalized, "unknown")


def _build_question_summary(grouped_questions: dict[str, list[dict[str, Any]]]) -> dict[str, int]:
    return {
        "single_choice": len(grouped_questions.get("single_choice", [])),
        "multiple_choice": len(grouped_questions.get("multiple_choice", [])),
        "true_false": len(grouped_questions.get("true_false", [])),
        "short_answer": len(grouped_questions.get("short_answer", [])),
        "unknown": len(grouped_questions.get("unknown", [])),
        "total": sum(len(v) for v in grouped_questions.values()),
    }


def _build_messages(image_data_urls: list[str]) -> list[dict[str, Any]]:
    schema_text = {
        "type": "object",
        "properties": {
            "questions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "question_no": {"type": "string"},
                        "type": {"type": "string"},
                        "question": {"type": "string"},
                        "options": {"type": "array", "items": {"type": "string"}},
                        "answer": {"type": "string"},
                        "analysis": {"type": "string"},
                    },
                    "required": ["type", "question", "options", "answer", "analysis"],
                },
            }
        },
        "required": ["questions"],
    }
    instruction = (
        "你是题库结构化助手。请识别图片中的题目，抽取单选题、多选题、判断题、简答题。"
        "常见原始格式包括："
        "1、（√）题干；"
        "1、题干（A）；"
        "1、题干（A B C）；"
        "以及题干后直接跟 A、B、C、D、E、F、G、H 选项。"
        "请忽略封面、页眉页脚、日期、单位名、页码等非题目内容。"
        "如果答案写在题干括号里，要从题干中移除并填入 answer 字段。"
        "如果题目或选项被 OCR 拆成多行，要合并成完整内容；如果跨页，要结合前后页拼接。"
        "options 中保留选项字母前缀，例如 A. xxx。"
        "只返回 JSON，不要输出额外文本。题型 type 必须是 single_choice/multiple_choice/true_false/short_answer 之一。"
        f"JSON Schema: {json.dumps(schema_text, ensure_ascii=False)}"
    )
    content: list[dict[str, Any]] = [{"type": "text", "text": instruction}]
    for data_url in image_data_urls:
        content.append({"type": "image_url", "image_url": {"url": data_url}})
    return [{"role": "user", "content": content}]


def _build_text_messages(page_texts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    schema_text = {
        "type": "object",
        "properties": {
            "questions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "question_no": {"type": "string"},
                        "type": {"type": "string"},
                        "question": {"type": "string"},
                        "options": {"type": "array", "items": {"type": "string"}},
                        "answer": {"type": "string"},
                        "analysis": {"type": "string"},
                    },
                    "required": ["type", "question", "options", "answer", "analysis"],
                },
            }
        },
        "required": ["questions"],
    }
    chunks: list[str] = []
    for item in page_texts:
        text = str(item["text"]).strip()
        page_no = item.get("page", "?")
        if text:
            chunks.append(f"--- 第 {page_no} 页内容开始 ---\n{text}\n--- 第 {page_no} 页内容结束 ---")
    stitched_text = "\n\n".join(chunks)
    prompt = (
        "你是题库结构化助手。以下内容是从PDF识别得到的按页划分的原始文本。"
        "由于题目可能会跨页（例如上一页是题干，下一页是选项或解析），请你结合上下文，自动拼接跨页的数据，将它们整理为完整的题目。"
        "请务必提取文本中的【所有】题目（包括单选题、多选题、判断题、简答题等），不要遗漏任何一道题。请注意题目编号的连续性，确保每一道题都被提取出来。"
        "这类中文考试题常见格式包括："
        "1、（√）题干；"
        "1、题干（A）；"
        "1、题干（A B C）；"
        "1、题干（ A B C E ）。A、选项...B、选项..."
        "题干与选项可能同一行，也可能被 OCR 拆到多行；选项字母可能扩展到 E/F/G/H。"
        "请忽略封面、日期、单位、页眉页脚、页码、说明性文字等非题目内容。"
        "如果答案写在题干括号里，请把括号答案提取到 answer 字段，并从 question 文本中移除。"
        "判断题若出现（√）/（×）/正确/错误，应识别为 true_false。"
        "单选题 answer 只保留一个字母，多选题 answer 保留多个字母且按原顺序拼接，例如 ABCE。"
        "options 数组中的每一项都带上选项前缀，例如 A. xxx；如果某个选项被 OCR 断成多行，要并回同一个选项。"
        "不要把相邻题目误合并；如果某一页开头只有 A、B、C 选项而没有题号，要优先判断它属于上一页最后一题。"
        "只返回 JSON，不要输出额外说明、markdown或代码块。"
        "type 只能是 single_choice/multiple_choice/true_false/short_answer。"
        "如果某题缺少答案或解析，也保留该题并将字段置空字符串。"
        f"JSON Schema: {json.dumps(schema_text, ensure_ascii=False)}\n\n"
        + stitched_text
    )
    return [{"role": "user", "content": prompt}]


def _render_page_data_urls(
    doc: fitz.Document,
    start_index: int,
    end_index: int,
) -> list[str]:
    page_count = end_index - start_index + 1
    if page_count > DEEPSEEK_MAX_IMAGE_PAGES:
        raise HTTPException(
            status_code=400,
            detail=f"AI 识别模式单次最多处理 {DEEPSEEK_MAX_IMAGE_PAGES} 页，请缩小页段范围",
        )
    urls: list[str] = []
    matrix = fitz.Matrix(OCR_RENDER_SCALE, OCR_RENDER_SCALE)
    for i in range(start_index, end_index + 1):
        pix = doc.load_page(i).get_pixmap(matrix=matrix, alpha=False)
        image_bytes = pix.tobytes("png")
        encoded = base64.b64encode(image_bytes).decode("utf-8")
        urls.append(f"data:image/png;base64,{encoded}")
    return urls


def _extract_page_texts(
    doc: fitz.Document,
    start_index: int,
    end_index: int,
) -> tuple[list[dict[str, Any]], int]:
    ocr_engine: Any | None = None
    ocr_initialized = False

    def ensure_ocr_engine() -> Any | None:
        nonlocal ocr_engine, ocr_initialized
        if ocr_initialized:
            return ocr_engine
        ocr_initialized = True
        ocr_engine, _ = build_ocr_engine()
        return ocr_engine

    results: list[dict[str, Any]] = []
    ocr_pages = 0
    for i in range(start_index, end_index + 1):
        page = doc.load_page(i)
        text, used_ocr, ocr_error = extract_page_text(page, ocr_engine=None)
        if not text:
            text, used_ocr, ocr_error = extract_page_text(page, ocr_engine=ensure_ocr_engine())
        if used_ocr:
            ocr_pages += 1
        results.append(
            {
                "page": i + 1,
                "text": text.strip(),
                "used_ocr": used_ocr,
                "error": ocr_error if used_ocr and not text else "",
            }
        )
    return results, ocr_pages


def parse_pdf_preview_by_deepseek(pdf_path: str, start_page: int, end_page: int, api_key: str | None = None) -> dict[str, Any]:
    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=404, detail="PDF 文件未找到")

    # If api_key not provided, use env variable
    env_api_key = os.getenv("DEEPSEEK_API_KEY", "")
    used_api_key = api_key if api_key else env_api_key
    base_url = _sanitize_ascii_config(
        os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1"),
        "DEEPSEEK_BASE_URL",
    )
    model = _sanitize_ascii_config(
        os.getenv("DEEPSEEK_MODEL", "deepseek-chat"),
        "DEEPSEEK_MODEL",
    )

    if not used_api_key:
        raise HTTPException(
            status_code=400, detail="未配置 DEEPSEEK_API_KEY，且未提供 API Key 参数"
        )
    used_api_key = _sanitize_ascii_config(used_api_key, "DEEPSEEK_API_KEY")

    client = OpenAI(api_key=used_api_key, base_url=base_url)
    input_mode = "text_ocr"
    with fitz.open(pdf_path) as doc:
        total_pages = doc.page_count
        if total_pages == 0:
            raise HTTPException(status_code=400, detail="PDF 没有可解析页面")
        if start_page < 1 or start_page > total_pages:
            raise HTTPException(status_code=400, detail=f"start_page 必须在 1 到 {total_pages} 之间")
        if end_page < 1 or end_page > total_pages:
            raise HTTPException(status_code=400, detail=f"end_page 必须在 1 到 {total_pages} 之间")
        if start_page > end_page:
            raise HTTPException(status_code=400, detail="start_page 不能大于 end_page")

        start_index = start_page - 1
        end_index = end_page - 1
        process_page_count = end_index - start_index + 1
        page_texts, ocr_pages = _extract_page_texts(doc, start_index, end_index)
        
        # Determine pages to preview (samples)
        max_preview_pages = 20
        if process_page_count <= max_preview_pages:
            sample_indexes = set(range(start_index, end_index + 1))
        else:
            sample_indexes = {
                start_index,
                start_index + (process_page_count - 1) // 2,
                end_index,
            }
            step = process_page_count / max_preview_pages
            for i in range(max_preview_pages):
                idx = int(start_index + i * step)
                if start_index <= idx <= end_index:
                    sample_indexes.add(idx)

        sample_pages: list[dict[str, Any]] = []
        for i in sorted(sample_indexes):
            # Find the corresponding text from page_texts which already includes OCR results
            text = ""
            for pt in page_texts:
                if pt["page"] == i + 1:
                    text = pt["text"]
                    break
            sample_pages.append({"page": i + 1, "chars": len(text), "preview": text[:1000]})

    try:
        messages = _build_text_messages(page_texts)
        completion = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.1,
            max_tokens=8192,
        )
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"DeepSeek 调用失败: {error}") from error
    content = completion.choices[0].message.content or ""
    payload = _extract_json_payload(content)
    debug_payload = {
        "provider": "deepseek",
        "model": model,
        "input_mode": input_mode,
        "start_page": start_page,
        "end_page": end_page,
        "ocr_text_pages": len(page_texts),
        "raw_llm_request_messages": messages,
        "raw_llm_response": content[:12000],
        "normalized_payload_preview": payload,
    }

    raw_questions = payload.get("questions", [])
    if not isinstance(raw_questions, list):
        raise HTTPException(status_code=502, detail="DeepSeek 返回 questions 字段格式错误")

    grouped_questions: dict[str, list[dict[str, Any]]] = {
        "single_choice": [],
        "multiple_choice": [],
        "true_false": [],
        "short_answer": [],
        "unknown": [],
    }
    candidate_questions: list[dict[str, Any]] = []

    for item in raw_questions:
        if not isinstance(item, dict):
            continue
        question_type = _normalize_question_type(str(item.get("type", "")))
        normalized_question, normalized_answer, normalized_analysis = normalize_question_payload(
            question_type,
            question=item.get("question", ""),
            answer=item.get("answer", ""),
            analysis=item.get("analysis", ""),
        )
        normalized = {
            "question_no": str(item.get("question_no", "")).strip(),
            "type": question_type,
            "question": normalized_question,
            "options": [str(x).strip() for x in item.get("options", []) if str(x).strip()],
            "answer": normalized_answer,
            "analysis": normalized_analysis,
        }
        if is_missing_text(normalized["question"]) or is_missing_text(normalized["answer"]):
            continue
        candidate_questions.append(normalized)
        grouped_questions[question_type].append(normalized)

    question_summary = _build_question_summary(grouped_questions)
    processed_page_count = end_page - start_page + 1

    return {
        "stats": {
            "page_count": 0,
            "processed_start_page": start_page,
            "processed_end_page": end_page,
            "processed_page_count": processed_page_count,
            "total_chars": 0,
            "avg_chars_per_page": 0,
            "max_chars_per_page": 0,
            "empty_pages": 0,
        },
        "extraction": {
            "mode": "deepseek",
            "native_text_pages": 0,
            "ocr_available": True,
            "ocr_error": "",
            "ai_model": model,
            "ai_image_pages": processed_page_count,
            "ai_input_mode": input_mode,
            "ocr_used_pages": ocr_pages if input_mode == "text_fallback" else 0,
        },
        "samples": sample_pages,
        "question_summary": question_summary,
        "grouped_questions": grouped_questions,
        "candidate_questions": candidate_questions,
        "ocr_texts": page_texts,
        **({"debug": debug_payload} if INCLUDE_DEEPSEEK_DEBUG else {}),
    }
