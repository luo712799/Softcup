"""视觉识别工具 — 调用阿里百炼 Qwen-VL OCR 提取图片文字"""
import base64
import logging
from app.config import settings

logger = logging.getLogger("uvicorn")

DASHSCOPE_API_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"


def extract_text_from_image(image_base64: str) -> str | None:
    """
    调用阿里百炼 qwen-vl-plus 模型，从图片中提取文字。
    返回纯文本 OCR 结果，失败返回 None。
    """
    if not settings.dashscope_api_key or settings.dashscope_api_key.startswith("sk-你的"):
        logger.warning("DASHSCOPE_API_KEY 未配置，跳过 OCR")
        return None

    try:
        import httpx

        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                DASHSCOPE_API_URL,
                headers={
                    "Authorization": f"Bearer {settings.dashscope_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "qwen-vl-plus",
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "image_url",
                                    "image_url": {"url": f"data:image/png;base64,{image_base64}"},
                                },
                                {
                                    "type": "text",
                                    "text": "请提取图片中的所有文字内容，只返回提取的文字，不要添加额外说明。如果图片中没有文字，返回'未识别到文字'。",
                                },
                            ],
                        }
                    ],
                    "max_tokens": 2000,
                },
            )

            if resp.status_code != 200:
                logger.error(f"Qwen-VL API 错误: {resp.status_code} {resp.text[:500]}")
                return None

            result = resp.json()
            content = result.get("choices", [{}])[0].get("message", {}).get("content", "")
            return content.strip() if content else None

    except Exception as e:
        logger.error(f"Qwen-VL 调用异常: {e}")
        return None


def encode_image_to_base64(file_path: str) -> str:
    """读取图片文件并编码为 base64 字符串"""
    with open(file_path, "rb") as f:
        return base64.b64encode(f.read()).decode("utf-8")
