import asyncio
import json as _json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.resource_service import get_resources, save_resource
from app.services.path_service import (
    get_active_path, save_path, update_progress,
    add_dynamic_patch, get_merged_steps,
)
from app.agents.path_agent import PathAgent
from app.schemas.path import ProgressUpdate
from app.config import settings
from app.utils.sse import sse_event, sse_done
from openai import OpenAI

router = APIRouter(prefix="/api/path", tags=["学习路径"])
security = HTTPBearer()


def _parse_json_field(value):
    """解析 JSON 字段，处理 SQLite JSON 列的双重编码"""
    if isinstance(value, str):
        try:
            result = _json.loads(value)
            # 双重编码：首次解析得到字符串，再解析一次
            if isinstance(result, str):
                try:
                    return _json.loads(result)
                except (_json.JSONDecodeError, TypeError):
                    return result
            return result
        except (_json.JSONDecodeError, TypeError):
            return value
    return value


# ═══════════════════════════════════════════
#  生成路径
# ═══════════════════════════════════════════
@router.post("/generate")
def generate_path(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)

    # ── 检查画像是否已构建 ──
    profile_fields = [
        profile.knowledge_base,
        profile.cognitive_style,
        profile.weak_point_pref,
        profile.learning_goal,
        profile.learning_pace,
        profile.major_background,
    ]
    if all(f is None or f == '' for f in profile_fields):
        return {"code": 400, "data": None, "message": "请先在「对话画像构建」中构建你的学习画像，再生成学习路径"}

    result = get_resources(db, user.id, page_size=100)
    resources = [{"id": r.id, "type": r.resource_type.value, "title": r.title}
                 for r in result["items"]]

    agent = PathAgent()
    path_data = agent.plan({
        "knowledge_base": _parse_json_field(profile.knowledge_base),
        "learning_goal": _parse_json_field(profile.learning_goal),
        "learning_pace": profile.learning_pace,
        "weak_point_pref": _parse_json_field(profile.weak_point_pref),
    }, resources)

    if "steps" not in path_data or not path_data["steps"]:
        return {"code": 400, "data": None, "message": "无法生成学习路径，请先生成学习资源"}

    # 确保每个步骤有 keywords 字段
    for s in path_data["steps"]:
        if "keywords" not in s:
            s["keywords"] = []
        if "status" not in s:
            s["status"] = "pending"

    lp = save_path(db, user.id, path_data)
    return {"code": 200, "data": {"id": lp.id, "path": path_data}, "message": "路径生成成功"}


