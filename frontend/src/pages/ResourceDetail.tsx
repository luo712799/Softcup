import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { message } from 'antd';
import { ArrowLeft, FileText, HelpCircle, Network, Code2, Video, Clock, Copy, Check, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { resourceAPI } from '../services/resources';
import QuizPlayer from '../components/QuizPlayer';
import MindMapViewer from '../components/MindMapViewer';

/* ── Category definitions ── */
const CATEGORIES = [
  { key: 'doc',     Icon: FileText,   label: '学习文档', color: '#6c5ce7', bg: 'rgba(108,92,231,0.06)' },
  { key: 'mindmap', Icon: Network,    label: '思维导图', color: '#7c3aed', bg: 'rgba(124,58,237,0.06)' },
  { key: 'quiz',    Icon: HelpCircle, label: '练习题',   color: '#ea580c', bg: 'rgba(234,88,12,0.06)' },
  { key: 'code',    Icon: Code2,      label: '代码案例', color: '#0891b2', bg: 'rgba(8,145,178,0.06)' },
  { key: 'video',   Icon: Video,      label: '教学视频', color: '#dc2626', bg: 'rgba(220,38,38,0.06)' },
];
const TYPE_ORDER = CATEGORIES.map(c => c.key);

function readingTime(text: string): string {
  const chars = text.replace(/[#*\n\r\s`\[\]()>_-]/g, '').length;
  const mins = Math.ceil(chars / 400);
  return mins < 1 ? '不到 1 分钟' : `约 ${mins} 分钟`;
}

export default function ResourceDetail() {
  const { id, groupId } = useParams<{ id?: string; groupId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const packFromState = (location.state as any)?.pack || (groupId ? { group_id: groupId } : null);

  const [packTitle, setPackTitle] = useState('');
  const [siblings, setSiblings] = useState<any[]>([]);
  const [activeType, setActiveType] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAllVideos, setShowAllVideos] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [copied, setCopied] = useState(false);

  // Scroll progress
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const pct = h.scrollHeight <= h.clientHeight ? 0 : Math.round((h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100);
      setScrollPct(pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (packFromState?.resources?.length) {
      const sorted = TYPE_ORDER.map(t => packFromState.resources.find((r: any) => r.resource_type === t)).filter(Boolean);
      setSiblings(sorted);
      setPackTitle(packFromState.title || sorted[0]?.title || '资源包');
      setActiveType(sorted[0]?.resource_type || null);
      setLoading(false);
      return;
    }
    const gid = packFromState?.group_id || groupId;
    if (gid) { loadByGroup(gid); return; }
    if (id) loadResource(Number(id));
  }, [id, groupId]);

  const loadByGroup = async (gid: string) => {
    setLoading(true);
    try {
      const listRes = await resourceAPI.list({});
      const items = listRes.data.data?.items || [];
      const groupItems = items.filter((r: any) => r.group_id === gid);
      const seen = new Set<string>(); const unique: any[] = [];
      for (const t of TYPE_ORDER) {
        const m = groupItems.find((r: any) => r.resource_type === t && !seen.has(t));
        if (m) { seen.add(t); unique.push(m); }
      }
      setSiblings(unique);
      setActiveType(unique[0]?.resource_type || null);
      setPackTitle((groupItems[0]?.title || '资源包').replace(/\s*-\s*(学习文档|练习题|思维导图|代码案例|B站教学视频)/g, '').trim());
    } catch { message.error('加载失败'); navigate(-1); }
    finally { setLoading(false); }
  };

  const loadResource = async (resourceId: number) => {
    setLoading(true);
    try {
      const res = await resourceAPI.getById(resourceId);
      const main = res.data.data;
      setPackTitle(main.title || '资源包');
      setActiveType(main.resource_type);
      if (main.group_id) {
        const listRes = await resourceAPI.list({});
        const items = listRes.data.data?.items || [];
        const groupItems = items.filter((r: any) => r.group_id === main.group_id);
        const seen = new Set<string>(); const unique: any[] = [];
        for (const t of TYPE_ORDER) {
          const m = groupItems.find((r: any) => r.resource_type === t && !seen.has(t));
          if (m) { seen.add(t); unique.push(m); }
        }
        setSiblings(unique);
      } else { setSiblings([main]); }
    } catch { message.error('加载失败'); navigate(-1); }
    finally { setLoading(false); }
  };

  const activeResource = siblings.find((r: any) => r.resource_type === activeType);
  const currentCat = CATEGORIES.find(c => c.key === activeType);
  const availableTypes = siblings.map((r: any) => r.resource_type);
  const estimatedTime = activeResource?.content ? readingTime(activeResource.content) : '';

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
      <div style={{ width: 28, height: 28, border: '2px solid #6c5ce7', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    </div>
  );

  return (
    <>
      {/* ── Reading progress bar ── */}
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 3, zIndex: 1000, background: '#f0edf6' }}>
        <div style={{ height: '100%', width: `${scrollPct}%`, background: 'linear-gradient(90deg,#6c5ce7,#a78bfa)', transition: 'width 0.2s' }} />
      </div>

      <div style={{ minHeight: '100vh', background: '#faf9f6' }}>
        <div style={{ width: '100%', padding: '28px 36px 60px' }}>
          {/* ── Back ── */}
          <button onClick={() => navigate(-1)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 20, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 13, color: '#787490', marginBottom: 28, transition: 'all 0.2s' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#6c5ce7'; e.currentTarget.style.background = 'rgba(108,92,231,0.06)'; e.currentTarget.style.transform = 'translateX(-2px)'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#787490'; e.currentTarget.style.background = 'transparent'; e.currentTarget.style.transform = ''; }}>
            <ArrowLeft size={15} />返回
          </button>

          {/* ── Header ── */}
          <div style={{ marginBottom: 32 }}>
            {currentCat && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: currentCat.color, background: currentCat.bg, padding: '4px 12px', borderRadius: 20 }}>
                  <currentCat.Icon size={14} />{currentCat.label}
                </span>
                {estimatedTime && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#a09db8' }}>
                    <Clock size={12} />{estimatedTime}
                  </span>
                )}
              </div>
            )}
            <h1 style={{ fontSize: 26, fontWeight: 700, color: '#1a1726', lineHeight: 1.3, margin: 0, letterSpacing: '-0.01em' }}>{packTitle}</h1>
          </div>

          {/* ── Layout: left nav + content ── */}
          <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start' }}>
            {/* ── Left: Type nav ── */}
            {availableTypes.length > 1 && (
              <nav style={{ flexShrink: 0, width: 160, position: 'sticky', top: 80 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {CATEGORIES.filter(c => availableTypes.includes(c.key)).map(cat => {
                    const isActive = activeType === cat.key;
                    const I = cat.Icon;
                    return (
                      <button key={cat.key} onClick={() => { setActiveType(cat.key); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                          padding: '10px 14px', borderRadius: 10, border: 'none',
                          cursor: 'pointer', fontSize: 13, fontWeight: isActive ? 600 : 400,
                          color: isActive ? cat.color : '#787490',
                          background: isActive ? cat.bg : 'transparent',
                          borderLeft: isActive ? `3px solid ${cat.color}` : '3px solid transparent',
                          transition: 'all 0.2s',
                          textAlign: 'left',
                        }}
                        onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = 'rgba(0,0,0,0.02)'; e.currentTarget.style.color = '#4a4458'; }}}
                        onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#787490'; }}}>
                        <I size={16} />{cat.label}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}

            {/* ── Right: Content ── */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {activeType && activeResource && (
                <div style={{ animation: 'fadeIn 0.35s ease' }}>
                  {activeType === 'quiz' ? (
                    <div style={{ background: '#fff', borderRadius: 20, padding: 32, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                      <QuizPlayer content={activeResource.content || '[]'} resourceId={activeResource.id} onScoreSaved={(c: number, t: number) => message.success(`答题完成！${c}/${t}`)} />
                    </div>
                  ) : activeType === 'mindmap' ? (
                    <MindMapViewer content={activeResource.content || ''} />
                  ) : activeType === 'video' ? (
                    <div>
                      {(() => {
                        const raw = ((): any[] => { try { const v = JSON.parse(activeResource.content || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } })();
                        const display = showAllVideos ? raw : raw.slice(0, 10);
                        return (
                          <>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
                              {display.map((v: any, i: number) => (
                                <div key={i} onClick={() => { if (v.url) window.open(v.url, '_blank'); }}
                                  style={{ background: '#fff', borderRadius: 12, border: '1px solid rgba(0,0,0,0.04)', overflow: 'hidden', cursor: 'pointer', transition: 'all 0.25s', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}
                                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.06)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.03)'; }}>
                                  <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', background: v.cover ? `url(${v.cover}) center/cover` : 'linear-gradient(135deg, #fb7299, #ff85a2, #fcb0c0, #eef2ff)', overflow: 'hidden' }}>
                                    {v.cover && (
                                      <img src={v.cover} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        onError={e => { (e.target as HTMLElement).style.display = 'none'; }} />
                                    )}
                                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.08)', transition: 'background 0.2s' }}>
                                      <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                                        <div style={{ width: 0, height: 0, borderTop: '6px solid transparent', borderLeft: '10px solid #6c5ce7', borderBottom: '6px solid transparent', marginLeft: 2 }} />
                                      </div>
                                    </div>
                                  </div>
                                  <div style={{ padding: '12px 14px' }}>
                                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1726', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 6 }}>{v.title}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                      <span style={{ fontSize: 11, color: '#787490' }}>{v.author || 'Bilibili'}{v.play > 0 ? ` · ${v.play?.toLocaleString()} 播放` : ''}</span>
                                      <span style={{ fontSize: 10, color: v.source === 'xunfei' ? '#1890ff' : '#a09db8', background: v.source === 'xunfei' ? '#e6f7ff' : '#f5f4f1', padding: '2px 7px', borderRadius: 8 }}>{v.source === 'xunfei' ? '讯飞人才呀' : 'bilibili'}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            {raw.length > 10 && (
                              <button onClick={() => setShowAllVideos(!showAllVideos)}
                                style={{ width: '100%', marginTop: 16, padding: '12px 0', borderRadius: 12, border: '1px dashed #e0dce8', background: 'transparent', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#787490', transition: 'all 0.2s' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(108,92,231,0.04)'; e.currentTarget.style.color = '#6c5ce7'; e.currentTarget.style.borderColor = '#6c5ce7'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#787490'; e.currentTarget.style.borderColor = '#e0dce8'; }}>
                                {showAllVideos ? '收起' : `显示全部 · 共 ${raw.length} 个视频`}
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    /* ── Document / Code view ── */
                    <div className="reader-content" style={{ background: '#fff', borderRadius: 20, padding: '40px 44px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', width: '100%' }}>
                      {/* Toolbar */}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid #f0edf6' }}>
                        {(activeType === 'doc' || activeType === 'code' || activeType === 'quiz') && (
                          <>
                            <a href={`/api/resources/${id}/download?format=md`} download
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 8, border: '1px solid #e0dce8', background: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: '#787490', textDecoration: 'none', transition: 'all 0.2s' }}
                              onMouseEnter={e => { e.currentTarget.style.borderColor = '#6c5ce7'; e.currentTarget.style.color = '#6c5ce7'; }}
                              onMouseLeave={e => { e.currentTarget.style.borderColor = '#e0dce8'; e.currentTarget.style.color = '#787490'; }}>
                              <Download size={13} />Markdown
                            </a>
                            <a href={`/api/resources/${id}/download?format=docx`} download
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 8, border: '1px solid #e0dce8', background: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: '#787490', textDecoration: 'none', transition: 'all 0.2s' }}
                              onMouseEnter={e => { e.currentTarget.style.borderColor = '#6c5ce7'; e.currentTarget.style.color = '#6c5ce7'; }}
                              onMouseLeave={e => { e.currentTarget.style.borderColor = '#e0dce8'; e.currentTarget.style.color = '#787490'; }}>
                              <FileText size={13} />Word
                            </a>
                          </>
                        )}
                        {activeType === 'code' && (
                          <button onClick={() => { navigator.clipboard.writeText(activeResource.content || ''); setCopied(true); message.success('已复制到剪贴板'); setTimeout(() => setCopied(false), 2000); }}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 8, border: '1px solid #e0dce8', background: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: '#787490', transition: 'all 0.2s' }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = '#6c5ce7'; e.currentTarget.style.color = '#6c5ce7'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = '#e0dce8'; e.currentTarget.style.color = '#787490'; }}>
                            {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? '已复制' : '复制代码'}
                          </button>
                        )}
                      </div>
                      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                        {activeResource.content || '*暂无内容*'}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              )}
              {!activeType && siblings.length > 0 && (
                <div style={{ textAlign: 'center', padding: 60, color: '#a09db8', background: '#fff', borderRadius: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                  <FileText size={36} style={{ marginBottom: 12, opacity: 0.4 }} />
                  <p style={{ fontSize: 14 }}>👈 从左侧选择资源类型开始阅读</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </>
  );
}
