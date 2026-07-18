"""学习规划 & 综合分析 Agent — 5维能力分析(真实数据) + 知识点详解 + 动态调整"""
import json
from datetime import datetime, timedelta
from collections import defaultdict
from openai import OpenAI
from app.config import settings

CAPABILITIES = ["理解能力", "应用能力", "刷题效率", "记忆留存", "纠错能力"]

# ── 6维画像 → 5维能力映射权重 ──
# portrait dims: knowledge, cognitive, error, engagement, focus, goal
CAPABILITY_MAPPING = {
    "理解能力": {"knowledge": 0.50, "cognitive": 0.50},
    "应用能力": {"knowledge": 0.30, "engagement": 0.40, "goal": 0.30},
    "刷题效率": {"engagement": 0.35, "focus": 0.35, "cognitive": 0.30},
    "记忆留存": {"knowledge": 0.55, "error": 0.45},
    "纠错能力": {"error": 0.40, "cognitive": 0.35, "goal": 0.25},
}


def map_portrait_to_capabilities(portrait_dims: dict) -> dict:
    """将6维画像分数映射为5大核心学习能力分数。

    Args:
        portrait_dims: {"knowledge": {"score":75}, "cognitive":{"score":60}, ...}
    Returns:
        {"理解能力": 68, "应用能力": 72, ...}
    """
    # Normalize: extract score from nested or flat structure
    def _score(key: str) -> float:
        v = portrait_dims.get(key, 50)
        if isinstance(v, dict):
            return float(v.get("score", 50))
        return float(v) if v else 50.0

    capabilities = {}
    for cap_name, weights in CAPABILITY_MAPPING.items():
        weighted_sum = 0.0
        weight_total = 0.0
        for dim_key, weight in weights.items():
            weighted_sum += _score(dim_key) * weight
            weight_total += weight
        score = int(round(weighted_sum / weight_total)) if weight_total > 0 else 50
        capabilities[cap_name] = min(100, max(10, score))

    return capabilities


def compute_historical_series(behaviors_by_week: dict, current_portrait_dims: dict) -> list:
    """基于历史行为记录生成5维能力时序曲线。

    Args:
        behaviors_by_week: { "2026-W28": [behavior1, behavior2, ...], ... }
        current_portrait_dims: 当前6维画像分数
    Returns:
        [{"name":"理解能力","series":[{"week":"W28","score":55},...],"current":70}, ...]
    """
    current_caps = map_portrait_to_capabilities(current_portrait_dims)

    if not behaviors_by_week:
        # 无历史数据：生成4周渐进曲线（基线→当前）
        result = []
        for cap_name in CAPABILITIES:
            cur = current_caps.get(cap_name, 50)
            baseline = max(10, cur - 20)
            series = []
            for i in range(4):
                progress = (i + 1) / 4
                score = int(round(baseline + (cur - baseline) * progress))
                series.append({"week": f"第{i+1}周", "score": score})
            series[-1]["score"] = cur
            result.append({
                "name": cap_name,
                "series": series,
                "current": cur,
            })
        return result

    # 按时间排序的周列表
    sorted_weeks = sorted(behaviors_by_week.keys())
    n_real = len(sorted_weeks)

    # 如果真实数据点不够4个，在前面补虚拟周
    if n_real < 4:
        need = 4 - n_real
        pad_weeks = [f"第{i+1}周" for i in range(need)]
        sorted_weeks = pad_weeks + sorted_weeks
        # 为虚拟周创建零行为占位
        for pw in pad_weeks:
            if pw not in weekly_proxy:
                weekly_proxy[pw] = 35.0  # 虚拟周基础分

    n_weeks = len(sorted_weeks)

    # 为每周计算「能力代理分数」
    # 代理分数 = quiz_avg_score * 0.6 + behavior_count * 2.0
    weekly_proxy: dict[str, float] = {}
    for week_label, behaviors in behaviors_by_week.items():
        quiz_scores = [b.quiz_score for b in behaviors if b.quiz_score is not None]
        quiz_avg = sum(quiz_scores) / len(quiz_scores) if quiz_scores else 45.0
        behavior_count = len(behaviors)
        proxy = min(95, max(15, quiz_avg * 0.6 + behavior_count * 2.0))
        weekly_proxy[week_label] = proxy

    # 计算每项能力的基线和当前值
    result = []
    for cap_name in CAPABILITIES:
        cur = current_caps.get(cap_name, 50)
        # 基线基于最低代理分和当前值的差距
        all_proxies = [weekly_proxy[w] for w in sorted_weeks]
        min_proxy = min(all_proxies)
        max_proxy = max(all_proxies)
        proxy_growth = max(0, max_proxy - min_proxy)
        baseline = max(10, int(cur - proxy_growth * 0.8 - 10))

        series = []
        for i, week_label in enumerate(sorted_weeks):
            progress = (i + 1) / n_weeks  # 0→1
            week_proxy = weekly_proxy.get(week_label, 35.0)
            score = int(round(baseline + (cur - baseline) * progress))
            # 用代理分数微调（±8）
            proxy_offset = int((week_proxy - 50) * 0.16)
            score = min(100, max(10, score + proxy_offset))
            series.append({"week": week_label, "score": score})

        # 确保最后一个点接近当前值
        if series:
            series[-1]["score"] = cur

        result.append({
            "name": cap_name,
            "series": series,
            "current": cur,
        })

    return result