# ═══════════════════════════════════════════
#  获取路径（合并动态补丁步骤）
# ═══════════════════════════════════════════
@router.get("")
def get_path(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    lp = get_active_path(db, user.id)
    if not lp:
        return {"code": 200, "data": None, "message": "暂无学习路径，请先生成"}

    # 合并动态补丁
    merged_steps = get_merged_steps(lp)
    path_data = _parse_json_field(lp.path_data)
    path_data["steps"] = merged_steps

    patches = _parse_json_field(lp.dynamic_patches) or []
    failed = _parse_json_field(lp.failed_steps) or []

    return {
        "code": 200,
        "data": {
            "id": lp.id,
            "path": path_data,
            "progress": lp.progress,
            "dynamic_patch_count": len(patches),
            "failed_steps": failed,
        },
        "message": "ok",
    }


# ═══════════════════════════════════════════
#  步骤专属资源推荐
# ═══════════════════════════════════════════
@router.get("/step/{step_index}/recommendations")
def get_step_recommendations(
    step_index: int,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """根据步骤 keywords 搜索匹配的学习资源"""
    user = get_current_user(db, credentials.credentials)
    lp = get_active_path(db, user.id)
    if not lp:
        raise HTTPException(404, "没有活跃的学习路径")

    merged = get_merged_steps(lp)
    if step_index < 0 or step_index >= len(merged):
        raise HTTPException(400, "步骤索引无效")

    step = merged[step_index]
    keywords = step.get("keywords") or []
    title = step.get("title", "")
    # 兜底：老路径没有 keywords，用标题分词
    if not keywords and title:
        # 简单分词：按常见分隔符拆分标题
        import re
        keywords = [w for w in re.split(r'[，,、\s：:]+', title) if len(w) >= 2]

    # 搜索匹配资源
    matched = []
    all_resources = get_resources(db, user.id, page_size=200)
    for r in all_resources["items"]:
        r_kps = _parse_json_field(r.knowledge_points) if isinstance(r.knowledge_points, str) else r.knowledge_points
        r_kps = r_kps if isinstance(r_kps, list) else []
        r_title = r.title or ""

        score = 0
        # 关键词匹配
        for kw in keywords:
            kw_lower = kw.lower()
            if any(kw_lower in (kp or "").lower() for kp in r_kps):
                score += 3
            if kw_lower in r_title.lower():
                score += 2
        # 标题包含步骤名 → 额外加分
        if title and any(t in r_title for t in title.split() if len(t) >= 2):
            score += 1

        if score > 0:
            matched.append({
                "id": r.id,
                "resource_type": r.resource_type.value,
                "title": r.title,
                "content": (r.content or "")[:300],
                "difficulty": r.difficulty.value,
                "knowledge_points": r_kps[:5],
                "relevance_score": score,
            })

    matched.sort(key=lambda x: x["relevance_score"], reverse=True)

    return {
        "code": 200,
        "data": {
            "step_index": step_index,
            "step_title": title,
            "keywords": keywords,
            "resources": matched[:6],  # Top 6
        },
        "message": "ok",
    }


# ═══════════════════════════════════════════
#  一键生成步骤配套资源（SSE 流式）
# ═══════════════════════════════════════════
@router.post("/step/{step_index}/generate-resources")
async def generate_step_resources(
    step_index: int,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """根据步骤 keywords 自动生成配套学习资源（文档+练习题）"""
    user = get_current_user(db, credentials.credentials)
    lp = get_active_path(db, user.id)
    if not lp:
        raise HTTPException(404, "没有活跃的学习路径")

    merged = get_merged_steps(lp)
    if step_index < 0 or step_index >= len(merged):
        raise HTTPException(400, "步骤索引无效")

    step = merged[step_index]
    keywords = step.get("keywords", [])
    title = step.get("title", f"步骤{step_index+1}")
    if not keywords:
        keywords = [title]

    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "knowledge_base": _parse_json_field(profile.knowledge_base),
        "cognitive_style": profile.cognitive_style,
        "weak_point_pref": _parse_json_field(profile.weak_point_pref),
        "learning_goal": _parse_json_field(profile.learning_goal),
        "learning_pace": profile.learning_pace,
    }
    pace = profile.learning_pace or "适中"
    diff = "advanced" if pace == "快速" else "beginner" if pace == "细致" else "intermediate"

    async def generate():
        import uuid
        from concurrent.futures import ThreadPoolExecutor
        group_id = f"grp_{uuid.uuid4().hex[:8]}"
        generated = []

        yield sse_event("progress", {"step": "start", "pct": 0, "message": f"正在为「{title}」生成配套资源（文档+练习题并行）..."})

        # ── 并行生成文档和练习题 ──
        def gen_doc():
            from app.agents.doc_agent import DocAgent
            agent = DocAgent()
            full = ""
            for chunk in agent.generate(profile_dict, keywords, diff):
                full += chunk
            return ("doc", full, None)

        def gen_quiz():
            from app.agents.quiz_agent import QuizAgent
            agent = QuizAgent()
            full = ""
            for chunk in agent.generate(profile_dict, keywords, diff, count=5):
                full += chunk
            return ("quiz", full, None)

        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(gen_doc), pool.submit(gen_quiz)]
            for future in futures:
                try:
                    rtype, content, _ = future.result(timeout=120)
                    if rtype == "doc":
                        resource = save_resource(db, user.id, "doc",
                            f"{title} - 配套文档", content,
                            keywords, diff, "path_agent", group_id=group_id)
                        generated.append({"id": resource.id, "type": "doc", "title": resource.title})
                    else:
                        resource = save_resource(db, user.id, "quiz",
                            f"{title} - 配套练习题", content,
                            keywords, diff, "path_agent", group_id=group_id)
                        generated.append({"id": resource.id, "type": "quiz", "title": resource.title})
                except Exception as e:
                    yield sse_event("warning", {"message": f"生成失败: {str(e)}"})

        yield sse_event("progress", {"step": "done", "pct": 90, "message": "资源生成完成，正在保存..."})

        db.commit()
        yield sse_event("result", {
            "step": "done", "pct": 100,
            "message": f"已为「{title}」生成 {len(generated)} 份配套资源",
            "resources": generated, "group_id": group_id,
        })
        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")


# ═══════════════════════════════════════════
#  闯关：获取题目（支持错题变体）
# ═══════════════════════════════════════════
@router.post("/step/{step_index}/challenge")
def get_step_challenge(
    step_index: int,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    lp = get_active_path(db, user.id)
    if not lp:
        raise HTTPException(404, "没有活跃的学习路径")

    merged = get_merged_steps(lp)
    if step_index < 0 or step_index >= len(merged):
        raise HTTPException(400, "步骤索引无效")

    step = merged[step_index]
    title = step.get("title", f"步骤{step_index+1}")
    reason = step.get("reason", "")
    checkpoint = step.get("checkpoint", "")
    keywords = step.get("keywords", [])

    if step.get("status") == "completed":
        return {"code": 200, "data": {"completed": True, "score": step.get("score", 100),
                "message": "该步骤已完成！"}}

    # ── 检测是否为重试 → 查历史失败记录 ──
    failed_steps = _parse_json_field(lp.failed_steps) or []
    previous_failures = [f for f in failed_steps if f.get("step_index") == step_index]
    is_retry = len(previous_failures) > 0
    wrong_keywords = []
    if is_retry:
        for pf in previous_failures:
            wrong_keywords.extend(pf.get("wrong_keywords", []))
        wrong_keywords = list(set(wrong_keywords))  # 去重

    try:
        client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)

        variant_instruction = ""
        if is_retry and wrong_keywords:
            variant_instruction = (
                f"\n⚠️ 这是用户的第{len(previous_failures)+1}次挑战。"
                f"用户之前做错的知识点: {', '.join(wrong_keywords[:5])}。"
                f"请针对这些错误知识点各生成1道变体题（替换参数或改变问法，但考察同一知识点）。"
            )

        prompt = f"""为「{title}」生成5道单选题。关键词:{', '.join(keywords[:3] if keywords else [title])}{variant_instruction}
输出JSON数组：[{{"question":"题","options":["A.","B.","C.","D."],"answer":0,"explanation":"解析","knowledge_point":"知识点"}}]
只输出JSON，不解释。"""

        response = client.chat.completions.create(
            model=settings.deepseek_model,
            messages=[{"role": "system", "content": "你是出题专家。只输出JSON数组格式的选择题，不要任何额外文字。"},
                       {"role": "user", "content": prompt}],
            temperature=0.3, max_tokens=1000,
        )
        content = response.choices[0].message.content.strip()
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0].strip()
        elif "```" in content:
            content = content.split("```")[1].split("```")[0].strip()
        questions = _json.loads(content)
    except Exception:
        questions = [
            {"question": f"请简述你对「{title}」的理解",
             "options": ["已理解核心概念", "基本理解", "不太理解", "完全不懂"],
             "answer": 0, "explanation": "请确保掌握核心概念", "knowledge_point": title},
            {"question": f"「{title}」的关键要点是什么？",
             "options": ["概念定义与应用", "历史背景", "作者生平", "无关内容"],
             "answer": 0, "explanation": "重点在于概念定义与实际应用", "knowledge_point": title},
            {"question": f"你能否用自己的话解释「{title}」？",
             "options": ["可以清晰解释", "大概能解释", "需要参考笔记", "完全不行"],
             "answer": 0, "explanation": "能用自己的话解释说明真正理解了", "knowledge_point": title},
            {"question": f"下列哪个是「{title}」的核心要素？",
             "options": ["理解原理", "背诵公式", "死记硬背", "跳过不看"],
             "answer": 0, "explanation": "理解原理比死记硬背更重要", "knowledge_point": title},
            {"question": f"完成本节学习后，你应该能够？",
             "options": ["独立解决相关问题", "简单了解概念", "记住几个名词", "没有任何收获"],
             "answer": 0, "explanation": "学习的最终目标是独立应用", "knowledge_point": title},
        ]

    return {
        "code": 200,
        "data": {
            "step_index": step_index,
            "title": title,
            "questions": questions,
            "total": len(questions),
            "is_retry": is_retry,
            "attempt_number": len(previous_failures) + 1,
            "wrong_keywords": wrong_keywords if is_retry else [],
        },
        "message": "ok",
    }


