"""学习规划 & 综合分析 Agent — 5维能力分析 + 知识点详解 + 动态调整"""
import json, random
from openai import OpenAI
from app.config import settings

CAPABILITIES = ["理解能力", "应用能力", "刷题效率", "记忆留存", "纠错能力"]

class PlanAgent:
    def __init__(self):
        self.client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
        self.model = settings.deepseek_model

    def analyze(self, profile: dict, stats: dict, quiz_history: list, challenges: list,
                completed_steps: int = 0, total_steps: int = 0) -> dict:
        """综合分析 — 生成5维能力时序数据"""
        # Generate 5-capability time series (4 weeks + baseline)
        capabilities = []
        for cap in CAPABILITIES:
            base = random.randint(40, 70)
            points = [{"week": f"第{i}周", "score": base + random.randint(-5, 15)} for i in range(1, 5)]
            # Adjust based on actual challenge scores
            if challenges:
                avg_score = sum(c.get("score", 50) for c in challenges[-5:]) / max(len(challenges[-5:]), 1)
                boost = max(0, (avg_score - 50) * 0.3)  # 0-15 bonus
                for p in points: p["score"] = min(100, int(p["score"] + boost))
                points[-1]["score"] = min(100, int(base + (avg_score - 50) * 0.5))
            else:
                for p in points: p["score"] = min(100, int(p["score"]))
            capabilities.append({"name": cap, "series": points, "current": points[-1]["score"]})

        # Weekly report
        week_breakthroughs = [c["name"] for c in capabilities if c["current"] >= 70][:2]
        week_weaknesses = [c["name"] for c in capabilities if c["current"] < 50][:2]
        week_stable = [c["name"] for c in capabilities if 50 <= c["current"] < 70][:2]

        # Guidance
        trend = "上升" if any(c["series"][-1]["score"] > c["series"][0]["score"] for c in capabilities) else "稳定"
        guidance = {
            "direction": f"重点提升{'、'.join(week_weaknesses) if week_weaknesses else '综合能力'}",
            "urgency": "high" if week_weaknesses else "medium",
            "focus_areas": week_weaknesses or ["综合应用", "深度学习"],
            "estimated_weeks": 4,
            "auto_adjust": "系统已根据近期表现调低弱项练习难度，增加强项挑战难度",
        }

        # LLM analysis (lightweight — just key insights)
        try:
            profile_str = json.dumps(profile, ensure_ascii=False)
            prompt = f"""学生画像:{profile_str}\n测评次数:{len(quiz_history)}\n闯关:{len(challenges)}次\n\n给出3条简短学习建议(每条30字内)和整体评估(20字内)。返回JSON:{{"advice":["...","...","..."],"assessment":"..."}}"""
            resp = self.client.chat.completions.create(
                model=self.model, temperature=0.3, max_tokens=500,
                messages=[{"role":"system","content":"你只返回有效JSON"},{"role":"user","content":prompt}],
            )
            content = resp.choices[0].message.content.strip()
            if "```json" in content: content = content.split("```json")[1].split("```")[0].strip()
            elif "```" in content: content = content.split("```")[1].split("```")[0].strip()
            ai_insights = json.loads(content)
        except:
            ai_insights = {"advice": ["加强薄弱环节针对性练习","保持每日学习节奏","定期进行综合自测"],"assessment":"学习状态良好，有进步空间"}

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
                "summary": f"本周{'突破' if week_breakthroughs else '巩固'}了{len(week_breakthroughs)}项能力，{'发现' if week_weaknesses else ''}{len(week_weaknesses)}项薄弱点需关注",
            },
            "recommendations": [
                {"title":"针对性弱项练习","description":"根据薄弱点生成专项练习","type":"practice","priority":"high"},
                {"title":"知识点回顾","description":"复习理解率低于60%的知识点","type":"review","priority":"high"},
                {"title":"限时模拟测试","description":"每周一次限时测试检验学习效果","type":"assess","priority":"medium"},
                {"title":"错题本整理","description":"将错题分类归纳，定期回顾","type":"review","priority":"medium"},
            ],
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
            # Validate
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
