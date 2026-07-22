from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

PURPLE = RGBColor(0x6C, 0x5C, 0xE7)
PURPLE_DARK = RGBColor(0x4A, 0x3D, 0xB5)
PURPLE_LIGHT = RGBColor(0xA2, 0x9B, 0xFE)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
DARK = RGBColor(0x1E, 0x1B, 0x2E)
GRAY = RGBColor(0x59, 0x55, 0x7A)
LIGHT_BG = RGBColor(0xF5, 0xF4, 0xF8)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)

def add_bg(slide, color):
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = color

def add_shape(slide, left, top, width, height, color, shape_type=MSO_SHAPE.RECTANGLE):
    shape = slide.shapes.add_shape(shape_type, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    return shape

def add_text(slide, left, top, width, height, text, size=18, color=DARK, bold=False, align=PP_ALIGN.LEFT, font='Microsoft YaHei'):
    tb = slide.shapes.add_textbox(left, top, width, height)
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(size)
    p.font.color.rgb = color
    p.font.bold = bold
    p.font.name = font
    p.alignment = align
    return tb

def add_placeholder(slide, left, top, width, height, label):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = RGBColor(0xFA, 0xF9, 0xF7)
    shape.line.color.rgb = PURPLE_LIGHT
    shape.line.width = Pt(1.5)
    shape.line.dash_style = 2
    tf = shape.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = f"[ 此处插入 {label} ]"
    p.font.size = Pt(14)
    p.font.color.rgb = GRAY
    p.font.name = 'Microsoft YaHei'
    p.alignment = PP_ALIGN.CENTER

# ====== SLIDE 1: Cover ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, PURPLE)
add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.08), PURPLE_LIGHT)
add_shape(s, Inches(0), Inches(7.42), Inches(13.333), Inches(0.08), PURPLE_LIGHT)
add_shape(s, Inches(8), Inches(0), Inches(5.333), Inches(7.5), RGBColor(0x5A,0x4E,0xD0))
add_text(s, Inches(1.5), Inches(2.0), Inches(10), Inches(1.2), "智  程", 72, WHITE, True)
add_text(s, Inches(1.5), Inches(3.2), Inches(10), Inches(0.6), "因材施教智能学习引擎", 36, RGBColor(0xE0,0xDC,0xEC))
add_text(s, Inches(1.5), Inches(4.5), Inches(8), Inches(0.4), "参赛队伍：智程无限  |  队伍编号：01018368", 18, RGBColor(0xCC,0xC8,0xE0))
add_text(s, Inches(1.5), Inches(5.1), Inches(8), Inches(0.4), '第十五届"中国软件杯"大学生软件设计大赛 A3 赛题', 16, RGBColor(0xAA,0xA4,0xC0))
add_shape(s, Inches(10.5), Inches(5.5), Inches(2), Inches(2), WHITE, MSO_SHAPE.OVAL)
add_placeholder(s, Inches(10.7), Inches(5.7), Inches(1.6), Inches(1.6), "Logo图片")

# ====== SLIDE 2: TOC ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, WHITE)
add_shape(s, Inches(0), Inches(0), Inches(0.12), Inches(7.5), PURPLE)
add_text(s, Inches(0.8), Inches(0.5), Inches(5), Inches(0.6), "目  录", 36, DARK, True)
add_shape(s, Inches(0.8), Inches(1.2), Inches(2), Inches(0.04), PURPLE)
items = [("01","项目背景与概述"),("02","系统架构设计"),("03","核心功能模块"),("04","技术创新亮点"),("05","应用场景"),("06","团队介绍")]
for i,(n,t) in enumerate(items):
    y = Inches(2.0)+Inches(i*0.9)
    add_shape(s, Inches(1.5), y+Inches(0.1), Inches(0.5), Inches(0.5), PURPLE, MSO_SHAPE.ROUNDED_RECTANGLE)
    add_text(s, Inches(1.5), y+Inches(0.15), Inches(0.5), Inches(0.4), n, 16, WHITE, True, PP_ALIGN.CENTER)
    add_text(s, Inches(2.3), y, Inches(6), Inches(0.5), t, 22, DARK, True)
    add_shape(s, Inches(2.3), y+Inches(0.55), Inches(8), Inches(0.01), RGBColor(0xE8,0xE5,0xF0))
