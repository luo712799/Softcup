from app.agents.base import BaseAgent
from app.prompts.code_prompts import CODE_SYSTEM_PROMPT


class CodeAgent(BaseAgent):
    """代码实操Agent — 根据学生画像生成可运行的代码案例"""

    def __init__(self):
        super().__init__("code_agent")

    def generate(self, profile: dict, knowledge_points: list[str],
                 difficulty: str = "intermediate"):
        """同步生成代码案例"""
        prompt = CODE_SYSTEM_PROMPT.format(
            profile=str(profile),
            knowledge_points=", ".join(knowledge_points),
            difficulty=difficulty,
        )
        full = ""
        for chunk in self.call_llm_stream(
            "输出Python代码，带注释。",
            prompt, temperature=0.3
        ):
            full += chunk
            yield chunk
        return full

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        knowledge_points = state.get("knowledge_points", [])
        difficulty = state.get("difficulty", "intermediate")
        code_content = ""
        for chunk in self.generate(profile, knowledge_points, difficulty):
            code_content += chunk
        state.setdefault("resources", []).append({
            "type": "code", "title": "代码案例", "content": code_content, "generated_by": self.name,
        })
        return state
