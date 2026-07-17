import json as _json
from app.agents.base import BaseAgent
from app.prompts.multimodal_prompts import MINDMAP_PROMPT, VIDEO_SCRIPT_PROMPT


def _repair_json(raw: str) -> str:
    """尝试修复被截断的 JSON — 关闭未闭合的字符串、括号、花括号"""
    if not raw or not raw.strip():
        return raw
    raw = raw.strip()
    # 去掉末尾不完整的键/值片段（遇到未闭合字符串时回退到上一个有效 token）
    try:
        _json.loads(raw)
        return raw  # 已经是合法 JSON
    except _json.JSONDecodeError:
        pass

    # 移除末尾不完整的片段：找到最后一个合法的 JSON token 位置
    # 策略：从尾部开始找最近的结构化闭合点
    in_string = False
    escape = False
    last_valid = 0
    depth = 0
    for i, ch in enumerate(raw):
        if escape:
            escape = False
            continue
        if ch == '\\' and in_string:
            escape = True
            continue
        if ch == '"':
            in_string = not in_string
        elif not in_string:
            if ch in '{[':
                depth += 1
            elif ch in '}]':
                depth -= 1
            # 逗号后且不在字符串内，标记为"安全截断点"
            if ch == ',' and depth >= 0:
                last_valid = i

    if in_string:
        # 字符串未闭合：回退到最后一个安全截断点
        if last_valid > 0:
            raw = raw[:last_valid + 1]  # 保留逗号
        else:
            raw = raw + '"'  # 尝试补上闭合引号

    # 补齐缺失的闭合括号
    open_braces = raw.count('{') - raw.count('}')
    open_brackets = raw.count('[') - raw.count(']')
    raw = raw.rstrip(',\n\r\t ')
    raw += ']' * max(0, open_brackets)
    raw += '}' * max(0, open_braces)

    try:
        _json.loads(raw)
        return raw
    except _json.JSONDecodeError:
        # 最后手段：尝试去掉最后不完整的键值对
        last_brace = raw.rfind('}')
        last_bracket = raw.rfind(']')
        cutoff = max(last_brace, last_bracket)
        if cutoff > 0:
            raw2 = raw[:cutoff + 1]
            try:
                _json.loads(raw2)
                return raw2
            except _json.JSONDecodeError:
                pass
        return raw


class MultimodalAgent(BaseAgent):
    def __init__(self):
        super().__init__("multimodal_agent")

    def generate_mindmap(self, knowledge_points: list[str], doc_content: str = "") -> str:
        content = doc_content if doc_content else "\n".join(f"## {kp}" for kp in knowledge_points)
        prompt = MINDMAP_PROMPT.format(doc_content=content[:3000])
        raw = self.call_llm(
            "你是知识图谱架构师。请构建知识卡片流 JSON——每个节点必须包含 name/type/weight/content/formula/children 六个字段。content 50-80 字。只输出纯 JSON，不要 Markdown 包裹。",
            prompt, temperature=0.3, max_tokens=8000)
        # 去掉可能的 Markdown 代码块包裹
        raw = raw.strip()
        if raw.startswith("```"):
            lines = raw.split("\n")
            raw = "\n".join(lines[1:]) if len(lines) > 1 else raw
        if raw.endswith("```"):
            raw = raw[: raw.rfind("```")].strip()
        # 自动修复截断的 JSON
        repaired = _repair_json(raw)
        return repaired

    def generate_video_script(self, knowledge_points: list[str], student_level: str = "intermediate") -> str:
        prompt = VIDEO_SCRIPT_PROMPT.format(knowledge_points=", ".join(knowledge_points), student_level=student_level)
        return self.call_llm("你是教学视频编导。请生成带画面描述的脚本。", prompt, temperature=0.7)

    def generate_video_script_stream(self, knowledge_points: list[str], student_level: str = "intermediate"):
        prompt = VIDEO_SCRIPT_PROMPT.format(knowledge_points=", ".join(knowledge_points), student_level=student_level)
        for chunk in self.call_llm_stream("你是教学视频编导。请生成带画面描述的脚本。", prompt, temperature=0.7):
            yield chunk

    def search_videos(self, keyword: str, count: int = 3) -> list[dict]:
        from app.utils.bilibili_scraper import search_videos, pick_best_videos
        raw = search_videos(keyword, 25)  # 拉取 25 条原始数据
        return pick_best_videos(raw, count)  # 按播放量降序，取前 count 条

    async def search_videos_async(self, keyword: str, count: int = 3) -> list[dict]:
        import asyncio
        from app.utils.bilibili_scraper import search_videos_async as bili_search, pick_best_videos
        from app.utils.xunfei_scraper import search_xunfei_courses, pick_best_xunfei

        # 并行搜索两个来源
        bili_task = bili_search(keyword, 25)
        xf_task = search_xunfei_courses(keyword, 8)
        bili_raw, xf_raw = await asyncio.gather(bili_task, xf_task, return_exceptions=True)

        if isinstance(bili_raw, Exception):
            bili_raw = []
        if isinstance(xf_raw, Exception):
            xf_raw = []

        # 讯飞放在前面
        xf_videos = pick_best_xunfei(xf_raw, count)
        bili_videos = pick_best_videos(bili_raw if isinstance(bili_raw, list) else [], count)

        return xf_videos + bili_videos

    def run(self, state: dict) -> dict:
        knowledge_points = state.get("knowledge_points", [])
        resources = state.get("resources", [])
        doc_content = ""
        for r in resources:
            if r.get("type") == "doc":
                doc_content = r.get("content", "")
                break
        mindmap = self.generate_mindmap(knowledge_points, doc_content)
        student_level = state.get("profile", {}).get("learning_pace", "intermediate")
        video_script = self.generate_video_script(knowledge_points, student_level)
        state["resources"].append({"type": "mindmap", "title": "思维导图", "content": mindmap, "generated_by": self.name})
        state["resources"].append({"type": "video", "title": "教学视频脚本", "content": video_script, "generated_by": self.name})
        return state