add_placeholder(s, Inches(8.5), Inches(2.0), Inches(4), Inches(4.5), "系统截图或架构图")

# ====== SLIDE 3: Overview ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, LIGHT_BG)
add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.06), PURPLE)
add_text(s, Inches(0.8), Inches(0.5), Inches(8), Inches(0.6), "01  项目背景与概述", 32, DARK, True)
add_shape(s, Inches(0.8), Inches(1.15), Inches(2.5), Inches(0.04), PURPLE)
pts = [
    '● 赛题来源：第十五届"中国软件杯"大学生软件设计大赛 A3 赛题',
    '● 核心目标：构建多智能体系统，为高校 AI 专业学生打造个性化学习引擎',
    "● 核心理念：因材施教——通过多智能体协作实现智能化、精准化的学习引导",
    "● 技术栈：FastAPI + React + LangGraph + DeepSeek + ChromaDB + SQLite",
    "● 覆盖功能：画像构建 / 资源生成 / 路径规划 / 智能辅导 / 学习评估 / 学习规划",
]
for i,p in enumerate(pts):
    add_text(s, Inches(0.8), Inches(1.8)+Inches(i*0.65), Inches(8), Inches(0.5), p, 14, DARK)
add_placeholder(s, Inches(9.3), Inches(1.5), Inches(3.5), Inches(5.2), "系统整体效果截图")

# ====== SLIDE 4: Architecture ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, WHITE)
add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.06), PURPLE)
add_text(s, Inches(0.8), Inches(0.5), Inches(8), Inches(0.6), "02  系统架构设计", 32, DARK, True)
add_shape(s, Inches(0.8), Inches(1.15), Inches(2.5), Inches(0.04), PURPLE)
arch = (
    "前端展示层 (React + Ant Design)：仪表盘|画像构建|学习资源|学习路径|辅导|评估|规划\n\n"
    "══════════════════════ API 网关层 (FastAPI + SSE) ══════════════════════\n\n"
    "多智能体协作层：画像Agent|文档Agent|题库Agent|多模态Agent|代码Agent|路径Agent|辅导Agent|规划Agent\n\n"
    "══════════════ 数据存储层：SQLite/MySQL | Redis | ChromaDB ══════════════\n\n"
    "══════ 外部服务层：DeepSeek大模型 | 讯飞人才呀API | B站Wbi签名API | 阿里百炼OCR ══════"
)
add_text(s, Inches(0.8), Inches(1.6), Inches(12), Inches(5.5), arch, 12, DARK, False, PP_ALIGN.LEFT, 'Consolas')

