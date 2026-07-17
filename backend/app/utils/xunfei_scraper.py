"""讯飞"人才呀"平台课程搜索 — 调用真实API"""
import httpx
import difflib

API_URL = "http://rencaiya.vip/api/sop/course/eduOnlineCourse"
_course_cache: list[dict] = []
_cache_ts: float = 0


async def _fetch_all_courses() -> list[dict]:
    """拉取讯飞全量课程列表（缓存1小时）"""
    global _course_cache, _cache_ts
    import time
    if _course_cache and (time.time() - _cache_ts) < 3600:
        return _course_cache

    all_courses = []
    page = 1
    async with httpx.AsyncClient(timeout=15.0) as client:
        while True:
            try:
                resp = await client.post(
                    API_URL,
                    json={"page": page, "size": 50},
                    headers={
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                        "Content-Type": "application/json",
                    },
                )
                data = resp.json()
                if data.get("code") != 200:
                    break
                courses = data.get("data", {}).get("courseList", [])
                if not courses:
                    break
                all_courses.extend(courses)
                total = data.get("data", {}).get("totalCourse", 0)
                if len(all_courses) >= total:
                    break
                page += 1
            except Exception:
                break

    _course_cache = all_courses
    _cache_ts = time.time()
    return all_courses


async def search_xunfei_courses(keyword: str, count: int = 5) -> list[dict]:
    """搜索讯飞人才呀课程，返回匹配的视频列表"""
    try:
        courses = await _fetch_all_courses()
    except Exception:
        courses = []

    if not courses:
        return []

    keyword_lower = keyword.lower()
    scored = []
    for c in courses:
        name = (c.get("courseName") or "").lower()
        desc = (c.get("describe") or "").lower()
        ability = (c.get("masterAbility") or "").lower()

        score = 0
        if keyword_lower in name:
            score += 100
        if keyword_lower in desc:
            score += 50
        if keyword_lower in ability:
            score += 30

        # 分词匹配
        for part in keyword_lower.replace("，", ",").replace("、", ",").replace(" ", ",").split(","):
            part = part.strip()
            if part and len(part) >= 2:
                if part in name:
                    score += 30
                if part in desc:
                    score += 15
                seq = difflib.SequenceMatcher(None, part, name)
                if seq.ratio() > 0.5:
                    score += int(seq.ratio() * 20)

        if score > 0:
            scored.append((score, c))

    scored.sort(key=lambda x: x[0], reverse=True)

    result = []
    for _, c in scored[:count]:
        course_id = c.get("courseId", "")
        cover = c.get("cover") or ""
        result.append({
            "title": c.get("courseName", "讯飞课程"),
            "url": f"http://rencaiya.vip/college/courseinfo/{course_id}",
            "cover": cover,
            "author": "讯飞人才呀",
            "play": 1000,
            "bvid": f"xf_{course_id}",
            "duration": "",
            "description": (c.get("describe") or "")[:200],
            "source": "xunfei",
        })

    return result


def pick_best_xunfei(videos: list[dict], count: int = 3) -> list[dict]:
    return videos[:count]
