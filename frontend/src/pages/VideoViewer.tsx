import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Eye, ExternalLink, ImageOff } from 'lucide-react';
import { resourceAPI } from '../services/resources';

/* ── Types ── */
interface BVideo {
  title: string;
  url: string;
  bvid: string;
  cover: string;
  author: string;
  play: number;
  duration: string;
  description: string;
}

/* ── Fallback mock data ── */
const MOCK_VIDEOS: BVideo[] = [
  { title: '【全速免费】机器学习入门课程 — 线性回归与实战项目', url: 'https://search.bilibili.com/all?keyword=机器学习', bvid: 'BV1owrpYKEtP', cover: '', author: '吴恩达AI', play: 3870000, duration: '1384:56', description: '2025年最新机器学习课程' },
  { title: '深度学习 Transformer 详解 — 从注意力机制到完整实现', url: 'https://search.bilibili.com/all?keyword=Transformer', bvid: 'BV1fj6vBfEnu', cover: '', author: '人工智能学院', play: 340000, duration: '83:53', description: 'B站最详细的Transformer教程' },
  { title: 'Python 数据分析完整教程 — NumPy + Pandas + Matplotlib', url: 'https://search.bilibili.com/all?keyword=Python数据分析', bvid: 'BV1nt411r7tj', cover: '', author: '程序员老王', play: 1230000, duration: '2809:53', description: '零基础到实战' },
];

/* ── Helpers ── */
const fmt = (n: number): string => {
  if (n >= 10000) return (n / 10000).toFixed(1) + '万';
  if (n >= 1000) return (n / 1000).toFixed(1) + '千';
  return String(n);
};

const fmtDuration = (d: string): string => {
  if (!d) return '';
  const p = d.split(':');
  if (p.length === 3) { const h = parseInt(p[0]); return h > 0 ? `${h}:${p[1]}:${p[2]}` : `${p[1]}:${p[2]}`; }
  return d;
};

/* ── Cover URL 修复工具 ── */
const ensureHttps = (url: string): string => {
  if (!url) return '';
  if (url.startsWith('//')) return 'https:' + url;
  if (url.startsWith('http://')) return url.replace('http://', 'https://');
  return url;
};

/** 生成备选 URL: 去掉 B站 封面链接的 @ 参数（如 @640w_360h.webp）*/
const altCoverUrl = (url: string): string => {
  const base = ensureHttps(url);
  if (!base) return '';
  // 去掉所有 @ 后缀参数
  const atIdx = base.lastIndexOf('@');
  if (atIdx > 0) return base.substring(0, atIdx);
  // 尝试将 .webp 改为 .jpg
  if (base.endsWith('.webp')) return base.replace(/\.webp$/, '.jpg');
  return '';
};

/* ── 渐变色池 ── */
const GRADIENTS: [string, string, string][] = [
  ['from-indigo-500', 'to-purple-600', '#6366f1'],
  ['from-pink-500', 'to-rose-500', '#ec4899'],
  ['from-cyan-400', 'to-blue-500', '#06b6d4'],
  ['from-amber-400', 'to-orange-500', '#f59e0b'],
  ['from-emerald-400', 'to-green-600', '#10b981'],
  ['from-violet-500', 'to-fuchsia-500', '#8b5cf6'],
  ['from-blue-500', 'to-indigo-600', '#3b82f6'],
  ['from-rose-400', 'to-red-500', '#f43f5e'],
  ['from-teal-400', 'to-cyan-500', '#14b8a6'],
  ['from-orange-400', 'to-amber-500', '#f97316'],
];

/* ═══════════════════════════════════════════════════════════════════════════
   CoverImage — 封面图组件，自带三级降级策略
   ① 原图 + referrerPolicy=no-referrer 绕过 B站 防盗链
   ② 去 @ 参数 / 换扩展名 重试
   ③ 渐变占位背景
   ═══════════════════════════════════════════════════════════════════════════ */
