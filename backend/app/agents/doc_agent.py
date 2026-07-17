from app.agents.base import BaseAgent
from app.prompts.doc_prompts import DOC_SYSTEM_PROMPT


class DocAgent(BaseAgent):
    """文档生成Agent — 根据学生画像生成个性化Markdown课程文档"""

    def __init__(self):
        super().__init__("doc_agent")

    def generate(self, profile: dict, knowledge_points: list[str],
                 difficulty: str = "intermediate"):
        """同步生成个性化课程文档"""
        prompt = DOC_SYSTEM_PROMPT.format(
            profile=str(profile),
            knowledge_points=", ".join(knowledge_points),
            difficulty=difficulty,
        )
        full = ""
        for chunk in self.call_llm_stream(
            "你是一位资深大学讲师，请输出详尽的Markdown讲义。",
            prompt, temperature=0.5
        ):
            full += chunk
            yield chunk
        return full

    def run(self, state: dict) -> dict:
        """LangGraph节点 — 被编排器调用"""
        profile = state.get("profile", {})
        knowledge_points = state.get("knowledge_points", [])
        difficulty = state.get("difficulty", "intermediate")
        doc_content = ""
        for chunk in self.generate(profile, knowledge_points, difficulty):
            doc_content += chunk
        state.setdefault("resources", []).append({
            "type": "doc",
            "title": f"{'、'.join(knowledge_points[:3])} 学习文档",
            "content": doc_content,
            "generated_by": self.name,
        })
        return state