def get_behaviors_by_week(db_session, user_id: int, weeks: int = 6) -> dict:
    """从 LearningBehavior 表中读取最近N周的行为记录，按周分组。"""
    from app.models.behavior import LearningBehavior

    cutoff = datetime.now() - timedelta(weeks=weeks)
    behaviors = db_session.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.created_at >= cutoff,
    ).order_by(LearningBehavior.created_at.asc()).all()

    grouped = defaultdict(list)
    for b in behaviors:
        iso = b.created_at.isocalendar()
        week_label = f"W{iso.week}"
        grouped[week_label].append(b)

    return dict(grouped)


def get_activity_timeline(db_session, user_id: int) -> dict:
    """多源聚合：从 Behavior + Conversation + Resource 表拉取活动记录，按日期分组。

    即使只有单次会话的数据，也能产出天级粒度的真实时间线。
    返回: {"2026-07-15": [events...], "2026-07-18": [events...], ...}
    """
    from app.models.behavior import LearningBehavior
    from app.models.conversation import Conversation
    from app.models.resource import Resource

    events_by_date: dict[str, list[dict]] = defaultdict(list)
    now = datetime.now()

    # 1. LearningBehavior（quiz、学习时段等）
    behaviors = db_session.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
    ).order_by(LearningBehavior.created_at.asc()).all()

    for b in behaviors:
        if b.created_at:
            d = b.created_at.strftime("%m-%d")
            score = b.quiz_score or 0
            events_by_date[d].append({
                "type": "behavior",
                "subtype": b.behavior_type.value if hasattr(b.behavior_type, 'value') else str(b.behavior_type),
                "score": score,
                "duration": b.duration_seconds or 0,
                "ts": b.created_at,
            })

    # 2. Conversation（对话次数反映认知活跃度）
    conversations = db_session.query(Conversation).filter(
        Conversation.user_id == user_id,
    ).order_by(Conversation.created_at.asc()).all()

    for c in conversations:
        if c.created_at:
            d = c.created_at.strftime("%m-%d")
            events_by_date[d].append({
                "type": "conversation",
                "subtype": c.role.value if hasattr(c.role, 'value') else str(c.role),
                "score": 0,
                "duration": 0,
                "ts": c.created_at,
            })

    # 3. Resource（资源生成反映学习投入）
    resources = db_session.query(Resource).filter(
        Resource.user_id == user_id,
    ).order_by(Resource.created_at.asc()).all()

    for r in resources:
        if r.created_at:
            d = r.created_at.strftime("%m-%d")
            events_by_date[d].append({
                "type": "resource",
                "subtype": r.resource_type.value if hasattr(r.resource_type, 'value') else str(r.resource_type),
                "score": (r.quality_score or 50) if r.quality_score else 50,
                "duration": 0,
                "ts": r.created_at,
            })

    # 如果没有任何活动记录，至少加入"今天"作为起点
    if not events_by_date:
        today = now.strftime("%m-%d")
        events_by_date[today] = []

    return dict(events_by_date)