# ====== SLIDES 5-11: Core Modules ======
modules = [
    ("03  核心功能 — 学习仪表盘","仪表盘",
     "● 顶部横幅：画像完整度+学习时长+综合评分\n● 六维雷达图：实时展示6维画像数据\n● 学习路径卡片：步骤列表+完成进度统计\n● 学习资源卡片：横向滚动5类资源预览\n● 智能辅导卡片：最近3条对话记录\n● 学习评估卡片：综合评分+6维进度条\n● 学习规划卡片：3阶段进度+环形进度图\n● 数据联动：所有卡片数据均来自真实API，缓存策略秒开"),
    ("03  核心功能 — 画像构建","画像构建",
     "● 对话式画像采集：自然语言对话了解学生背景\n● 六维画像提取：知识基础/认知风格/易错偏好/学习目标/学习节奏/专业背景\n● 实时雷达图更新：对话完成后自动刷新画像\n● 历史快照对比：时间轴滑块查看画像演进\n● 重置与重建：一键清空对话历史重新构建"),
    ("03  核心功能 — 学习资源","学习资源",
     "● 五类资源生成：文档/练习题/思维导图/代码案例/教学视频\n● 智能拆单：根据画像推荐最佳学习模式\n● 全面攻克：并行生成全部5种资源，SSE流式追踪\n● 双源视频：讯飞人才呀API+B站Wbi签名，228门真实课程\n● 资源下载：支持Markdown/Word格式导出"),
    ("03  核心功能 — 学习路径","学习路径",
     "● 基于画像自动规划个性化学习路径\n● 闯关式学习：每关5题，正确率>=70%过关\n● 三级自适应：100%满分直通/70-99%过关+补习/<70%变体强化\n● 关卡锁定：前一关满分完成才解锁后一关\n● 配套资源一键生成+AI伴学实时答疑\n● 失败时自动插入紧急强化步骤"),
    ("03  核心功能 — 智能辅导","智能辅导",
     "● 多模态对话：文本输入+图片OCR识别\n● SSE流式输出，LaTeX公式渲染\n● 侧边栏会话管理：按时间分组历史对话\n● 反馈机制：点赞/纠错+具体原因收集\n● 知识点命名：LLM自动提取核心关键词为会话标题"),
    ("03  核心功能 — 学习评估","学习评估",
     "● 基础统计：学习总时长/练习次数/平均得分/资源数\n● 六维雷达图+达成率仪表+知识点热力图\n● 4Tab深度分析：概览/学习轨迹/深度分析/行动建议\n● AI动态建议：5维度智能规则引擎精准推荐\n● 学习时长追踪：登录即计时，日上限8小时"),
    ("03  核心功能 — 学习规划","学习规划",
     "● 5维能力曲线：理解/应用/刷题效率/记忆留存/纠错能力\n● 真实数据驱动：Behavior+Conversation+Resource三表聚合\n● 智能笔记：LLM自动摘要+用户Markdown手写笔记\n● AI动态调整：多维度阈值检测+个性化建议\n● 知识点详解：重点/难点/示例/前置/关联结构化呈现"),
]
for i,(title,short,desc) in enumerate(modules):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    add_bg(s, WHITE if i%2==0 else LIGHT_BG)
    add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.06), PURPLE)
    add_text(s, Inches(0.8), Inches(0.35), Inches(10), Inches(0.5), title, 28, DARK, True)
    add_shape(s, Inches(0.8), Inches(0.95), Inches(2.5), Inches(0.04), PURPLE)
    add_text(s, Inches(0.8), Inches(1.4), Inches(7.5), Inches(5.5), desc, 13, DARK)
    add_placeholder(s, Inches(9.0), Inches(1.4), Inches(3.8), Inches(5.5), f"{short}页面截图")

# ====== SLIDE 12: Innovation ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, PURPLE)
add_text(s, Inches(0.8), Inches(0.5), Inches(10), Inches(0.6), "04  技术创新亮点", 36, WHITE, True)
add_shape(s, Inches(0.8), Inches(1.2), Inches(2.5), Inches(0.04), WHITE)
inno = [
    ("多智能体协同架构","7个专业Agent通过编排器统一调度，画像构建到资源生成到路径规划全链路自动化"),
    ("六维学情画像引擎","对话式动态采集+实时雷达图，驱动下游所有模块，支持历史快照对比"),
    ("三级自适应闯关系统","满分直通/及格补强/变体强化，自动生成补强关卡形成检测-补强-再测闭环"),
    ("跨平台资源聚合","国内首创接入讯飞人才呀API+B站Wbi签名，并行搜索228门课程+海量视频"),
    ("智能笔记人机协作","LLM自动摘要+用户Markdown笔记，知识沉淀可编辑可扩展"),
    ("实时流式交互体验","SSE流式输出+数据缓存秒开+热力图动态渲染，流畅的AI产品体验"),
]
for i,(t,d) in enumerate(inno):
    row = i//2; col = i%2
    x = Inches(0.8)+Inches(col*6.1)
    y = Inches(1.8)+Inches(row*2.6)
    add_shape(s, x, y, Inches(5.8), Inches(2.2), RGBColor(0x5A,0x4E,0xD0), MSO_SHAPE.ROUNDED_RECTANGLE)
    add_text(s, x+Inches(0.3), y+Inches(0.2), Inches(5.2), Inches(0.4), t, 18, WHITE, True)
    add_text(s, x+Inches(0.3), y+Inches(0.8), Inches(5.2), Inches(1.2), d, 12, RGBColor(0xE0,0xDC,0xEC))