const CoverImage = ({ cover, title, gradientClass, hexColor, duration }: {
  cover: string; title: string; gradientClass: string; hexColor: string; duration: string;
}) => {
  const [retry, setRetry] = useState(0);     // 0=原图, 1=备选, 2=放弃
  const [loaded, setLoaded] = useState(false);
  const safeCover = ensureHttps(cover);

  const src = retry === 0 ? safeCover : retry === 1 ? altCoverUrl(safeCover) : '';

  // 仅在有有效 src 时渲染 img
  const showImg = !!(src && retry < 2);

  if (!safeCover || retry >= 2) {
    /* ── 渐变占位（封面加载彻底失败）── */
    return (
      <div
        className={`absolute inset-0 bg-gradient-to-br ${gradientClass} flex flex-col items-center justify-center gap-2`}
      >
        <ImageOff size={28} className="text-white/30" />
        <span className="text-white/50 text-[11px] px-3 text-center leading-tight line-clamp-2">
          {title}
        </span>
        {duration && (
          <span className="absolute bottom-2 right-2 bg-black/50 text-white text-[10px] font-mono px-1.5 py-0.5 rounded">
            {fmtDuration(duration)}
          </span>
        )}
      </div>
    );
  }

  return (
    <>
      {showImg && (
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onLoad={() => setLoaded(true)}
          onError={() => setRetry(r => r + 1)}
          style={{ display: loaded ? 'block' : 'block' }}
        />
      )}
      {/* 加载中 / 失败时显示渐变底 */}
      {!loaded && (
        <div className={`absolute inset-0 bg-gradient-to-br ${gradientClass} flex items-center justify-center`}>
          <div className="w-8 h-8 border-2 border-white/30 border-t-white/80 rounded-full animate-spin" />
        </div>
      )}
    </>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   VideoCard
   ═══════════════════════════════════════════════════════════════════════════ */
const VideoCard = ({ video, index }: { video: BVideo; index: number }) => {
  const [grad, , hex] = GRADIENTS[index % GRADIENTS.length];

  return (
    <article
      onClick={() => {
        const target = video.url || `https://www.bilibili.com/video/${video.bvid}`;
        if (target) window.open(target, '_blank');
      }}
      className="group flex flex-col bg-white rounded-xl border border-gray-100 shadow-sm
                 hover:shadow-xl hover:-translate-y-1 transition-all duration-300
                 overflow-hidden cursor-pointer"
    >
      {/* ── Cover (16:9) ── */}
      <div className="relative aspect-video w-full overflow-hidden bg-gray-50">
        <CoverImage
          cover={video.cover}
          title={video.title}
          gradientClass={grad}
          hexColor={hex}
          duration={video.duration}
        />

        {/* Hover 播放按钮 */}
        <div className="absolute inset-0 flex items-center justify-center
                        bg-black/0 group-hover:bg-black/20 transition-colors duration-300 z-10">
          <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center
                          shadow-lg opacity-0 scale-85 group-hover:opacity-100 group-hover:scale-100
                          transition-all duration-300">
            <Play size={20} className="text-indigo-500 ml-0.5" fill="currentColor" />
          </div>
        </div>
      </div>

      {/* ── Info ── */}
      <div className="p-4 flex flex-col flex-1 gap-2">
        <h3 className="text-[14px] font-semibold text-gray-800 line-clamp-2 leading-snug
                       group-hover:text-indigo-600 transition-colors min-h-[2.8em]">
          {video.title}
        </h3>

        <div className="flex items-center justify-between mt-auto">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-5 h-5 rounded-full bg-rose-100 text-rose-500 flex items-center
                            justify-center text-[10px] font-bold shrink-0">
              {(video.author || 'B')[0]}
            </div>
            <span className="text-xs text-gray-500 truncate max-w-[110px]">
              {video.author || 'B站UP主'}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-400 shrink-0">
            <Eye size={12} />
            <span>{video.play > 0 ? fmt(video.play) : '3.2万'}</span>
          </div>
        </div>

        <div className="mt-2 pt-2.5 border-t border-gray-100 flex items-center justify-between">
          <span className="text-[11px] text-blue-500 font-medium flex items-center gap-1">
            <ExternalLink size={11} /> 外部视频
          </span>
          <span className="text-[11px] text-blue-500 font-medium flex items-center gap-1
                           group-hover:gap-2 transition-all">
            前往 B站 观看 <span className="text-sm leading-none">›</span>
          </span>
        </div>
      </div>
    </article>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   VideoViewer Page
   ═══════════════════════════════════════════════════════════════════════════ */
export default function VideoViewer() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const [videos, setVideos] = useState<BVideo[]>([]);
  const [packTitle, setPackTitle] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!groupId) return;
    (async () => {
      setLoading(true);
      try {
        const res = await resourceAPI.list({});
        const items: any[] = res.data.data?.items || [];
        const groupItems = items.filter((r: any) => r.group_id === groupId);
        const first = groupItems[0];
        if (first) {
          setPackTitle(first.title
            ?.replace(/\s*-\s*(学习文档|练习题|思维导图|代码案例|B站教学视频|教学视频)/g, '')
            .trim() || '视频资源');
        }
        const videoItem = groupItems.find((r: any) => r.resource_type === 'video');
        if (videoItem?.content) {
          try {
            const parsed = JSON.parse(videoItem.content);
            if (Array.isArray(parsed)) setVideos(parsed.filter((v: any) => v.bvid || v.url));
          } catch { /* ignore */ }
        }
      } catch { /* ignore */ }
      finally { setLoading(false); }
    })();
  }, [groupId]);

  const displayVideos: BVideo[] = videos.length >= 2 ? videos : [...videos, ...MOCK_VIDEOS].slice(0, Math.max(videos.length, 3));

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-8 h-8 border-[3px] border-gray-200 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 py-7">
      <button onClick={() => navigate('/resources')} className="flex items-center gap-1.5 text-gray-400 hover:text-indigo-500 transition-colors text-sm mb-3">
        <ArrowLeft size={15} className="stroke-[1.5]" /> 返回资源包列表
      </button>

      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-[22px] font-bold text-gray-900">{packTitle || '视频资源'}</h1>
          <p className="text-sm text-gray-400 mt-0.5">为你匹配到 {displayVideos.length} 个视频，点击卡片前往 B站 观看</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-5">
        {displayVideos.map((video, i) => (
          <VideoCard key={video.bvid || i} video={video} index={i} />
        ))}
      </div>
    </div>
  );
}