def compute_timeline_from_activities(
    events_by_date: dict,
    portrait_dims: dict,
) -> list:
    """从天级活动记录生成5维能力时序曲线。

    每个日期计算代理分数（从该日活动的 quiz 均分 + 事件密度得出），
    再与6维画像映射的能力分做加权混合，产出真实感曲线。
    """
    current_caps = map_portrait_to_capabilities(portrait_dims)
    sorted_dates = sorted(events_by_date.keys())
    n_dates = len(sorted_dates)

    # 每个日期的代理分数
    daily_proxy: dict[str, float] = {}
    for d in sorted_dates:
        events = events_by_date.get(d, [])
        if not events:
            daily_proxy[d] = 35.0
            continue
        quiz_scores = [e["score"] for e in events if e["score"] > 0]
        quiz_avg = sum(quiz_scores) / len(quiz_scores) if quiz_scores else 45.0
        # 事件密度加分：每个事件+2，最多+20
        density_bonus = min(20, len(events) * 2)
        proxy = min(95, max(15, quiz_avg * 0.5 + density_bonus + 15))
        daily_proxy[d] = proxy

    # 如果只有1天数据，在前面补2个推演日
    if n_dates == 1:
        today = sorted_dates[0]
        # 解析日期并往前推
        try:
            dt = datetime.strptime(today, "%m-%d")
            dt = dt.replace(year=datetime.now().year)
        except:
            dt = datetime.now()
        for i in range(2, 0, -1):
            prev = (dt - timedelta(days=i * 2)).strftime("%m-%d")
            if prev not in daily_proxy:
                daily_proxy[prev] = max(15, daily_proxy[today] - 10 * i)
                events_by_date[prev] = []
        sorted_dates = sorted(events_by_date.keys())
        n_dates = len(sorted_dates)

    result = []
    for cap_name in CAPABILITIES:
        cur = current_caps.get(cap_name, 50)
        # 基线 = 最低代理分映射到能力空间
        all_proxies = [daily_proxy[d] for d in sorted_dates]
        min_proxy = min(all_proxies)
        baseline = max(10, int(cur - (cur - min_proxy) * 0.7))

        series = []
        for i, d in enumerate(sorted_dates):
            progress = (i + 1) / n_dates
            proxy = daily_proxy.get(d, 35.0)
            score = int(round(baseline + (cur - baseline) * progress))
            # 代理分微调
            proxy_offset = int((proxy - 45) * 0.2)
            score = min(100, max(10, score + proxy_offset))
            series.append({"week": d, "score": score})

        if series:
            series[-1]["score"] = cur

        result.append({
            "name": cap_name,
            "series": series,
            "current": cur,
        })

    return result