# ====== SLIDE 13: Scenarios ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, WHITE)
add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.06), PURPLE)
add_text(s, Inches(0.8), Inches(0.5), Inches(8), Inches(0.6), "05  应用场景与价值", 32, DARK, True)
add_shape(s, Inches(0.8), Inches(1.15), Inches(2.5), Inches(0.04), PURPLE)
scenarios = [("高校AI教学","为人工智能专业学生提供个性化学习路径\n替代传统一刀切教学模式"),("编程培训","根据学员基础自动生成差异化训练方案\n提升教学效率和学员满意度"),("企业内训","为企业技术团队定制系统化AI技能提升路径\n跟踪学习进度和技能图谱"),("个人自学","自主驱动的终身学习工具\n从知识空白到技能精通的全程AI陪伴")]
for i,(t,d) in enumerate(scenarios):
    x = Inches(0.8)+Inches(i*3.1)
    add_shape(s, x, Inches(1.8), Inches(2.8), Inches(3.5), LIGHT_BG, MSO_SHAPE.ROUNDED_RECTANGLE)
    add_shape(s, x, Inches(1.8), Inches(2.8), Inches(0.06), PURPLE)
    add_text(s, x+Inches(0.3), Inches(2.1), Inches(2.2), Inches(0.4), t, 18, PURPLE, True)
    add_text(s, x+Inches(0.3), Inches(2.7), Inches(2.2), Inches(2.2), d, 12, DARK)
add_placeholder(s, Inches(0.8), Inches(5.8), Inches(12), Inches(1.2), "应用场景示意图或截图拼贴")

# ====== SLIDE 14: Team ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, LIGHT_BG)
add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.06), PURPLE)
add_text(s, Inches(0.8), Inches(0.5), Inches(8), Inches(0.6), "06  团队介绍与致谢", 32, DARK, True)
add_shape(s, Inches(0.8), Inches(1.15), Inches(2.5), Inches(0.04), PURPLE)
add_text(s, Inches(0.8), Inches(2.0), Inches(10), Inches(0.5), "参赛队伍：智程无限  |  队伍编号：01018368", 22, PURPLE, True)
add_text(s, Inches(0.8), Inches(2.6), Inches(10), Inches(0.5), "作品名称：智程 —— 因材施教智能学习引擎", 20, DARK)
team = "团队成员：\n  · 成员A — 主架构/统筹（系统架构设计、核心Agent链路、Code Review）\n  · 成员B — 主力开发（前端核心页面、后端API实现、集成联调）\n  · 成员C — 开发+保障（辅助模块、测试用例、比赛文档、部署运维）\n\n技术栈：Python · FastAPI · React · LangGraph · DeepSeek · SQLite · Redis · ChromaDB\n开发工具：Claude Code · VS Code · Git · Docker"
add_text(s, Inches(0.8), Inches(3.3), Inches(12), Inches(3.5), team, 14, DARK)
add_placeholder(s, Inches(9.5), Inches(2.0), Inches(3), Inches(3), "团队照片")

# ====== SLIDE 15: Thanks ======
s = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(s, PURPLE)
add_shape(s, Inches(0), Inches(0), Inches(13.333), Inches(0.08), WHITE)
add_shape(s, Inches(0), Inches(7.42), Inches(13.333), Inches(0.08), WHITE)
add_text(s, Inches(2), Inches(2.5), Inches(9), Inches(1), "感谢聆听", 60, WHITE, True, PP_ALIGN.CENTER)
add_text(s, Inches(2), Inches(3.8), Inches(9), Inches(0.6), "智程 —— 因材施教智能学习引擎", 28, RGBColor(0xE0,0xDC,0xEC), False, PP_ALIGN.CENTER)
add_text(s, Inches(2), Inches(4.8), Inches(9), Inches(0.5), "智程无限团队  |  01018368", 20, RGBColor(0xCC,0xC8,0xE0), False, PP_ALIGN.CENTER)
add_text(s, Inches(2), Inches(5.5), Inches(9), Inches(0.5), '第十五届"中国软件杯"大学生软件设计大赛', 16, RGBColor(0xAA,0xA4,0xC0), False, PP_ALIGN.CENTER)

out = "e:/罗政轩学杂/Claude仓库/Softwarecup/智程_系统演示PPT.pptx"
prs.save(out)
print(f"PPT saved: {out}")
print(f"Slides: {len(prs.slides)}")
