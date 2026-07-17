"""
Video generation service — produces standalone HTML digital-human lecture videos.

Architecture:
- generate_video_html(): Creates a self-contained HTML file with animations + TTS
- The HTML is a complete "video" that opens in any browser
- No external API keys required
- Future: add SeeDance/D-ID API integration here
"""

import os
import json
import hashlib
from pathlib import Path

VIDEO_OUTPUT_DIR = Path(__file__).resolve().parent.parent.parent.parent / "data" / "videos"


def _ensure_output_dir():
    VIDEO_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def _generate_html(scenes: list[dict], title: str, knowledge_points: list[str]) -> str:
    """Generate a standalone HTML digital-human lecture video."""
    scenes_json = json.dumps(scenes, ensure_ascii=False)
    kp_tags = "".join(f'<span class="kp-tag">{kp}</span>' for kp in knowledge_points)

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title}</title>
<style>
* {{ margin:0; padding:0; box-sizing:border-box; }}
body {{
  font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
  background: #0a0a1a;
  color: #fff;
  overflow: hidden;
  height: 100vh;
  user-select: none;
}}
.studio {{
  display: flex;
  height: 100vh;
  position: relative;
}}
/* Left: Avatar area */
.avatar-zone {{
  flex: 0 0 42%;
  background: radial-gradient(ellipse at center, #1e1e3e 0%, #0a0a1a 70%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}}
.avatar-zone::before {{
  content: '';
  position: absolute;
  top: -50%;
  left: -50%;
  width: 200%;
  height: 200%;
  background: radial-gradient(circle at 50% 40%, rgba(108,92,231,0.15) 0%, transparent 50%);
  animation: spotlight 4s ease-in-out infinite alternate;
}}
@keyframes spotlight {{
  0% {{ transform: scale(1); opacity: 0.6; }}
  100% {{ transform: scale(1.1); opacity: 1; }}
}}
.avatar-circle {{
  width: 160px;
  height: 160px;
  border-radius: 50%;
  background: linear-gradient(135deg, #6c5ce7 0%, #a29bfe 50%, #e84393 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 80px rgba(108,92,231,0.5), 0 0 160px rgba(108,92,231,0.2);
  position: relative;
  z-index: 1;
  animation: avatarFloat 3s ease-in-out infinite;
}}
@keyframes avatarFloat {{
  0%, 100% {{ transform: translateY(0); }}
  50% {{ transform: translateY(-8px); }}
}}
.avatar-circle .emoji {{ font-size: 72px; }}
.avatar-name {{
  margin-top: 20px;
  font-size: 18px;
  font-weight: 600;
  color: #c4b5fd;
  z-index: 1;
  letter-spacing: 2px;
}}
.avatar-subtitle {{
  font-size: 12px;
  color: #8a86a3;
  margin-top: 6px;
  z-index: 1;
}}
/* Right: Content area */
.content-zone {{
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 60px 50px;
  justify-content: center;
  background: linear-gradient(135deg, #0f0f23 0%, #1a1a2e 100%);
  position: relative;
}}
.scene-counter {{
  position: absolute;
  top: 30px;
  right: 40px;
  font-size: 13px;
  color: #6c5ce7;
  font-weight: 600;
  background: rgba(108,92,231,0.1);
  padding: 6px 16px;
  border-radius: 20px;
  border: 1px solid rgba(108,92,231,0.3);
}}
.scene-title {{
  font-size: 32px;
  font-weight: 700;
  margin-bottom: 20px;
  line-height: 1.4;
  background: linear-gradient(135deg, #c4b5fd, #e84393);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  animation: titleIn 0.6s ease-out;
}}
@keyframes titleIn {{
  from {{ opacity: 0; transform: translateY(20px); }}
  to {{ opacity: 1; transform: translateY(0); }}
}}
.scene-narration {{
  font-size: 18px;
  line-height: 2;
  color: #c4c4d4;
  margin-bottom: 24px;
  animation: fadeIn 0.8s ease-out;
}}
@keyframes fadeIn {{
  from {{ opacity: 0; }}
  to {{ opacity: 1; }}
}}
.scene-image-desc {{
  font-size: 14px;
  color: #8a86a3;
  padding: 14px 20px;
  background: rgba(108,92,231,0.06);
  border-left: 3px solid #6c5ce7;
  border-radius: 0 8px 8px 0;
  font-style: italic;
}}
.progress-bar {{
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: linear-gradient(90deg, #6c5ce7, #e84393);
  transition: width 0.5s ease;
}}
.knowledge-tags {{
  position: absolute;
  bottom: 20px;
  left: 50px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}}
.kp-tag {{
  font-size: 11px;
  padding: 4px 12px;
  border-radius: 12px;
  background: rgba(108,92,231,0.12);
  color: #a29bfe;
  border: 1px solid rgba(108,92,231,0.2);
}}
/* Controls */
.controls {{
  position: fixed;
  bottom: 20px;
  right: 30px;
  display: flex;
  gap: 10px;
  z-index: 100;
}}
.ctrl-btn {{
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.15);
  background: rgba(255,255,255,0.06);
  color: #c4b5fd;
  cursor: pointer;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  backdrop-filter: blur(10px);
}}
.ctrl-btn:hover {{ background: rgba(108,92,231,0.25); border-color: #6c5ce7; }}
.ctrl-btn.active {{ background: #6c5ce7; color: #fff; border-color: #6c5ce7; }}
</style>
</head>
<body>
<div class="studio">
  <div class="avatar-zone">
    <div class="avatar-circle"><span class="emoji">🤖</span></div>
    <div class="avatar-name">AI 数字人讲师</div>
    <div class="avatar-subtitle">多智能体系统 · 个性化教学</div>
  </div>
  <div class="content-zone" id="contentZone">
    <div class="scene-counter" id="sceneCounter">1 / {len(scenes)}</div>
    <div class="scene-title" id="sceneTitle"></div>
    <div class="scene-narration" id="sceneNarration"></div>
    <div class="scene-image-desc" id="sceneImageDesc"></div>
    <div class="progress-bar" id="progressBar" style="width:0%"></div>
    <div class="knowledge-tags">{kp_tags}</div>
  </div>
</div>
<div class="controls">
  <button class="ctrl-btn" id="btnPrev" title="上一页">⏮</button>
  <button class="ctrl-btn" id="btnPlay" title="播放/暂停">▶</button>
  <button class="ctrl-btn" id="btnNext" title="下一页">⏭</button>
</div>
<script>
const SCENES = {scenes_json};
let current = 0;
let playing = false;
let timer = null;
let synth = window.speechSynthesis;

function showScene(i) {{
  if (i < 0 || i >= SCENES.length) return;
  current = i;
  const s = SCENES[i];
  document.getElementById('sceneCounter').textContent = (i+1) + ' / ' + SCENES.length;
  document.getElementById('sceneTitle').textContent = s.title || '';
  document.getElementById('sceneNarration').textContent = s.narration || '';
  document.getElementById('sceneImageDesc').textContent = '🎬 ' + (s.imageDesc || '');
  document.getElementById('progressBar').style.width = ((i+1)/SCENES.length*100) + '%';
  if (playing) speak(s.narration);
}}

function speak(text) {{
  if (!synth || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN'; u.rate = 0.95; u.pitch = 1.0;
  synth.speak(u);
}}

function togglePlay() {{
  playing = !playing;
  document.getElementById('btnPlay').classList.toggle('active', playing);
  document.getElementById('btnPlay').textContent = playing ? '⏸' : '▶';
  if (playing) {{
    speak(SCENES[current].narration);
    timer = setInterval(() => {{
      if (current < SCENES.length - 1) {{ current++; showScene(current); }}
      else {{ togglePlay(); }}
    }}, 10000);
  }} else {{
    if (timer) clearInterval(timer);
    synth.cancel();
  }}
}}

document.getElementById('btnPlay').addEventListener('click', togglePlay);
document.getElementById('btnPrev').addEventListener('click', () => {{ playing && togglePlay(); showScene(current - 1); }});
document.getElementById('btnNext').addEventListener('click', () => {{ playing && togglePlay(); showScene(current + 1); }});
document.addEventListener('keydown', e => {{
  if (e.key === ' ') {{ e.preventDefault(); togglePlay(); }}
  else if (e.key === 'ArrowRight') {{ playing && togglePlay(); showScene(current + 1); }}
  else if (e.key === 'ArrowLeft') {{ playing && togglePlay(); showScene(current - 1); }}
}});

showScene(0);
</script>
</body>
</html>"""


def generate_video(scenes: list[dict], title: str, knowledge_points: list[str]) -> str:
    """
    Generate a standalone HTML digital-human lecture video.

    Args:
        scenes: List of {{title, timestamp, imageDesc, narration}} dicts
        title: Video title
        knowledge_points: List of knowledge point strings

    Returns:
        Relative URL path to the generated video file
    """
    _ensure_output_dir()

    html = _generate_html(scenes, title, knowledge_points)
    filename_hash = hashlib.md5(html.encode()).hexdigest()[:12]
    filename = f"{filename_hash}.html"
    filepath = VIDEO_OUTPUT_DIR / filename

    with open(filepath, "w", encoding="utf-8") as f:
        f.write(html)

    # Return a relative URL that can be served
    return f"/api/videos/stream/{filename}"


def parse_scenes_from_script(script_content: str) -> list[dict]:
    """Parse video script text into structured scenes."""
    import re
    scenes = []

    slide_regex = re.compile(
        r'##\s*画面(\d+)\s*(?:\(([^)]*)\))?\s*\n'
        r'\s*\*\*画面描述\*\*[：:]\s*([^\n]*)\n'
        r'\s*\*\*旁白\*\*[：:]\s*((?:(?!\n##\s).)*)',
        re.DOTALL
    )

    for match in slide_regex.finditer(script_content):
        scenes.append({
            "title": f"第{match.group(1)}幕",
            "timestamp": match.group(2) or f"0:{len(scenes) * 30:02d}",
            "imageDesc": match.group(3).strip(),
            "narration": match.group(4).strip(),
        })

    if not scenes:
        # Fallback: split by ## headings
        sections = script_content.split('\n## ')
        for i, section in enumerate(sections):
            if not section.strip():
                continue
            lines = section.strip().split('\n')
            heading = lines[0].replace('## ', '').strip()
            body = '\n'.join(lines[1:]).strip()
            img_match = re.search(r'\*\*画面描述\*\*[：:]\s*([^\n]*)', body)
            narr_match = re.search(r'\*\*旁白\*\*[：:]\s*([\s\S]*)', body)
            scenes.append({
                "title": heading or f"第{i+1}幕",
                "timestamp": f"0:{i*30:02d}",
                "imageDesc": img_match.group(1).strip() if img_match else "",
                "narration": narr_match.group(1).strip() if narr_match else body[:200],
            })

    return scenes
