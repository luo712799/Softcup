import json
from app.agents.base import BaseAgent
from app.prompts.profile_prompts import PROFILE_SYSTEM_PROMPT, PROFILE_EXTRACT_PROMPT

class ProfileAgent(BaseAgent):
    def __init__(self):
        super().__init__("profile_agent")

    def chat(self, user_message: str, history: list[dict]) -> iter:
        """流式对话，yield chunks。永久Token保护：只保留最近3轮对话。"""
        # 硬限制：不管 history 有多长，只截取最近 3 轮（6条消息），防止 Token 超限
        if len(history) > 6:
            history = history[-6:]

        messages_str = ""
        for msg in history:
            role_label = "学生" if msg["role"] == "user" else "助手"
            messages_str += f"{role_label}: {msg['content']}\n"

        full_prompt = f"对话历史：\n{messages_str}\n学生: {user_message}\n助手:"
        for chunk in self.call_llm_stream(PROFILE_SYSTEM_PROMPT, full_prompt):
            yield chunk

    def extract_profile(self, conversation_text: str) -> dict:
        """Extract structured profile from conversation"""
        prompt = PROFILE_EXTRACT_PROMPT.format(conversation=conversation_text)
        result = self.call_llm("你是一个JSON提取器。只输出有效JSON，不要解释。", prompt, temperature=0.3)
        try:
            if "```json" in result:
                result = result.split("```json")[1].split("```")[0].strip()
            elif "```" in result:
                result = result.split("```")[1].split("```")[0].strip()
            data = json.loads(result)
            # Normalize keys: map common LLM deviations to expected keys
            return self._normalize_keys(data)
        except json.JSONDecodeError:
            return {"error": "profile_extraction_failed", "raw": result[:500]}

    def _normalize_keys(self, data: dict) -> dict:
        """Map common LLM key deviations to expected profile field names"""
        key_map = {
            # knowledge_base variants
            "known_skills": "knowledge_base",
            "skills": "knowledge_base",
            "knowledge": "knowledge_base",
            # major_background variants
            "major": "major_background",
            "background": "major_background",
            "major_background": "major_background",
            # learning_goal variants
            "target_skill": "learning_goal",
            "goal": "learning_goal",
            "target": "learning_goal",
            # cognitive_style variants
            "style": "cognitive_style",
            "learning_style": "cognitive_style",
            # learning_pace variants
            "pace": "learning_pace",
            # weak_point_pref variants
            "weakness": "weak_point_pref",
            "weak_points": "weak_point_pref",
        }
        normalized = {}
        for key, value in data.items():
            target = key_map.get(key, key)
            # Merge grade into major_background if separate
            if key == "grade" and "major_background" not in data:
                if "major_background" in normalized:
                    if isinstance(normalized["major_background"], dict):
                        normalized["major_background"]["年级"] = value
                    continue
                else:
                    normalized["major_background"] = {"专业": "", "年级": value, "已修课程": []}
                    continue
            # Ensure major_background is a dict if it came as a string
            if target == "major_background" and isinstance(value, str):
                value = {"专业": value, "年级": "", "已修课程": []}
            # Normalize knowledge_base: if list, wrap in dict
            if target == "knowledge_base" and isinstance(value, list):
                value = {"已掌握": value, "薄弱": []}
            # Normalize learning_goal: if string, wrap in dict
            if target == "learning_goal" and isinstance(value, str):
                value = {"短期": [value], "中期": [], "长期": ""}
            # Normalize learning_pace to standard values
            if target == "learning_pace" and value:
                pace_map = {
                    "快": "快速", "快速": "快速",
                    "正常": "正常", "中等": "正常",
                    "慢": "细致", "细致": "细致",
                }
                value = pace_map.get(value, value)
            normalized[target] = value
        return normalized

    def run(self, state: dict) -> dict:
        conversation = state.get("conversation", "")
        profile = self.extract_profile(conversation)
        state["profile"] = profile
        return state