# ═══════════════════════════════════════════
#  提交闯关（含动态插队逻辑）
# ═══════════════════════════════════════════
@router.post("/step/{step_index}/submit")
def submit_step_challenge(
    step_index: int,
    body: dict,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    lp = get_active_path(db, user.id)
    if not lp:
        raise HTTPException(404, "没有活跃的学习路径")

    merged = get_merged_steps(lp)
    if step_index < 0 or step_index >= len(merged):
        raise HTTPException(400, "步骤索引无效")

    answers = body.get("answers", [])
    questions = body.get("questions", [])
    if not answers or not questions:
        raise HTTPException(400, "缺少答案或题目数据")

    # ── 评分 ──
    correct = 0
    wrong_kps = []
    for i, a in enumerate(answers):
        if i < len(questions) and a == questions[i].get("answer", -1):
            correct += 1
        else:
            kp = questions[i].get("knowledge_point", "")
            if kp:
                wrong_kps.append(kp)

    total = len(questions)
    score = round(correct / total * 100) if total > 0 else 0
    passed = score >= 70
    perfect = score == 100

    # ── 更新步骤状态 ──
    # 100% = 完美通关，无补习；70-99% = 过关但有补习；<70% = 未过关
    step = merged[step_index]
    step["score"] = score
    step["correct"] = correct
    step["total"] = total
    if perfect:
        step["status"] = "completed"
    elif passed:
        step["status"] = "reinforcement"  # 过关但需完成补习
    else:
        step["status"] = "in_progress"
    step["attempt_count"] = step.get("attempt_count", 0) + 1

    # ── 记录失败信息（用于后续变体出题）──
    failed_steps = _parse_json_field(lp.failed_steps) or []
    if not passed:
        failed_steps.append({
            "step_index": step_index,
            "score": score,
            "wrong_keywords": wrong_kps,
            "attempted_at": datetime.utcnow().isoformat(),
        })

    # ── 动态插队：未满分时插入强化补习步骤（<70% 或 70-99%）──
    dynamic_patches = _parse_json_field(lp.dynamic_patches) or []
    patch_inserted = False
    if not perfect:
        # 检查是否已经为该步骤插入了补丁
        existing_patch = any(
            p.get("insert_after") == step_index and p.get("step_data", {}).get("type") == "reinforcement"
            for p in dynamic_patches
        )
        if not existing_patch and wrong_kps:
            try:
                client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
                from app.prompts.path_prompts import REINFORCEMENT_PATCH_PROMPT
                patch_prompt = REINFORCEMENT_PATCH_PROMPT.format(
                    step_title=step.get("title", ""),
                    checkpoint=step.get("checkpoint", ""),
                    score=score,
                    wrong_keywords=", ".join(wrong_kps[:5]),
                )
                resp = client.chat.completions.create(
                    model=settings.deepseek_model,
                    messages=[{"role": "system", "content": "只返回JSON。"},
                               {"role": "user", "content": patch_prompt}],
                    temperature=0.5, max_tokens=500,
                )
                raw = resp.choices[0].message.content.strip()
                if "```" in raw:
                    raw = raw.split("```")[1].split("```")[0].strip()
                patch_data = _json.loads(raw)
                patch_data["status"] = "pending"
                patch_data["type"] = "reinforcement"
                # 确保标题带标识
                if "🔥" not in patch_data.get("title", ""):
                    patch_data["title"] = f"🔥 紧急强化：{patch_data.get('title', '')}"

                add_dynamic_patch(db, user.id, step_index, patch_data)
                patch_inserted = True
            except Exception:
                # 降级：手动创建补丁步骤
                fallback_patch = {
                    "title": f"🔥 紧急强化：{step.get('title', '知识点')}专项训练",
                    "keywords": wrong_kps[:3] if wrong_kps else step.get("keywords", []),
                    "reason": f"上一步正确率仅{score}%，需针对薄弱点专项训练",
                    "estimated_minutes": 15,
                    "checkpoint": "能正确回答上次做错的题目",
                    "type": "reinforcement",
                    "status": "pending",
                }
                add_dynamic_patch(db, user.id, step_index, fallback_patch)
                patch_inserted = True

    # 重新获取合并后的步骤（含可能新增的补习步骤）
    lp2 = get_active_path(db, user.id)
    merged2 = get_merged_steps(lp2)
    # 同步本地 modified merged 的状态到 original_steps
    path_data = _parse_json_field(lp2.path_data)
    original_steps = path_data.get("steps", [])
    for s in original_steps:
        for m in merged:  # 用本地修改过的 merged，不是 DB 的 merged2
            if s.get("order") == m.get("order") and not m.get("is_patch"):
                s["status"] = m.get("status", s.get("status"))
                s["score"] = m.get("score")
                s["correct"] = m.get("correct")
                s["total"] = m.get("total")
                s["attempt_count"] = m.get("attempt_count", 0)
                break
    # 重算进度（用 merged2 因为它包含新增的补习步骤）
    completed = sum(1 for s in merged2 if s.get("status") == "completed")
    new_progress = round(completed / len(merged2) * 100) if merged2 else 0

    update_progress(db, user.id, new_progress, steps=original_steps,
                    failed_steps=failed_steps)

    # 记录学习行为
    try:
        from app.models.behavior import LearningBehavior, BehaviorType
        behavior = LearningBehavior(user_id=user.id, behavior_type=BehaviorType.complete_quiz,
                                     quiz_score=score)
        db.add(behavior)
        db.commit()
    except Exception:
        pass

    if perfect:
        result_msg = f"🎉 满分通关！正确率 {score}%，无需补习"
    elif passed:
        result_msg = f"✅ 过关！正确率 {score}%，已生成补习练习巩固薄弱点"
    else:
        result_msg = f"💪 正确率 {score}%，需要70%通过"
    if patch_inserted and not perfect:
        result_msg += " | 📌 已自动插入「紧急强化」补习步骤"

    return {
        "code": 200,
        "data": {
            "score": score, "correct": correct, "total": total, "passed": passed,
            "step_status": step["status"], "progress": new_progress,
            "threshold": 70,
            "total_steps": len(merged2),
            "patch_inserted": patch_inserted,
            "message": result_msg,
        },
        "message": "ok",
    }


# ═══════════════════════════════════════════
#  更新进度
# ═══════════════════════════════════════════
@router.put("/progress")
def update_path_progress(
    req: ProgressUpdate,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    lp = update_progress(db, user.id, req.progress, steps=req.steps)
    if not lp:
        return {"code": 404, "message": "没有活跃的学习路径"}
    return {"code": 200, "data": {"progress": lp.progress}, "message": "进度更新成功"}
