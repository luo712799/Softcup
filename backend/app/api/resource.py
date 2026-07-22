import asyncio
import json as _json
import time
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

# 关键词提取缓存（避免每次页面加载都调 LLM）
_keyword_cache: dict[int, tuple[float, list[dict]]] = {}
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, field_validator
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.resource_service import save_resource, get_resources, get_resource_by_id
from app.agents.quiz_agent import QuizAgent
from app.agents.doc_agent import DocAgent
from app.agents.code_agent import CodeAgent
from app.models.resource import Resource
from app.schemas.resource import ResourceGenerateRequest
from app.utils.sse import sse_event, sse_done

def _parse_json_field(value):
    if isinstance(value, str):
        try:
            return _json.loads(value)
        except (_json.JSONDecodeError, TypeError):
            return value
    return value

router = APIRouter(prefix="/api/resources", tags=["资源"])
security = HTTPBearer()

@router.post("/generate")
async def generate_resources(
    request: Request,
    db: Session = Depends(get_db),
):
    # Read body first before any auth dependency consumes it
    try:
        body = await request.json()
    except Exception:
        from fastapi.responses import JSONResponse
        return JSONResponse({"code": 400, "data": None, "message": "请求体格式错误"}, status_code=400)

    # Manually extract token from header
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        from fastapi.responses import JSONResponse
        return JSONResponse({"code": 401, "data": None, "message": "未登录"}, status_code=401)
    token_str = auth_header[7:]
    user = get_current_user(db, token_str)
    knowledge_points = body.get("knowledge_points", [])
    resource_types = body.get("resource_types", [])
    difficulty = body.get("difficulty", "intermediate")
    count = max(1, min(body.get("count", 3), 10))

    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "knowledge_base": _parse_json_field(profile.knowledge_base),
        "cognitive_style": profile.cognitive_style,
        "weak_point_pref": _parse_json_field(profile.weak_point_pref),
        "learning_goal": _parse_json_field(profile.learning_goal),
    }

    async def generate():
        from app.utils.content_filter import filter_content, sanitize_content

        yield sse_event("agent_status", {"agent": "orchestrator", "status": "started"})

        for rt in resource_types:
            yield sse_event("agent_status", {"agent": f"{rt}_agent", "status": "generating"})

            if rt == "quiz":
                agent = QuizAgent()
                for i in range(count):
                    difficulty_variants = ["beginner", "intermediate", "advanced"]
                    diff = difficulty_variants[i % 3] if count > 1 else difficulty
                    full = ""
                    yield sse_event("agent_status", {"agent": "quiz_agent", "status": f"正在生成第{i+1}份练习题({diff})..."})
                    for chunk in agent.generate(profile_dict, knowledge_points, diff):
                        full += chunk
                        yield sse_event("content_chunk", {"agent": "quiz_agent", "chunk": chunk})
                    check = filter_content(full)
                    if not check["passed"]:
                        full = sanitize_content(full)
                    if check["hallucination"]["risk_level"] == "high":
                        yield sse_event("warning", {"message": "内容可能包含不确定信息，请核实", "risk": check["hallucination"]})
                    resource = save_resource(db, user.id, "quiz",
                        f"{'、'.join(knowledge_points[:2])} 练习题({diff})", full,
                        knowledge_points, diff, "quiz_agent")
                    yield sse_event("resource_ready", {"type": "quiz", "id": resource.id, "title": resource.title,
                                                        "index": i+1, "total": count})

            elif rt == "doc":
                agent = DocAgent()
                for i in range(count):
                    difficulty_variants = ["beginner", "intermediate", "advanced"]
                    diff = difficulty_variants[i % 3] if count > 1 else difficulty
                    full = ""
                    yield sse_event("agent_status", {"agent": "doc_agent", "status": f"正在生成第{i+1}份文档({diff})..."})
                    for chunk in agent.generate(profile_dict, knowledge_points, diff):
                        full += chunk
                        yield sse_event("content_chunk", {"agent": "doc_agent", "chunk": chunk})
                    check = filter_content(full)
                    if not check["passed"]:
                        full = sanitize_content(full)
                    if check["hallucination"]["risk_level"] == "high":
                        yield sse_event("warning", {"message": "内容可能包含不确定信息，请核实", "risk": check["hallucination"]})
                    resource = save_resource(db, user.id, "doc",
                        f"{'、'.join(knowledge_points[:2])} 学习文档({diff})", full,
                        knowledge_points, diff, "doc_agent")
                    yield sse_event("resource_ready", {"type": "doc", "id": resource.id, "title": resource.title,
                                                        "index": i+1, "total": count})

            elif rt == "code":
                agent = CodeAgent()
                for i in range(count):
                    difficulty_variants = ["beginner", "intermediate", "advanced"]
                    diff = difficulty_variants[i % 3] if count > 1 else difficulty
                    full = ""
                    yield sse_event("agent_status", {"agent": "code_agent", "status": f"正在生成第{i+1}份代码案例({diff})..."})
                    for chunk in agent.generate(profile_dict, knowledge_points, diff):
                        full += chunk
                        yield sse_event("content_chunk", {"agent": "code_agent", "chunk": chunk})
                    check = filter_content(full)
                    if not check["passed"]:
                        full = sanitize_content(full)
                    if check["hallucination"]["risk_level"] == "high":
                        yield sse_event("warning", {"message": "内容可能包含不确定信息，请核实", "risk": check["hallucination"]})
                    resource = save_resource(db, user.id, "code",
                        f"{'、'.join(knowledge_points[:2])} 代码案例({diff})", full,
                        knowledge_points, diff, "code_agent")
                    yield sse_event("resource_ready", {"type": "code", "id": resource.id, "title": resource.title,
                                                        "index": i+1, "total": count})

            elif rt == "mindmap":
                from app.agents.multimodal_agent import MultimodalAgent
                agent = MultimodalAgent()
                for i in range(count):
                    yield sse_event("agent_status", {"agent": "multimodal_agent", "status": f"正在生成第{i+1}份思维导图..."})
                    # Use different focus points for variety
                    focus_kp = knowledge_points[i % len(knowledge_points):] if count > 1 else knowledge_points
                    mindmap_content = agent.generate_mindmap(focus_kp if focus_kp else knowledge_points, "")
                    full = mindmap_content
                    yield sse_event("content_chunk", {"agent": "multimodal_agent", "chunk": full})
                    resource = save_resource(db, user.id, "mindmap",
                        f"{'、'.join(knowledge_points[:2])} 思维导图(第{i+1}份)", full,
                        knowledge_points, difficulty, "multimodal_agent")
                    yield sse_event("resource_ready", {"type": "mindmap", "id": resource.id, "title": resource.title,
                                                        "index": i+1, "total": count})

            elif rt == "video":
                from app.agents.multimodal_agent import MultimodalAgent
                from app.services.video_service import generate_video, parse_scenes_from_script
                from app.utils.seedance_client import generate_seedance_video, generate_demo_response
                agent = MultimodalAgent()
                for i in range(count):
                    student_level = profile.learning_pace or "intermediate"
                    prompt_text = f"请生成关于{'和'.join(knowledge_points[:3])}的教学动画视频，{student_level}难度"
                    # Step 1: Generate video script via LLM (streaming)
                    yield sse_event("agent_status", {"agent": "video_agent", "status": "thinking"})
                    script_content = ""
                    for chunk in agent.generate_video_script_stream(knowledge_points, student_level):
                        script_content += chunk
                        yield sse_event("content_chunk", {"agent": "video_agent", "chunk": chunk})
                    # Step 2: Try Seedance AI video generation first
                    seedance_result = await generate_seedance_video(prompt_text)
                    if seedance_result.get("success") and seedance_result.get("video_url"):
                        resource = save_resource(db, user.id, "video",
                            f"{'、'.join(knowledge_points[:2])} Seedance动画(第{i+1}份)",
                            script_content, knowledge_points, difficulty, "seedance_agent")
                        resource.file_url = seedance_result["video_url"]
                        db.commit()
                        yield sse_event("video_ready", {
                            "id": resource.id, "url": seedance_result["video_url"],
                            "mode": "seedance", "scenes": 1, "title": resource.title,
                        })
                    else:
                        # Step 3: Fallback — HTML video + demo animation
                        demo = generate_demo_response(prompt_text, knowledge_points)
                        resource = save_resource(db, user.id, "video",
                            f"{'、'.join(knowledge_points[:2])} Seedance演示动画(第{i+1}份)",
                            demo.get("html", script_content), knowledge_points, difficulty, "seedance_demo")
                        resource.content = demo.get("html", script_content)
                        db.commit()
                        yield sse_event("video_ready", {
                            "id": resource.id, "mode": "demo", "scenes": 1, "title": resource.title,
                            "url": f"/api/resources/video/{resource.id}",
                        })

            yield sse_event("agent_status", {"agent": f"{rt}_agent", "status": "completed"})

        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")