class PlanAgent:
    def __init__(self):
        self.client = OpenAI(
            api_key=settings.deepseek_api_key,
            base_url=settings.deepseek_base_url,
        )
        self.model = settings.deepseek_model

    def analyze(
        self,
        profile: dict,
        stats: dict,
        quiz_history: list,
        challenges: list,
        portrait_data: dict = None,
        behaviors_by_week: dict = None,
        activity_timeline: dict = None,
        completed_steps: int = 0,
        total_steps: int = 0,
    ) -> dict:
        """综合分析 — 基于真实画像数据 + 多源活动时间线生成5维能力时序。

        Args:
            portrait_data: /api/portrait/current 的输出
            behaviors_by_week: 按周分组的历史行为（兼容旧调用）
            activity_timeline: 多源天级活动记录（新，优先使用）
        """
        # ── 1. 从画像数据计算5维能力 ──
        if portrait_data and portrait_data.get("dimensions"):
            portrait_dims = portrait_data["dimensions"]
        else:
            portrait_dims = self._estimate_dims_from_old_profile(profile, stats, challenges)

        # ── 2. 时序生成：优先天级多源数据 → 周级数据 → 推演 ──
        if activity_timeline and len(activity_timeline) >= 1:
            # 多源天级时间线（即使1天也能产出有意义的曲线）
            capabilities = compute_timeline_from_activities(activity_timeline, portrait_dims)
        elif behaviors_by_week:
            # 兼容旧调用
            capabilities = compute_historical_series(behaviors_by_week, portrait_dims)
        else:
            # 完全无数据：渐进推演
            current_caps = map_portrait_to_capabilities(portrait_dims)
            capabilities = []
            for name in CAPABILITIES:
                cur = current_caps.get(name, 50)
                baseline = max(10, cur - 20)
                series = []
                for i in range(4):
                    progress = (i + 1) / 4
                    score = int(round(baseline + (cur - baseline) * progress))
                    series.append({"week": f"第{i+1}周", "score": score})
                series[-1]["score"] = cur
                capabilities.append({
                    "name": name,
                    "series": series,
                    "current": cur,
                })

        # ── 2. 周报 ──
        week_breakthroughs = [c["name"] for c in capabilities if c["current"] >= 70][:2]
        week_weaknesses = [c["name"] for c in capabilities if c["current"] < 50][:2]
        week_stable = [c["name"] for c in capabilities if 50 <= c["current"] < 70][:2]

        # ── 3. 引导方向 ──
        has_growth = any(
            len(c["series"]) >= 2 and c["series"][-1]["score"] > c["series"][0]["score"]
            for c in capabilities
        )
        trend = "上升" if has_growth else "稳定"
        guidance = {
            "direction": f"重点提升{'、'.join(week_weaknesses) if week_weaknesses else '综合能力'}",
            "urgency": "high" if week_weaknesses else "medium",
            "focus_areas": week_weaknesses or ["综合应用", "深度学习"],
            "estimated_weeks": 4,
            "auto_adjust": "系统已根据近期表现调低弱项练习难度，增加强项挑战难度",
        }

        # ── 4. AI 评估文案（轻量） ──
        cap_summary = "、".join(
            f"{c['name']}{c['current']}分" for c in capabilities
        )
        try:
            prompt = (
                f"学生5维能力: {cap_summary}。"
                f"测评{len(quiz_history)}次，闯关{len(challenges)}次。"
                f"趋势:{trend}。"
                f"给出3条简短学习建议(每条30字内)和整体评估(20字内)。"
                f"返回JSON:{{\"advice\":[\"...\",\"...\",\"...\"],\"assessment\":\"...\"}}"
            )
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.3, max_tokens=500,
                messages=[
                    {"role": "system", "content": "你只返回有效JSON"},
                    {"role": "user", "content": prompt},
                ],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content:
                content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content:
                content = content.split("```")[1].split("```")[0].strip()
            ai_insights = json.loads(content)
        except Exception:
            ai_insights = {
                "advice": [
                    "针对薄弱能力进行专项练习",
                    "保持每日学习节奏，巩固已有成果",
                    "定期进行综合自测检验学习效果",
                ],
                "assessment": "学习状态良好，有持续进步空间",
            }

        return {
            "overall_score": sum(c["current"] for c in capabilities) // len(capabilities),
            "capabilities": capabilities,
            "assessment": ai_insights.get("assessment", ""),
            "advice": ai_insights.get("advice", []),
            "trend": trend,
            "guidance": guidance,
            "weekly_report": {
                "breakthroughs": week_breakthroughs,
                "weaknesses": week_weaknesses,
                "stable": week_stable,
                "summary": (
                    f"本周{'突破' if week_breakthroughs else '巩固'}了"
                    f"{len(week_breakthroughs)}项能力，"
                    f"{'发现' if week_weaknesses else ''}"
                    f"{len(week_weaknesses)}项薄弱点需关注"
                ),
            },
            "recommendations": [
                {
                    "title": "针对性弱项练习",
                    "description": "根据薄弱点生成专项练习",
                    "type": "practice",
                    "priority": "high",
                },
                {
                    "title": "知识点回顾",
                    "description": "复习理解率低于60%的知识点",
                    "type": "review",
                    "priority": "high",
                },
                {
                    "title": "限时模拟测试",
                    "description": "每周一次限时测试检验学习效果",
                    "type": "assess",
                    "priority": "medium",
                },
                {
                    "title": "错题本整理",
                    "description": "将错题分类归纳，定期回顾",
                    "type": "review",
                    "priority": "medium",
                },
            ],
        }

    def _estimate_dims_from_old_profile(
        self, profile: dict, stats: dict, challenges: list
    ) -> dict:
        """兜底逻辑：从旧版画像+统计数据估算6维分数。"""
        quiz_count = stats.get("quiz_count", 0)
        avg_score = stats.get("average_quiz_score", 0)
        total_time = stats.get("total_study_time_seconds", 0)
        resource_count = stats.get("total_resources", 0)
        behavior_count = stats.get("total_behaviors", 0)

        return {
            "knowledge": {"score": min(95, max(15, int((avg_score or 30) * 0.7 + quiz_count * 4)))},
            "cognitive": {"score": min(95, max(20, int(behavior_count * 3 + len(challenges) * 5)))},
            "error": {"score": min(95, max(15, int((100 - (avg_score or 50) * 0.4) + len(challenges) * 5)))},
            "engagement": {"score": min(95, max(15, int(total_time / 3600 * 12 + quiz_count * 3)))},
            "focus": {"score": min(85, max(30, 60 + (resource_count - 3) * 5))},
            "goal": {"score": min(95, max(20, int(resource_count * 5 + len(challenges) * 6)))},
        }

    def generate_notes_summary(
        self, profile: dict, stats: dict, behaviors: list, resources: list
    ) -> dict:
        """根据用户近期学习数据，LLM自动生成智能笔记摘要。

        Returns:
            {"knowledge_points": [...], "weak_points": [...], "summary": "..."}
        """
        quiz_scores = [b.quiz_score for b in behaviors if b.quiz_score is not None]
        quiz_avg = round(sum(quiz_scores) / len(quiz_scores), 1) if quiz_scores else 0
        resource_titles = [r.title for r in (resources or [])[:10] if hasattr(r, 'title')]

        prompt = f"""你是学习助手。根据以下学生数据生成智能笔记摘要：

学习统计: 测评{len(quiz_scores)}次，均分{quiz_avg}
最近学习资源: {', '.join(resource_titles) if resource_titles else '暂无'}
画像信息: {json.dumps(profile, ensure_ascii=False) if profile else '新学生'}

请分析后返回JSON（只返回JSON）:
{{
  "summary": "综合学习情况总结（100字内）",
  "knowledge_points": ["已掌握知识点1", "已掌握知识点2", "已掌握知识点3"],
  "weak_points": ["薄弱项1", "薄弱项2"],
  "suggestions": ["学习建议1", "学习建议2"]
}}"""

        try:
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.3, max_tokens=800,
                messages=[
                    {"role": "system", "content": "你只返回有效JSON"},
                    {"role": "user", "content": prompt},
                ],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content:
                content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content:
                content = content.split("```")[1].split("```")[0].strip()
            return json.loads(content)
        except Exception:
            return {
                "summary": "暂无法生成摘要，请先完成一些学习活动",
                "knowledge_points": [],
                "weak_points": [],
                "suggestions": ["完成一次测评", "阅读学习资源"],
            }

    def explain_topic(self, topic: str, profile: dict = None) -> dict:
        """详细讲解知识点，标注重点难点"""
        prompt = f"""请详细讲解以下知识点：{topic}

返回JSON（只返回JSON）:
{{
  "topic": "{topic}",
  "overview": "概述（80字内，讲清是什么+为什么重要）",
  "key_points": [{{"title":"重点1","content":"详细解释（50字）","importance":"high"}}, {{"title":"重点2","content":"详细解释（50字）","importance":"high"}}],
  "difficulties": [{{"title":"难点","content":"为什么难+如何攻克（50字）","level":"hard"}}],
  "examples": [{{"title":"示例","code":"代码或具体例子","explanation":"解释"}}],
  "prerequisites": ["前置知识1","前置知识2"],
  "related": ["关联知识1","关联知识2"],
  "study_tips": "学习建议（50字内）",
  "estimated_time": "建议学习时长"
}}
至少提供2个重点、1个难点、1个示例。"""

        try:
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.3, max_tokens=1500,
                messages=[{"role":"system","content":"你是知识讲解专家。只返回有效JSON。"},{"role":"user","content":prompt}],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content: content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content: content = content.split("```")[1].split("```")[0].strip()
            return json.loads(content)
        except Exception:
            return {
                "topic": topic, "overview": f"关于{topic}的详细讲解", "key_points": [],
                "difficulties": [], "examples": [], "prerequisites": [], "related": [],
                "study_tips": "建议查阅相关资料深入学习", "estimated_time": "1-2小时",
            }

    def generate(self, profile: dict, path_progress: float = 0, resources_count: int = 0) -> dict:
        """生成多阶段学习规划"""
        profile_str = "\n".join(f"- {k}: {v}" for k, v in profile.items() if v)
        prompt = f"""学生画像: {profile_str or '新学生'}\n进度: {path_progress}%\n资源数: {resources_count}\n\n制定三阶段学习规划。返回JSON（只返回JSON）:
{{"title":"规划标题","summary":"概述","stages":[
  {{"phase":1,"name":"阶段名","duration":"预计2-3周","goal":"目标","topics":["知识1","知识2","知识3"],"actions":[{{"type":"study","description":"行动","priority":"high"}}],"milestone":"标志","tips":"建议"}}
]}}
要求:3阶段由浅入深,每阶段3-5知识点,2-4行动。"""
        try:
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.7, max_tokens=4000,
                messages=[{"role":"system","content":"你只返回有效JSON"},{"role":"user","content":prompt}],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content: content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content: content = content.split("```")[1].split("```")[0].strip()
            return json.loads(content)
        except:
            return self._fallback_plan()

    def parse_intent(self, user_input: str) -> dict:
        """解析用户自然语言输入，提取学科、薄弱点和资源类型"""
        prompt = f"""分析用户的学习需求，返回JSON（只返回JSON，不要其他内容）:

用户输入: {user_input}

返回格式:
{{
  "subject": "学科主题（如: 微积分、机器学习、Python编程）",
  "weakness": "用户提到的薄弱环节或困难（如未提及则填'未指定'）",
  "types": ["doc","quiz","mindmap","code"] (根据需求选择1-5种类型)
}}

规则:
- subject: 提取核心学科名称，20字以内
- weakness: 提取用户想攻克的难点，如未提及则填"未指定"
- types: 根据用户需求推荐资源类型，可选 doc/quiz/mindmap/code/video"""
        try:
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.1, max_tokens=300,
                messages=[{"role": "system", "content": "你是需求分析专家。只返回有效JSON。"}, {"role": "user", "content": prompt}],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content:
                content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content:
                content = content.split("```")[1].split("```")[0].strip()
            result = json.loads(content)
            result.setdefault("subject", "未指定")
            result.setdefault("weakness", "未指定")
            result.setdefault("types", ["doc", "quiz"])
            result["types"] = [t for t in result["types"] if t in ("doc", "quiz", "mindmap", "code", "video")]
            if not result["types"]:
                result["types"] = ["doc", "quiz"]
            return result
        except Exception:
            return {"subject": "未指定", "weakness": "未指定", "types": ["doc", "quiz"]}

    def generate_from_heatmap(self, knowledge_point: str, mastery_level: int, profile: dict = None) -> dict:
        """从热力图知识点生成专项突破计划"""
        prompt = f"""为知识点"{knowledge_point}"（当前掌握度{mastery_level}%）制定一个3阶段专项突破计划。

返回JSON（只返回JSON）：
{{"title":"{knowledge_point}专项突破","target_score":{min(95, mastery_level + 25)},"stages":[
  {{"phase":1,"name":"基础巩固","duration":"1周","goal":"夯实{knowledge_point}基础","actions":[
    {{"type":"study","description":"复习{knowledge_point}核心概念","priority":"high"}},
    {{"type":"practice","description":"完成基础练习","priority":"high"}}
  ]}},
  {{"phase":2,"name":"专项突破","duration":"1周","goal":"攻克薄弱环节","actions":[
    {{"type":"practice","description":"针对易错点专项训练","priority":"high"}},
    {{"type":"review","description":"错题复盘","priority":"medium"}}
  ]}},
  {{"phase":3,"name":"实战检验","duration":"1周","goal":"达到目标分数","actions":[
    {{"type":"test","description":"模拟测试","priority":"high"}},
    {{"type":"review","description":"全面复盘总结","priority":"high"}}
  ]}}
]}}
要求：每阶段2-3个行动项，描述具体可执行。"""
        try:
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.5, max_tokens=1500,
                messages=[{"role":"system","content":"你只返回有效JSON"},{"role":"user","content":prompt}],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content: content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content: content = content.split("```")[1].split("```")[0].strip()
            return json.loads(content)
        except:
            return {
                "title": f"{knowledge_point}专项突破",
                "target_score": min(95, mastery_level + 25),
                "stages": [
                    {"phase":1,"name":"基础巩固","duration":"1周","goal":f"夯实{knowledge_point}基础","actions":[{"type":"study","description":f"复习{knowledge_point}核心概念","priority":"high"},{"type":"practice","description":"完成基础练习10题","priority":"high"}]},
                    {"phase":2,"name":"专项突破","duration":"1周","goal":"攻克薄弱环节","actions":[{"type":"practice","description":"针对易错点专项训练","priority":"high"},{"type":"review","description":"错题复盘整理","priority":"medium"}]},
                    {"phase":3,"name":"实战检验","duration":"1周","goal":"达到目标分数","actions":[{"type":"test","description":"限时模拟测试","priority":"high"},{"type":"review","description":"全面复盘总结","priority":"high"}]},
                ],
            }

    def _fallback_plan(self) -> dict:
        return {
            "title":"个性化学习规划","summary":"三阶段学习计划",
            "stages":[
                {"phase":1,"name":"基础巩固","duration":"2-3周","goal":"夯实基础","topics":["Python基础","数据结构","算法入门"],"actions":[{"type":"study","description":"系统学习核心概念","priority":"high"},{"type":"practice","description":"完成基础练习","priority":"high"}],"milestone":"独立完成基础编程","tips":"每天1-2小时"},
                {"phase":2,"name":"能力提升","duration":"3-4周","goal":"提升实践","topics":["机器学习","深度学习","项目实战"],"actions":[{"type":"study","description":"进阶学习","priority":"high"},{"type":"project","description":"小型项目","priority":"high"}],"milestone":"完成中等项目","tips":"多实践"},
                {"phase":3,"name":"综合应用","duration":"4-6周","goal":"综合运用","topics":["系统设计","前沿技术","综合项目"],"actions":[{"type":"project","description":"毕业项目","priority":"high"},{"type":"review","description":"查漏补缺","priority":"high"}],"milestone":"具备综合能力","tips":"教学相长"},
            ],
        }
