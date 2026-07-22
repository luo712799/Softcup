"""
Seedance AI 教学视频与动画生成客户端
火山方舟 Seedance 2.0 视频生成 API
文档: https://www.volcengine.com/docs/82379/1520757

调用流程: POST 创建任务 → GET 轮询状态 → 获取 video_url
"""
import asyncio, logging
import httpx
from app.config import settings

logger = logging.getLogger("seedance")

ARK_BASE = "https://ark.cn-beijing.volces.com/api/v3"
CREATE_URL = f"{ARK_BASE}/contents/generations/tasks"
QUERY_URL = f"{ARK_BASE}/contents/generations/tasks"  # + /{task_id}

# 用户已创建的推理接入点（Endpoint ID）
SEEDANCE_ENDPOINT = "ep-m-20260705170350-7fhhf"


async def generate_seedance_video(
    prompt: str,
    duration: int = 5,
    style: str = "educational",
    model: str = "fast",
) -> dict:
    """
    调用 Seedance 模型生成教学动画视频。

    Args:
        prompt: 视频描述（中文不超过500字）
        duration: 视频时长（秒），4-15
        style: 视频风格（映射到prompt前缀）
        model: 模型选择 fast/pro/pro_15

    Returns:
        {"success": True, "video_url": "https://...", "task_id": "cgt-xxx"}
        或 {"success": False, "message": "错误信息"}
    """
    if not settings.volcengine_api_key:
        return {
            "success": False,
            "message": "Seedance 未配置：请在 .env 中设置 VOLCENGINE_API_KEY=ark-xxx",
        }

    model_id = SEEDANCE_ENDPOINT
    headers = {
        "Authorization": f"Bearer {settings.volcengine_api_key}",
        "Content-Type": "application/json",
    }

    # 教学场景优化提示词
    teaching_prompt = (
        f"教育类教学动画视频。{style}风格、画面清晰、节奏适中、适合学生观看。{prompt}"
    )
    if len(teaching_prompt) > 500:
        teaching_prompt = teaching_prompt[:497] + "..."

    async with httpx.AsyncClient(timeout=30) as client:
        try:
            # Step 1: 创建视频生成任务
            payload = {
                "model": model_id,
                "content": [{"type": "text", "text": teaching_prompt}],
                "ratio": "16:9",
                "duration": min(max(duration, 4), 15),
                "resolution": "720p",
                "watermark": False,
            }
            resp = await client.post(CREATE_URL, json=payload, headers=headers)

            if resp.status_code != 200:
                err_text = resp.text[:300]
                logger.error(f"Seedance create error: {resp.status_code} - {err_text}")
                return {
                    "success": False,
                    "message": f"Seedance API 返回错误 HTTP {resp.status_code}",
                }

            result = resp.json()
            task_id = result.get("id", "")
            if not task_id:
                return {
                    "success": False,
                    "message": f"未获取到任务ID: {result}",
                }

            logger.info(f"Seedance task created: {task_id}")

            # Step 2: 轮询等待生成完成（建议间隔5-15秒）
            for attempt in range(40):  # 最多等待 ≈ 200秒
                await asyncio.sleep(5)
                poll_resp = await client.get(
                    f"{QUERY_URL}/{task_id}", headers=headers
                )
                if poll_resp.status_code != 200:
                    continue

                poll = poll_resp.json()
                status = poll.get("status", "")

                if status == "succeeded":
                    content = poll.get("content", {})
                    video_url = content.get("video_url", "")
                    if video_url:
                        logger.info(f"Seedance video ready: {video_url[:60]}...")
                        return {
                            "success": True,
                            "video_url": video_url,
                            "task_id": task_id,
                            "model": model_id,
                        }
                    return {"success": False, "message": "视频生成成功但未获取到URL"}

                elif status == "failed":
                    err = poll.get("error", {})
                    return {
                        "success": False,
                        "message": f"视频生成失败: {err.get('message', str(err))}",
                    }

                elif status == "expired":
                    return {"success": False, "message": "视频生成任务已过期"}

            return {"success": False, "message": "视频生成超时（超过200秒）"}

        except httpx.ConnectError:
            return {"success": False, "message": "无法连接到火山方舟API (ark.cn-beijing.volces.com)"}
        except Exception as e:
            logger.error(f"Seedance error: {e}")
            return {"success": False, "message": f"Seedance调用失败: {str(e)}"}


def generate_demo_response(prompt: str, knowledge_points: list) -> dict:
    """演示降级方案：HTML动画页面"""
    kp_tags = "".join(
        f'<span class="tag">{kp}</span>' for kp in (knowledge_points or [])[:6]
    )
    html = f"""<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
<title>Seedance AI - {prompt[:20]}</title><meta name="viewport" content="width=device-width,initial-scale=1.0">
<style>*{{margin:0;padding:0;box-sizing:border-box}}
body{{background:linear-gradient(135deg,#0a0a2e,#1a1040);min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:sans-serif}}
.card{{background:rgba(255,255,255,.06);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:48px 40px;max-width:700px;width:90%;text-align:center}}
.icon{{font-size:72px;animation:float 2s ease-in-out infinite}}
@keyframes float{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(-12px)}}}}
.title{{font-size:28px;font-weight:700;background:linear-gradient(135deg,#667eea,#a78bfa);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin:16px 0}}
.desc{{color:rgba(255,255,255,.7);line-height:1.8;margin-bottom:20px}}
.tags{{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:24px}}
.tag{{padding:6px 16px;border-radius:20px;font-size:13px;background:rgba(102,126,234,.15);color:#a78bfa;border:1px solid rgba(102,126,234,.25)}}
.foot{{font-size:12px;color:rgba(255,255,255,.3)}}</style></head><body>
<div class="card"><div class="icon">🎬</div><div class="title">Seedance AI 教学动画</div>
<div class="desc">{prompt}</div><div class="tags">{kp_tags}</div>
<div class="foot">演示模式 · 配置 VOLCENGINE_API_KEY 启用真实 AI 视频生成</div></div></body></html>"""
    return {"success": True, "video_url": None, "html": html, "mode": "demo"}
