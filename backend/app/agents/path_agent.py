import json
from app.agents.base import BaseAgent
from app.prompts.path_prompts import PATH_SYSTEM_PROMPT

class PathAgent(BaseAgent):
    def __init__(self):
        super().__init__("path_agent")

    def plan(self, profile: dict, resources: list[dict]) -> dict:
        resources_summary = [{"id": r.get("id"), "type": r.get("type"), "title": r.get("title")} for r in resources]
        prompt = PATH_SYSTEM_PROMPT.format(
            profile=str(profile),
            resources=str(resources_summary),
        )
        result = self.call_llm("你是学习路径规划专家。请输出JSON格式。", prompt, temperature=0.5)
        try:
            if "```json" in result:
                result = result.split("```json")[1].split("```")[0].strip()
            elif "```" in result:
                result = result.split("```")[1].split("```")[0].strip()
            return json.loads(result)
        except json.JSONDecodeError:
            return {"steps": [], "error": "path_parsing_failed"}

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        resources = state.get("resources", [])
        path = self.plan(profile, resources)
        state["learning_path"] = path
        return state
