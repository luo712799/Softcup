"""B站视频搜索 — Wbi 签名 + 搜索API，返回封面+BV号"""
import hashlib
import time
import urllib.parse
from functools import reduce

import httpx

# Wbi 签名混入密钥对照表（B站公开）
MIXIN_KEY_ENC_TAB = [
    46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
    27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
    37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
    22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 52, 44, 34
]

# 缓存 img_key + sub_key，避免每次请求都调 nav 接口
_wbi_cache: dict = {}


def _get_mixin_key(orig_key: str) -> str:
    """对原始 key 进行字符重排，取前 32 位"""
    return reduce(lambda s, i: s + orig_key[i], MIXIN_KEY_ENC_TAB, "")[:32]


def _fetch_wbi_keys() -> tuple[str, str]:
    """从 B站 nav 接口获取 img_key 和 sub_key"""
    if _wbi_cache.get("ts", 0) > time.time() - 3600:
        return _wbi_cache["img_key"], _wbi_cache["sub_key"]

    try:
        resp = httpx.get(
            "https://api.bilibili.com/x/web-interface/nav",
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Referer": "https://www.bilibili.com/",
            },
            timeout=8.0,
        )
        data = resp.json().get("data", {})
        wbi_img = data.get("wbi_img", {})
        img_url = wbi_img.get("img_url", "")
        sub_url = wbi_img.get("sub_url", "")
        # 从 URL 中提取文件名（去掉扩展名）
        img_key = img_url.split("/")[-1].split(".")[0]
        sub_key = sub_url.split("/")[-1].split(".")[0]
        if img_key and sub_key:
            _wbi_cache["img_key"] = img_key
            _wbi_cache["sub_key"] = sub_key
            _wbi_cache["ts"] = time.time()
        return img_key, sub_key
    except Exception:
        return "", ""


def _sign_params(params: dict) -> dict:
    """为请求参数添加 Wbi 签名"""
    img_key, sub_key = _fetch_wbi_keys()
    if not img_key or not sub_key:
        # 拿不到 key 时降级：不加签名直接请求（可能被拒）
        return params

    mixin_key = _get_mixin_key(img_key + sub_key)
    params["wts"] = int(time.time())
    # 按 key 排序
    sorted_items = sorted(params.items(), key=lambda x: x[0])
    query = urllib.parse.urlencode(sorted_items)
    sign = hashlib.md5((query + mixin_key).encode()).hexdigest()
    params["w_rid"] = sign
    return params


async def _fetch_wbi_keys_async() -> tuple[str, str]:
    """异步获取 Wbi 密钥"""
    if _wbi_cache.get("ts", 0) > time.time() - 3600:
        return _wbi_cache["img_key"], _wbi_cache["sub_key"]

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                "https://api.bilibili.com/x/web-interface/nav",
                headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                    "Referer": "https://www.bilibili.com/",
                },
            )
            data = resp.json().get("data", {})
            wbi_img = data.get("wbi_img", {})
            img_url = wbi_img.get("img_url", "")
            sub_url = wbi_img.get("sub_url", "")
            img_key = img_url.split("/")[-1].split(".")[0]
            sub_key = sub_url.split("/")[-1].split(".")[0]
            if img_key and sub_key:
                _wbi_cache["img_key"] = img_key
                _wbi_cache["sub_key"] = sub_key
                _wbi_cache["ts"] = time.time()
            return img_key, sub_key
    except Exception:
        return "", ""


async def _sign_params_async(params: dict) -> dict:
    """异步版 Wbi 签名"""
    img_key, sub_key = await _fetch_wbi_keys_async()
    if not img_key or not sub_key:
        return params
    mixin_key = _get_mixin_key(img_key + sub_key)
    params["wts"] = int(time.time())
    sorted_items = sorted(params.items(), key=lambda x: x[0])
    query = urllib.parse.urlencode(sorted_items)
    sign = hashlib.md5((query + mixin_key).encode()).hexdigest()
    params["w_rid"] = sign
    return params


async def search_videos_async(keyword: str, count: int = 3) -> list[dict]:
    """异步搜索 B站视频，返回含封面的视频列表"""
    params = await _sign_params_async({
        "keyword": keyword,
        "search_type": "video",
        "order": "click",
        "duration": 4,
        "page": 1,
    })

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://api.bilibili.com/x/web-interface/wbi/search/all/v2",
                params=params,
                headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                    "Referer": "https://www.bilibili.com/",
                },
            )
            data = resp.json()
            if data.get("code") != 0:
                return _fallback(keyword, count)

            result_groups = data.get("data", {}).get("result", [])
            video_group = None
            for group in result_groups:
                if group.get("result_type") == "video":
                    video_group = group
                    break

            if not video_group:
                return _fallback(keyword, count)

            # 收集 B站 返回的全部视频（不过早截断，留给排序阶段筛选）
            videos = []
            for item in video_group.get("data", []):
                if item.get("type") != "video":
                    continue
                cover = item.get("pic", "")
                if cover.startswith("//"):
                    cover = "https:" + cover
                title = item.get("title", "")
                title = title.replace('<em class="keyword">', "").replace("</em>", "")
                play_raw = item.get("play", 0) or 0
                # B站 play 字段可能是 int 或 str
                try:
                    play_count = int(play_raw)
                except (ValueError, TypeError):
                    play_count = 0
                videos.append({
                    "title": title,
                    "url": f"https://www.bilibili.com/video/{item.get('bvid', '')}",
                    "bvid": item.get("bvid", ""),
                    "cover": cover,
                    "author": item.get("author", ""),
                    "play": play_count,
                    "duration": item.get("duration", ""),
                    "description": (item.get("description", "") or "")[:200],
                })
                if len(videos) >= count:
                    break

            if not videos:
                return _fallback(keyword, count)
            return videos

    except Exception:
        return _fallback(keyword, count)


def search_videos(keyword: str, count: int = 3) -> list[dict]:
    """同步版 B站视频搜索（为兼容旧调用保留）"""
    import asyncio as _asyncio
    try:
        loop = _asyncio.get_event_loop()
        if loop.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as pool:
                future = pool.submit(lambda: _asyncio.run(search_videos_async(keyword, count)))
                return future.result(timeout=15)
        return _asyncio.run(search_videos_async(keyword, count))
    except Exception:
        return _fallback(keyword, count)


def _fallback(keyword: str, count: int) -> list[dict]:
    """API 失败时的降级方案：返回 B站搜索页链接"""
    kw = urllib.parse.quote(keyword)
    return [{
        "title": f"B站搜索「{keyword}」教学视频",
        "url": f"https://search.bilibili.com/all?keyword={kw}&order=click&duration=4",
        "bvid": "",
        "cover": "",
        "author": "Bilibili",
        "play": 0,
        "duration": "",
        "description": f"点击跳转B站查看「{keyword}」相关教学视频",
    }]


def pick_best_videos(videos: list[dict], pick_count: int = 3) -> list[dict]:
    """按播放量降序排列，取前 pick_count 条（只保留有 bvid 的真实视频）"""
    valid = [v for v in videos if v.get("bvid")]
    # 按播放量降序排列：play 字段已在上游规范化为 int
    valid.sort(key=lambda x: int(x.get("play", 0) or 0), reverse=True)
    if valid:
        return valid[:pick_count]
    # 无有效 bvid 时（降级搜索结果），保持原顺序
    fallback = videos[:pick_count]
    fallback.sort(key=lambda x: int(x.get("play", 0) or 0), reverse=True)
    return fallback
