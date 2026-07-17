import json
from app.agents.base import BaseAgent
from app.prompts.quiz_prompts import QUIZ_SYSTEM_PROMPT

class QuizAgent(BaseAgent):
    def __init__(self):
        super().__init__("quiz_agent")

    def generate(self, profile: dict, knowledge_points: list[str],
                 difficulty: str = "intermediate", count: int = 5):
        """同步生成题库"""
        prompt = QUIZ_SYSTEM_PROMPT.format(
            profile=str(profile),
            knowledge_points=", ".join(knowledge_points),
            difficulty=difficulty,
            count=count,
        )
        full = ""
        for chunk in self.call_llm_stream(
            "只输出JSON数组，不要markdown包裹。",
            prompt, temperature=0.5
        ):
            full += chunk
            yield chunk
        return full

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        knowledge_points = state.get("knowledge_points", [])
        difficulty = state.get("difficulty", "intermediate")
        quiz_content = ""
        for chunk in self.generate(profile, knowledge_points, difficulty):
            quiz_content += chunk
        state.setdefault("resources", []).append({
            "type": "quiz", "title": "练习题", "content": quiz_content, "generated_by": self.name,
        })
        return state
