import json as _json
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.path_service import get_active_path, get_merged_steps
from app.config import settings
from app.utils.sse import sse_event, sse_done
from openai import OpenAI

router = APIRouter(prefix="/api/ai", tags=["AI伴学"])
security = HTTPBearer()


class TutorRequest(BaseModel):
    question: str
    context: dict = {}


@router.post("/tutor")
async def ai_tutor(
    req: TutorRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """AI伴学对话接口 — 结合当前关卡和画像给出针对性解答"""
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)

    # 画像摘要
    portrait = {
        "cognitive_style": profile.cognitive_style or "未设置",
        "learning_pace": profile.learning_pace or "适中",
        "weak_point_pref": str(profile.weak_point_pref)[:200] if profile.weak_point_pref else "暂无",
    }

    # 当前关卡信息
    current_stage = req.context.get("currentStage", {})
    stage_title = current_stage.get("title", "未知关卡")
    stage_keywords = current_stage.get("keywords", [])
    stage_checkpoint = current_stage.get("checkpoint", "")
    stage_score = current_stage.get("score", "未挑战")

    question = req.question

    prompt = f"""你是「智程 AI伴学」助手，专门在学习路径中为学生提供陪伴式辅导。

## 学生画像
- 认知风格：{portrait['cognitive_style']}
- 学习节奏：{portrait['learning_pace']}
- 薄弱点：{portrait['weak_point_pref']}

## 当前关卡
- 关卡名称：{stage_title}
- 核心关键词：{', '.join(stage_keywords) if stage_keywords else '无'}
- 检查点：{stage_checkpoint}
- 上次得分：{stage_score}

## 学生提问
{question}

## 回答要求
1. 先直接回答问题核心
2. 将答案与当前关卡的「{stage_title}」关联起来，说明这个知识点在关卡中的作用
3. 如果学生之前得分较低（<70），重点針對薄弱点给出额外提示
4. 结尾给一句鼓励的话
5. 回答控制在200字以内，精炼实用
6. 用 Markdown 格式，可用代码块/列表/加粗"""

    client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)

    async def generate():
        yield sse_event("status", {"status": "thinking"})
        try:
            stream = client.chat.completions.create(
                model=settings.deepseek_model,
                messages=[
                    {"role": "system", "content": "你是智程AI伴学助手，回答精炼、有针对性、温暖鼓励。"},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.5, max_tokens=600, stream=True,
            )
            full = ""
            for chunk in stream:
                if chunk.choices[0].delta.content:
                    c = chunk.choices[0].delta.content
                    full += c
                    yield sse_event("chunk", {"content": c})
            yield sse_event("done", {"full": full})
        except Exception as e:
            yield sse_event("error", {"message": str(e)})
        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.get("/insights")
def get_insights(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """获取画像洞察摘要"""
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)

    insights = []
    weak = profile.weak_point_pref
    if isinstance(weak, str):
        try: weak = _json.loads(weak)
        except: pass
    if isinstance(weak, dict) and weak:
        top_weak = list(weak.keys())[0]
        insights.append(f"薄弱环节「{top_weak}」建议针对性加强练习")
    elif isinstance(weak, list) and weak:
        insights.append(f"你曾在「{weak[0]}」上反复出错，需要特别关注")

    pace = profile.learning_pace or "适中"
    if pace == "快速":
        insights.append("学习节奏较快，适当放慢有助于深度理解")
    elif pace == "细致":
        insights.append("你的细致风格适合打牢基础，继续保持")

    style = profile.cognitive_style or ""
    if "视觉" in str(style):
        insights.append("你是视觉型学习者，思维导图和图表对你会很有帮助")
    elif "动手" in str(style):
        insights.append("动手实践是你的强项，多跑代码会事半功倍")

    # 关卡相关
    lp = get_active_path(db, user.id)
    if lp:
        merged = get_merged_steps(lp)
        in_progress = [s for s in merged if s.get("status") == "in_progress"]
        if in_progress:
            insights.append(f"当前有 {len(in_progress)} 个关卡正在挑战中")
        completed = [s for s in merged if s.get("status") == "completed"]
        if completed:
            insights.append(f"已通关 {len(completed)}/{len(merged)} 关，继续加油")

    if len(insights) < 2:
        insights.append("开始挑战关卡，我会实时为你分析学习状态")
        insights.append("试着点击「讲解一下」按钮，让我帮你理解当前关卡")

    return {"code": 200, "data": {"insights": insights[:4]}, "message": "ok"}