@router.get("")
def list_resources(
    resource_type: str = None, difficulty: str = None,
    page: int = 1, page_size: int = 20,
    credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    result = get_resources(db, user.id, resource_type, difficulty, page, page_size)
    items = [{
        "id": r.id, "resource_type": r.resource_type.value, "title": r.title,
        "content": r.content, "file_url": r.file_url,
        "difficulty": r.difficulty.value, "generated_by": r.generated_by,
        "knowledge_points": _parse_json_field(r.knowledge_points), "group_id": r.group_id, "created_at": str(r.created_at),
    } for r in result["items"]]
    return {"code": 200, "data": {"items": items, "total": result["total"]}, "message": "ok"}

@router.get("/check_reminder")
def check_reminder(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    pace = profile.learning_pace or "适中"
    if pace not in ("快速", "适中"):
        return {"code": 200, "data": {"show_reminder": False}, "message": "ok"}

    # 检查最新资源时间
    from datetime import datetime, timedelta
    latest = db.query(Resource).filter(Resource.user_id == user.id).order_by(Resource.created_at.desc()).first()
    if not latest or not latest.created_at:
        return {"code": 200, "data": {"show_reminder": True, "old_topic": "基础知识", "recommend_action": "你还没有生成过学习资源，是否开始第一次学习？"}, "message": "ok"}

    days_since = (datetime.utcnow() - latest.created_at).days
    if days_since < 3:
        return {"code": 200, "data": {"show_reminder": False}, "message": "ok"}

    # 提取上次学习主题
    topic = "基础知识"
    kps = _parse_json_field(latest.knowledge_points)
    if isinstance(kps, list) and kps:
        topic = str(kps[0])
    elif latest.title:
        topic = latest.title.replace(" - 学习文档", "").replace(" - 练习题", "")[:20]

    return {"code": 200, "data": {
        "show_reminder": True,
        "old_topic": topic,
        "recommend_action": f"你已经 {days_since} 天没有深度学习了，是否复习一下「{topic}」？",
    }, "message": "ok"}


@router.get("/tutoring_keywords")
def get_tutoring_keywords(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    from app.models.conversation import Conversation, MessageRole
    history = db.query(Conversation).filter(
        Conversation.user_id == user.id, Conversation.role == MessageRole.user
    ).order_by(Conversation.created_at.desc()).limit(5).all()

    if not history:
        return {"code": 200, "data": {"has_history": False, "keywords": [], "message": ""}, "message": "ok"}

    # ── 缓存检查：如果最新对话没变，直接返回缓存 ──
    latest_ts = history[0].created_at.timestamp() if history[0].created_at else 0.0
    cache_entry = _keyword_cache.get(user.id)
    if cache_entry and cache_entry[0] >= latest_ts:
        cached = cache_entry[1]
        return {"code": 200, "data": {"has_history": True, "keywords": cached, "message": "检测到您最近在辅导中重点关注了相关概念"}, "message": "ok"}

    questions = " | ".join([(h.content or "")[:100] for h in history])
    try:
        from app.agents.plan_agent import PlanAgent
        agent = PlanAgent()
        resp = agent.client.chat.completions.create(
            model=agent.model, temperature=0.3, max_tokens=200,
            messages=[{"role": "system", "content": "你是一个知识点提取专家。请阅读学生的提问，提取3个核心知识点。严格按JSON格式输出，不要其他文字: [{\"name\":\"知识点\",\"description\":\"一句话简介(20字内)\"}]"},
                      {"role": "user", "content": f"从以下辅导提问中提取3个核心知识点，每个配一句简介: {questions}"}],
        )
        content = resp.choices[0].message.content.strip()
        if "```" in content: content = content.split("```")[1].split("```")[0].strip()
        import json as _j
        keywords = _j.loads(content) if content.startswith("[") else []
        if not isinstance(keywords, list): keywords = []
        keywords = [
            {"name": kw, "description": ""} if isinstance(kw, str)
            else {"name": kw.get("name", ""), "description": kw.get("description", "")}
            for kw in keywords
        ]
    except Exception:
        keywords = [{"name": (h.content or "")[:20], "description": "辅导提问涉及的知识点"} for h in history[:2]]

    # ── 写入缓存 ──
    _keyword_cache[user.id] = (latest_ts, keywords[:3])
    # 限制缓存大小（最多保留 50 个用户）
    if len(_keyword_cache) > 50:
        oldest = min(_keyword_cache.keys(), key=lambda k: _keyword_cache[k][0])
        del _keyword_cache[oldest]

    return {"code": 200, "data": {
        "has_history": True,
        "keywords": keywords[:3],
        "message": "检测到您最近在辅导中重点关注了相关概念",
    }, "message": "ok"}


@router.get("/recommendations")
def get_recommendations(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    weak = _parse_json_field(profile.weak_point_pref) if profile.weak_point_pref else None
    pace = profile.learning_pace or "适中"
    recs = []
    if weak:
        if isinstance(weak, dict):
            for k in list(weak.keys())[:2]:
                recs.append({"id": len(recs)+1, "icon": "target", "text": f"画像显示「{k}」是你的薄弱项，需要专项提升吗？", "topic": str(k)})
        elif isinstance(weak, list):
            for w in weak[:2]:
                recs.append({"id": len(recs)+1, "icon": "target", "text": f"检测到你在「{w}」方面存在短板，是否生成针对性资源包？", "topic": str(w)})
        elif isinstance(weak, str) and weak.strip():
            recs.append({"id": len(recs)+1, "icon": "target", "text": f"画像显示「{weak}」是你的薄弱项，需要专项提升吗？", "topic": weak})
    recent = get_resources(db, user.id, page_size=5)
    seen = set()
    for r in recent["items"]:
        kps = _parse_json_field(r.knowledge_points)
        if isinstance(kps, list):
            for kp in kps:
                if isinstance(kp, str) and len(kp) > 1 and kp not in seen:
                    seen.add(kp)
    for topic in list(seen)[:2]:
        if not any(r.get("topic") == topic for r in recs):
            recs.append({"id": len(recs)+1, "icon": "book", "text": f"近期学习了「{topic}」相关内容，是否继续深入？", "topic": topic})
    if len(recs) < 2:
        recs.append({"id": len(recs)+1, "icon": "zap", "text": f"根据你的学习节奏（{pace}），推荐生成专属资源包", "topic": "综合提升"})
    return {"code": 200, "data": {"recommendations": recs[:3]}, "message": "ok"}


class QuizAppendRequest(BaseModel):
    subject: str
    wrong_keywords: list[str] = []

@router.post("/quiz/append")
def append_quiz(req: QuizAppendRequest, credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    pace = profile.learning_pace or "适中"
    diff = "advanced" if pace == "快速" else "beginner" if pace == "细致" else "intermediate"
    count = 15 if diff == "advanced" else 10 if diff == "intermediate" else 3

    from app.agents.quiz_agent import QuizAgent
    agent = QuizAgent()
    kw = req.wrong_keywords if req.wrong_keywords else [req.subject]
    prompt = f"用户刚做完一套题，做错的知识点：{', '.join(kw)}。请避开上一轮的题型和问法，出 {count} 道新题。其中必须包含 3 道专门针对 {kw[0] if kw else req.subject} 的强化题。"

    full = ""
    for chunk in agent.generate({"learning_pace": pace}, kw, diff, count=count):
        full += chunk
    return {"code": 200, "data": {"content": full, "count": count}, "message": "ok"}


@router.delete("/group/{group_id}")
def delete_resource_pack(group_id: str, credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    count = db.query(Resource).filter(Resource.user_id == user.id, Resource.group_id == group_id).delete()
    db.commit()
    return {"code": 200, "data": {"deleted": count}, "message": f"已删除 {count} 份资源"}


@router.get("/{resource_id}")
def get_resource(resource_id: int, credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    r = get_resource_by_id(db, user.id, resource_id)
    if not r:
        raise HTTPException(status_code=404, detail="资源不存在")
    return {"code": 200, "data": {
        "id": r.id, "resource_type": r.resource_type.value, "title": r.title,
        "content": r.content, "file_url": r.file_url,
        "knowledge_points": _parse_json_field(r.knowledge_points), "difficulty": r.difficulty.value,
        "group_id": r.group_id, "generated_by": r.generated_by, "created_at": str(r.created_at),
    }, "message": "ok"}


# ── 自然语言生成资源（SSE 流式进度）──
class NaturalGenerateRequest(BaseModel):
    prompt: str

    @field_validator("prompt")
    @classmethod
    def validate_prompt(cls, v):
        if not v or len(v.strip()) < 2:
            raise ValueError("请输入至少2个字")
        return v.strip()


@router.post("/natural_generate")
async def natural_generate(
    req: NaturalGenerateRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    prompt = req.prompt
    import uuid

    async def generate():
        group_id = f"grp_{uuid.uuid4().hex[:8]}"

        # ── Step 1: PlanAgent 解析意图 ──
        yield sse_event("progress", {"step": "analyzing", "status": "generating", "message": "正在解析指令..."})
        from app.agents.plan_agent import PlanAgent
        plan_agent = PlanAgent()
        intent = plan_agent.parse_intent(prompt)
        subject = intent.get("subject", prompt[:20])
        weakness = intent.get("weakness", "未指定")
        types = intent.get("types", ["doc", "quiz"])

        # ── Step 2: 读取学生画像 ──
        from app.services.profile_service import get_or_create_profile
        profile = get_or_create_profile(db, user.id)
        profile_weakness = _parse_json_field(profile.weak_point_pref) if profile.weak_point_pref else ""

        # ── Step 3: 画像交叉校验 ──
        # 如果 PlanAgent 解析的 weakness 和画像不相关，清空 weakness
        profile_weakness_str = str(profile_weakness) if profile_weakness else ""
        if weakness != "未指定" and profile_weakness_str and weakness not in profile_weakness_str:
            weakness = "未指定"
        knowledge_points = [subject]
        if weakness != "未指定":
            knowledge_points.append(weakness)

        profile_dict = {
            "knowledge_base": _parse_json_field(profile.knowledge_base),
            "cognitive_style": profile.cognitive_style,
            "weak_point_pref": profile_weakness,
            "learning_goal": _parse_json_field(profile.learning_goal),
            "learning_pace": profile.learning_pace,
        }

        # ── Step 4: 并行调用多 Agent ──
        yield sse_event("progress", {"step": "generating_doc", "status": "generating", "message": f"正在为你生成「{subject}」学习资源..."})

        async def gen_doc():
            from app.agents.doc_agent import DocAgent
            agent = DocAgent()
            full = ""
            for chunk in agent.generate(profile_dict, knowledge_points, "intermediate"):
                full += chunk
            return ("doc", f"{subject} - 学习文档", full)

        async def gen_quiz():
            from app.agents.quiz_agent import QuizAgent
            agent = QuizAgent()
            # 自适应：根据画像学习节奏调整难度和题量
            pace = (profile.learning_pace or "适中")
            if pace == "快速":
                diff, qcount = "advanced", 8
            elif pace == "细致":
                diff, qcount = "beginner", 3
            else:
                diff, qcount = "intermediate", 5
            full = ""
            for chunk in agent.generate(profile_dict, knowledge_points, diff, count=qcount):
                full += chunk
            return ("quiz", f"{subject} - 练习题", full)

        async def gen_mindmap():
            from app.agents.multimodal_agent import MultimodalAgent
            agent = MultimodalAgent()
            full = agent.generate_mindmap(knowledge_points, "")
            return ("mindmap", f"{subject} - 思维导图", full)

        async def gen_code():
            from app.agents.code_agent import CodeAgent
            agent = CodeAgent()
            full = ""
            for chunk in agent.generate(profile_dict, knowledge_points, "intermediate"):
                full += chunk
            return ("code", f"{subject} - 代码案例", full)

        async def gen_video():
            from app.agents.multimodal_agent import MultimodalAgent
            from app.utils.seedance_client import generate_seedance_video, generate_demo_response
            prompt_text = f"教学动画视频：{subject}，适合学生观看学习"
            seedance_result = await generate_seedance_video(prompt_text)
            if seedance_result.get("success") and seedance_result.get("video_url"):
                video_item = {"title": f"{subject} - Seedance AI教学动画", "url": seedance_result["video_url"], "source": "seedance", "task_id": seedance_result.get("task_id")}
                return ("video", f"{subject} - Seedance AI教学动画", [video_item])
            # 降级：B站搜索
            try:
                videos = await asyncio.wait_for(
                    MultimodalAgent().search_videos_async(subject, 3),
                    timeout=12.0
                )
            except (asyncio.TimeoutError, Exception):
                videos = []
            return ("video", f"{subject} - B站教学视频", videos)

        # 全部资源并行生成（含视频搜索）
        type_agents = {"doc": gen_doc, "quiz": gen_quiz, "mindmap": gen_mindmap, "code": gen_code, "video": gen_video}

        tasks = [type_agents[t]() for t in types if t in type_agents]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        # ── Step 5: 保存资源 + 构建返回 ──
        generated_resources = []
        for i, result in enumerate(results):
            step_type = types[i] if i < len(types) else "doc"
            yield sse_event("progress", {
                "step": f"generating_{step_type}",
                "status": "generating",
                "message": f"正在保存{step_type}资源...",
            })

            if isinstance(result, Exception):
                yield sse_event("warning", {"message": f"{step_type}生成失败: {str(result)}"})
                continue

            rtype, title, content = result
            # 视频内容为列表，需序列化
            save_content = _json.dumps(content, ensure_ascii=False) if isinstance(content, list) else content
            try:
                resource = save_resource(
                    db, user.id, rtype, title, save_content,
                    knowledge_points, "intermediate", f"{rtype}_agent",
                    group_id=group_id
                )
                generated_resources.append({
                    "id": resource.id,
                    "resource_type": rtype,
                    "title": title,
                    "difficulty": "intermediate",
                    "generated_by": f"{rtype}_agent",
                })
            except Exception as e:
                yield sse_event("warning", {"message": f"保存{title}失败: {str(e)}"})

        # ── 画像闭环：连续生成高难度资源 → 自动提升学习节奏 ──
        from app.services.profile_service import update_profile
        recent = get_resources(db, user.id, page_size=10)
        advanced_count = sum(1 for r in recent["items"] if r.difficulty.value == "advanced")
        if advanced_count >= 3 and profile_dict.get("learning_pace") != "快速":
            update_profile(db, user.id, {"learning_pace": "快速"})

        yield sse_event("result", {
            "group_id": group_id,
            "resources": generated_resources,
            "message": f"已为你生成 {len(generated_resources)} 份「{subject}」学习资源",
        })
        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")


# ── 智能拆单：返回学习模式建议 ──
class PlanRequest(BaseModel):
    user_intent: str

@router.post("/plan")
def plan_resources(
    req: PlanRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    from app.agents.plan_agent import PlanAgent
    agent = PlanAgent()
    intent = agent.parse_intent(req.user_intent)
    subject = intent.get("subject", req.user_intent[:20])
    weakness = intent.get("weakness", "未指定")

    # 读取画像
    from app.services.profile_service import get_or_create_profile
    profile = get_or_create_profile(db, user.id)
    pace = profile.learning_pace or "适中"

    # 根据画像推荐模式
    if pace == "快速":
        modes = [
            {"id": "all", "label": "全能冲刺", "desc": f"一次性生成{subject}全部5种资源", "icon": "zap", "types": ["doc","quiz","mindmap","code","video"]},
            {"id": "practice", "label": "实战刷题", "desc": "生成练习题+代码案例", "icon": "target", "types": ["quiz","code"]},
            {"id": "quick_read", "label": "快速通读", "desc": "生成文档+思维导图", "icon": "book", "types": ["doc","mindmap"]},
        ]
    elif pace == "细致":
        modes = [
            {"id": "quick_read", "label": "仔细研读", "desc": f"深入理解{subject}核心概念", "icon": "book", "types": ["doc","mindmap","quiz"]},
            {"id": "practice", "label": "精准练习", "desc": "针对薄弱点专项训练", "icon": "target", "types": ["quiz","code"]},
            {"id": "all", "label": "全面攻克", "desc": "全套资源一网打尽", "icon": "zap", "types": ["doc","quiz","mindmap","code","video"]},
        ]
    else:
        modes = [
            {"id": "quick_read", "label": "快速通读", "desc": f"了解{subject}基础知识", "icon": "book", "types": ["doc","mindmap"]},
            {"id": "practice", "label": "实战刷题", "desc": "通过练习巩固知识", "icon": "target", "types": ["quiz","code"]},
            {"id": "all", "label": "深度拓展", "desc": "生成全部5种资源", "icon": "zap", "types": ["doc","quiz","mindmap","code","video"]},
        ]

    return {"code": 200, "data": {"subject": subject, "modes": modes}, "message": "ok"}


# ── 断路保护版生成 ──
class GenerateByPlanRequest(BaseModel):
    subject: str
    types: list[str]

@router.post("/generate_by_plan")
async def generate_by_plan(
    req: GenerateByPlanRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    subject = req.subject
    types = req.types
    import uuid

    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "knowledge_base": _parse_json_field(profile.knowledge_base),
        "cognitive_style": profile.cognitive_style,
        "weak_point_pref": _parse_json_field(profile.weak_point_pref),
        "learning_goal": _parse_json_field(profile.learning_goal),
        "learning_pace": profile.learning_pace,
    }
    pace = profile.learning_pace or "适中"

    # 自适应难度
    if pace == "快速": diff = "advanced"
    elif pace == "细致": diff = "beginner"
    else: diff = "intermediate"

    async def gen_with_timeout(name: str, coro, timeout: float = 60.0):
        try:
            return await asyncio.wait_for(coro, timeout=timeout)
        except (asyncio.TimeoutError, Exception) as e:
            import logging, traceback
            logging.getLogger("uvicorn").error(f"[{name}] 生成失败: {e}\n{traceback.format_exc()}")
            return ("error", name, str(e))

    async def generate():
        group_id = f"grp_{uuid.uuid4().hex[:8]}"
        yield sse_event("progress", {"step": "planning", "agent": "PlanAgent", "pct": 5,
            "message": f"解析完成，准备生成「{subject}」"})

        # ── 首批：文档/题库/导图/代码 并行生成 ──
        core_tasks = []
        core_names = []

        if "doc" in types:
            async def do_doc():
                def _run(): from app.agents.doc_agent import DocAgent; return "".join(DocAgent().generate(profile_dict, [subject], diff))
                return ("doc", f"{subject} - 学习文档", await asyncio.to_thread(_run))
            core_tasks.append(gen_with_timeout("DocAgent", do_doc())); core_names.append("doc")

        if "quiz" in types:
            qcount = 10
            async def do_quiz():
                def _run(): from app.agents.quiz_agent import QuizAgent; return "".join(QuizAgent().generate(profile_dict, [subject], diff, count=qcount))
                return ("quiz", f"{subject} - 练习题", await asyncio.to_thread(_run))
            core_tasks.append(gen_with_timeout("QuizAgent", do_quiz())); core_names.append("quiz")

        if "mindmap" in types:
            async def do_mindmap():
                def _run(): from app.agents.multimodal_agent import MultimodalAgent; return MultimodalAgent().generate_mindmap([subject], "")
                return ("mindmap", f"{subject} - 思维导图", await asyncio.to_thread(_run))
            core_tasks.append(gen_with_timeout("MindMapAgent", do_mindmap())); core_names.append("mindmap")

        if "code" in types:
            async def do_code():
                def _run(): from app.agents.code_agent import CodeAgent; return "".join(CodeAgent().generate(profile_dict, [subject], diff))
                return ("code", f"{subject} - 代码案例", await asyncio.to_thread(_run))
            core_tasks.append(gen_with_timeout("CodeAgent", do_code())); core_names.append("code")

        if "video" in types:
            async def do_video():
                from app.agents.multimodal_agent import MultimodalAgent
                from app.utils.seedance_client import generate_seedance_video
                prompt_text = f"教学动画视频：{subject}，适合学生观看学习"
                seedance_result = await generate_seedance_video(prompt_text)
                if seedance_result.get("success") and seedance_result.get("video_url"):
                    video_item = {"title": f"{subject} - Seedance AI动画", "url": seedance_result["video_url"], "source": "seedance"}
                    return ("video", f"{subject} - Seedance AI动画", [video_item])
                try:
                    videos = await asyncio.wait_for(MultimodalAgent().search_videos_async(subject, 5), timeout=8.0)
                except (asyncio.TimeoutError, Exception):
                    videos = []
                return ("video", f"{subject} - 教学视频", videos)
            core_tasks.append(gen_with_timeout("VideoAgent", do_video(), timeout=10.0)); core_names.append("video")

        # 并行跑全部 Agent — as_completed 逐个推送，进度条平滑过渡
        futures = [asyncio.ensure_future(t) for t in core_tasks]
        total = len(futures)
        done_count = 0

        for future in asyncio.as_completed(futures):
            try:
                result = await future
            except Exception:
                result = ("error", "unknown", "agent crashed")
            done_count += 1
            # 每完成一个 Agent 立即推送进度（pct: 15~95）
            pct = 15 + int((done_count / total) * 80)
            agent = result[0] if isinstance(result, tuple) else "?"
            yield sse_event("progress", {"step": f"done_{agent}", "agent": f"{agent}_agent",
                "message": f"{agent} 生成完毕 ({done_count}/{total})", "pct": min(pct, 95)})

        # 收集结果并处理
        results = []
        for f in futures:
            try:
                results.append(await f)
            except Exception as e:
                results.append(("error", "unknown", str(e)))

        try:
            generated = []
            failed_count = 0
            for i, result in enumerate(results):
                agent_name = core_names[i] if i < len(core_names) else f"Agent{i}"
                if isinstance(result, tuple) and result[0] != "error":
                    rtype, title, content = result
                    save_content = _json.dumps(content, ensure_ascii=False) if isinstance(content, list) else content
                    try:
                        resource = save_resource(db, user.id, rtype, title, save_content, [subject], diff, f"{rtype}_agent", group_id=group_id)
                        generated.append({"id": resource.id, "resource_type": rtype, "title": title, "difficulty": diff, "generated_by": f"{rtype}_agent"})
                    except Exception as ex:
                        failed_count += 1
                        yield sse_event("warning", {"agent": agent_name, "message": f"{agent_name} 保存失败: {ex}"})
                else:
                    failed_count += 1
                    err_detail = result[2] if len(result) > 2 else "未知错误"
                    yield sse_event("warning", {"agent": agent_name, "message": f"{agent_name} 生成失败: {err_detail[:120]}"})

            # 断路保护
            if len(generated) < 1:
                yield sse_event("error", {"message": "生成失败，请重试"})
                yield sse_done()
                return

            # 画像闭环
            from app.services.profile_service import update_profile
            recent = get_resources(db, user.id, page_size=10)
            advanced_count = sum(1 for r in recent["items"] if r.difficulty.value == "advanced")
            if advanced_count >= 3 and profile_dict.get("learning_pace") != "快速":
                update_profile(db, user.id, {"learning_pace": "快速"})

            db.commit()

            yield sse_event("result", {
                "group_id": group_id,
                "resources": generated,
                "message": f"已生成 {len(generated)} 份「{subject}」资源",
            })
            yield sse_done()
        except Exception as e:
            import traceback
            yield sse_event("error", {"message": f"服务器内部错误: {str(e)}", "trace": traceback.format_exc()})
            yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.get("/{resource_id}/download")
def download_resource(resource_id: int, format: str = "md",
                      credentials: HTTPAuthorizationCredentials = Depends(security),
                      db: Session = Depends(get_db)):
    """下载资源为 Markdown 或 Word 格式"""
    from fastapi.responses import Response
    user = get_current_user(db, credentials.credentials)
    r = get_resource_by_id(db, user.id, resource_id)
    if not r:
        raise HTTPException(status_code=404, detail="资源不存在")

    content = r.content or ""
    title = r.title or "学习资源"

    if format == "md":
        return Response(
            content=content.encode("utf-8"),
            media_type="text/markdown; charset=utf-8",
            headers={"Content-Disposition": f"attachment; filename={title}.md"},
        )
    elif format == "docx":
        from docx import Document
        from docx.shared import Pt, Inches, RGBColor
        from docx.enum.text import WD_ALIGN_PARAGRAPH
        import re

        doc = Document()
        # 标题
        heading = doc.add_heading(title, level=1)
        doc.add_paragraph(f"生成时间: {r.created_at.strftime('%Y-%m-%d %H:%M') if r.created_at else ''}")

        # 简单 Markdown → Word 转换
        lines = content.split('\n')
        in_code = False
        for line in lines:
            if line.startswith('```'):
                in_code = not in_code
                continue
            if in_code:
                p = doc.add_paragraph(line)
                run = p.runs[0] if p.runs else p.add_run(line)
                run.font.name = 'Courier New'
                run.font.size = Pt(9)
                continue
            if line.startswith('## '):
                doc.add_heading(line[3:], level=2)
            elif line.startswith('### '):
                doc.add_heading(line[4:], level=3)
            elif line.startswith('# '):
                doc.add_heading(line[2:], level=2)
            elif line.startswith('- ') or line.startswith('* '):
                doc.add_paragraph(line[2:], style='List Bullet')
            elif line.startswith('1. ') or re.match(r'^\d+\. ', line):
                doc.add_paragraph(re.sub(r'^\d+\.\s*', '', line), style='List Number')
            elif line.strip():
                doc.add_paragraph(line.strip())

        from io import BytesIO
        buf = BytesIO()
        doc.save(buf)
        buf.seek(0)
        return Response(
            content=buf.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f"attachment; filename={title}.docx"},
        )
    else:
        raise HTTPException(status_code=400, detail="不支持的格式，请使用 md 或 docx")


@router.delete("/{resource_id}")
def delete_resource(resource_id: int, credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, credentials.credentials)
    r = get_resource_by_id(db, user.id, resource_id)
    if not r:
        raise HTTPException(status_code=404, detail="资源不存在")
    db.delete(r)
    db.commit()
    return {"code": 200, "message": "删除成功"}


class BatchDeleteRequest(BaseModel):
    group_ids: list[str]


@router.post("/batch-delete")
def batch_delete(
    req: BatchDeleteRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    count = 0
    for gid in req.group_ids:
        resources = db.query(Resource).filter(
            Resource.user_id == user.id, Resource.group_id == gid
        ).all()
        for r in resources:
            db.delete(r)
            count += 1
    db.commit()
    return {"code": 200, "data": {"deleted": count}, "message": f"已删除 {count} 份资源"}




@router.post("/seedance")
async def generate_seedance_video_endpoint(
    request: Request,
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    """
    Seedance AI 教学视频生成：
    输入知识点描述 → Seedance 模型生成教学动画视频
    """
    from fastapi.responses import StreamingResponse
    from app.utils.seedance_client import generate_seedance_video, generate_demo_response

    user = get_current_user(db, token.credentials)
    body = await request.json()
    knowledge_points = body.get("knowledge_points", [])
    prompt = body.get("prompt", "")
    duration = body.get("duration", 5)
    style = body.get("style", "educational")

    knowledge_points = body.get("knowledge_points", [])
    prompt = body.get("prompt", "")
    duration = body.get("duration", 5)
    style = body.get("style", "educational")

    if not prompt and knowledge_points:
        prompt = f"请生成一个关于{'和'.join(knowledge_points[:3])}的教学动画，适合学生观看学习"
    if not prompt:
        return {"code": 400, "data": None, "message": "请提供视频描述(prompt)或知识点(knowledge_points)"}

    async def generate():
        yield sse_event("agent_status", {"agent": "seedance", "status": "generating"})

        # 尝试调用 Seedance API
        result = await generate_seedance_video(prompt, duration, style)

        if result.get("success") and result.get("video_url"):
            # 真实视频生成成功
            resource = save_resource(db, user.id, "video",
                f"Seedance教学动画: {prompt[:30]}",
                prompt, knowledge_points, "intermediate", "seedance_agent")
            resource.file_url = result["video_url"]
            db.commit()
            yield sse_event("video_ready", {
                "id": resource.id, "url": result["video_url"],
                "task_id": result.get("task_id"), "mode": "seedance",
            })
        else:
            # 降级：生成演示HTML动画
            demo = generate_demo_response(prompt, knowledge_points)
            resource = save_resource(db, user.id, "video",
                f"Seedance演示动画: {prompt[:30]}",
                prompt, knowledge_points, "intermediate", "seedance_demo")
            if demo.get("html"):
                resource.content = demo["html"]
                resource.file_url = f"/api/resources/video/{resource.id}"
                db.commit()
            yield sse_event("video_ready", {
                "id": resource.id, "mode": "demo",
                "message": result.get("message", "Seedance API未配置，展示演示动画"),
            })

        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")
