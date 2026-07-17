from app.agents.base import BaseAgent
from app.prompts.tutor_prompts import TUTOR_SYSTEM_PROMPT, TUTOR_IMAGE_PROMPT


def _escape(s: str) -> str:
    """转义花括号，防止 .format() 误解析"""
    return s.replace("{", "{{").replace("}", "}}")


class TutorAgent(BaseAgent):
    """智能辅导Agent — 根据学生画像提供个性化答疑"""

    def __init__(self):
        super().__init__("tutor_agent")

    def ask(self, question: str, profile: dict, resources: list = None) -> str:
        """流式生成辅导回答"""
        # 精简画像：只取关键字段
        slim_profile = {}
        for k in ("cognitive_style", "learning_pace", "weak_point_pref", "knowledge_base"):
            v = profile.get(k)
            if v and (isinstance(v, list) or isinstance(v, str)):
                slim_profile[k] = str(v)[:200] if isinstance(v, list) else str(v)
        prompt = TUTOR_SYSTEM_PROMPT.format(
            profile=_escape(str(slim_profile)),
            resources=_escape(str(resources or [])[:300]),
            question=_escape(question),
        )
        full = ""
        for chunk in self.call_llm_stream(
            "你是一位专业的AI学习辅导老师。请用Markdown格式给出清晰、详细的解答，数学公式使用LaTeX格式。",
            prompt, temperature=0.7, max_tokens=2048,
        ):
            full += chunk
            yield chunk
        return full

    def ask_with_image(self, text: str, ocr_text: str, profile: dict, resources: list = None) -> str:
        """流式生成图片题目辅导回答 — 将OCR识别文本作为上下文注入"""
        slim_profile = {}
        for k in ("cognitive_style", "learning_pace", "weak_point_pref"):
            v = profile.get(k)
            if v and (isinstance(v, list) or isinstance(v, str)):
                slim_profile[k] = str(v)[:200] if isinstance(v, list) else str(v)
        prompt = TUTOR_IMAGE_PROMPT.format(
            profile=_escape(str(slim_profile)),
            resources=_escape(str(resources or [])[:300]),
            user_text=_escape(text or "请解答这道题"),
            ocr_text=_escape(ocr_text or "（图片未能识别到文字）"),
        )
        full = ""
        for chunk in self.call_llm_stream(
            "你是AI学习辅导老师。学生上传了题目图片，根据OCR结果给出详细解答。",
            prompt, temperature=0.7, max_tokens=2048,
        ):
            full += chunk
            yield chunk
        return full

    def run(self, state: dict) -> dict:
        """LangGraph节点 — 被编排器调用"""
        question = state.get("tutoring_question", state.get("question", ""))
        profile = state.get("profile", {})
        resources = state.get("resources", [])

        answer = ""
        for chunk in self.ask(question, profile, resources):
            answer += chunk

        state["tutoring_answer"] = answer
        return state
