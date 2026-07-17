import { useEffect, useState, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { message, Dropdown } from 'antd';
import {
  Search, Sparkles, BookOpen, Zap, Target, Book, FileText,
  HelpCircle, Network, Code2, Video, FolderOpen, Clock, ChevronDown, ChevronUp,
  Download, MoreHorizontal, Trash2, RefreshCw,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { resourceAPI } from '../services/resources';
import QuizPlayer from '../components/QuizPlayer';
import MindMapViewer from '../components/MindMapViewer';
import ShapeGrid from '../components/ShapeGrid';

const ALL_TYPES = ['doc', 'quiz', 'mindmap', 'code', 'video'];
const TYPE_SQ: Record<string, { short: string; bg: string; fg: string }> = {
  doc: { short: '文', bg: '#eef2ff', fg: '#4f46e5' },
  quiz: { short: '题', bg: '#fff7ed', fg: '#ea580c' },
  mindmap: { short: '图', bg: '#f5f3ff', fg: '#7c3aed' },
  code: { short: '码', bg: '#f3f4f6', fg: '#374151' },
  video: { short: '视', bg: '#fef2f2', fg: '#dc2626' },
};
const TYPE_PILL: Record<string, { icon: any; label: string; bg: string; fg: string }> = {
  doc:     { icon: FileText,   label: '学习文档', bg: '#eef2ff', fg: '#4f46e5' },
  quiz:    { icon: HelpCircle, label: '练习题',   bg: '#fff7ed', fg: '#ea580c' },
  mindmap: { icon: Network,    label: '思维导图', bg: '#f5f3ff', fg: '#7c3aed' },
  code:    { icon: Code2,      label: '代码案例', bg: '#f3f4f6', fg: '#374151' },
  video:   { icon: Video,      label: '教学视频', bg: '#fef2f2', fg: '#dc2626' },
};
const MODE_ICONS: Record<string, any> = { zap: Zap, target: Target, book: Book };

function PackCard({ pack, expanded, onToggle, onDelete, onRegenerate, selectMode, checked }: { pack: any; expanded: boolean; onToggle: () => void; onDelete: () => void; onRegenerate: () => void; selectMode?: boolean; checked?: boolean }) {
  const navigate = useNavigate();
  const types = pack.types || [];
  const pct = Math.round((types.length / 5) * 100);

  const moreItems = {
    items: [
      { key: 'regenerate', icon: <RefreshCw size={13} />, label: '重新生成', onClick: onRegenerate },
      { key: 'delete', icon: <Trash2 size={13} />, label: '删除', danger: true, onClick: onDelete },
    ],
  };

  return (
    <div style={{ background: '#fff', borderRadius: 16, border: expanded ? '1px solid #c7d2fe' : '1px solid #f3f4f6', boxShadow: expanded ? '0 6px 24px rgba(99,102,241,0.1)' : '0 1px 2px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', transition: 'all 0.25s cubic-bezier(0.4,0,0.2,1)' }}
      onMouseEnter={e => { if (!expanded) { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.06)'; }}}
      onMouseLeave={e => { if (!expanded) { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.03)'; }}}>

      {/* Top section */}
      <div onClick={onToggle} style={{ padding: '20px 20px 14px', cursor: 'pointer', position: 'relative' }}>
        {/* Right-side action icons */}
        <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 2 }}>
          <div style={{ display: 'flex', gap: 2, opacity: 0, transition: 'opacity 0.15s' }} className="card-actions">
            <Dropdown menu={moreItems} trigger={['click']}>
              <button onClick={e => e.stopPropagation()} style={{ width: 26, height: 26, borderRadius: 6, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}
                onMouseEnter={e2 => { (e2.currentTarget as HTMLElement).style.background = '#f3f4f6'; }}
                onMouseLeave={e2 => { (e2.currentTarget as HTMLElement).style.background = '#fff'; }}>
                <MoreHorizontal size={13} color="#9ca3af" />
              </button>
            </Dropdown>
          </div>
          <button onClick={e => { e.stopPropagation(); if (window.confirm('确定删除此资源包？')) onDelete(); }}
            title="删除" style={{ width: 26, height: 26, borderRadius: 6, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s', opacity: 0.5 }}
            onMouseEnter={e2 => { (e2.currentTarget as HTMLElement).style.background = '#fef2f2'; (e2.currentTarget as HTMLElement).style.borderColor = '#fecaca'; (e2.currentTarget as HTMLElement).style.opacity = '1'; }}
            onMouseLeave={e2 => { (e2.currentTarget as HTMLElement).style.background = '#fff'; (e2.currentTarget as HTMLElement).style.borderColor = '#e5e7eb'; (e2.currentTarget as HTMLElement).style.opacity = '0.5'; }}>
            <Trash2 size={13} color="#9ca3af" />
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 2, paddingRight: 30 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: selectMode ? 8 : 0, flex: 1, minWidth: 0 }}>
            {selectMode && (
              <input type="checkbox" checked={checked} onChange={onToggle}
                style={{ width: 16, height: 16, marginTop: 2, accentColor: '#dc2626', cursor: 'pointer', flexShrink: 0 }} />
            )}
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#1f2937', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>{pack.title}</h3>
          </div>
          <span style={{ fontSize: 9, color: '#059669', background: '#ecfdf5', padding: '1px 7px', borderRadius: 20, border: '1px solid #a7f3d0', whiteSpace: 'nowrap', flexShrink: 0, marginLeft: 4 }}>自主生成</span>
        </div>
        <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 4 }}>
          <Clock size={10} />{new Date(pack.date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}
        </div>
        {/* 标题 → 日期 → 进度条(full-width) → 图标 垂直流 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <div style={{ flex: 1, height: 6, background: '#e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: '#6366f1', borderRadius: 10, transition: 'width 0.5s' }} />
          </div>
          <span style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'monospace' }}>{types.length}/5</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {ALL_TYPES.map(k => { if (!types.includes(k)) return null; const m = TYPE_SQ[k]; const isVideo = k === 'video';
            const style: any = { width: 32, height: 32, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, background: m.bg, color: m.fg };
            if (isVideo && pack.group_id) {
              style.cursor = 'pointer';
              style.transition = 'all 0.15s';
              style.textDecoration = 'none';
              return (
                <span key={k} style={style}
                  onClick={(e: any) => { e.stopPropagation(); navigate(`/app/resources/video/${pack.group_id}`); }}
                  onMouseEnter={(e: any) => { e.currentTarget.style.transform = 'scale(1.12)'; e.currentTarget.style.boxShadow = `0 2px 8px ${m.fg}40`; }}
                  onMouseLeave={(e: any) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
                  title="查看B站视频"
                >{m.short}</span>
              );
            }
            return <span key={k} style={style}>{m.short}</span>;
          })}
        </div>
        {/* Chevron */}
        <div style={{ position: 'absolute', bottom: 10, right: 16 }}>
          {expanded ? <ChevronUp size={14} color="#9ca3af" /> : <ChevronDown size={14} color="#d1d5db" />}
        </div>
      </div>

      {/* Expand */}
      {expanded && (
        <div style={{ padding: '0 20px 16px', borderTop: '1px solid #f0edf8', animation: 'fadeIn 0.2s ease' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 14 }}>
            {ALL_TYPES.map(k => {
              const p = TYPE_PILL[k]; if (!types.includes(k)) return null;
              const I = p.icon; const resItem = pack.resources?.find((r: any) => r.resource_type === k);
              const resId = resItem?.id;
              return (
                <div key={k} onClick={() => {
                  if (k === 'video' && pack.group_id) {
                    navigate(`/app/resources/video/${pack.group_id}`);
                  } else if (resId) {
                    navigate(`/app/resources/${resId}`);
                  }
                }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 14px', borderRadius: 10, border: '1px solid transparent',
                    cursor: 'pointer', background: '#fff', transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = p.bg; e.currentTarget.style.borderColor = p.fg; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = 'transparent'; }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <I size={18} color={p.fg} />
                    <span style={{ fontSize: 13, fontWeight: 500, color: '#6b7280' }}>{p.label}</span>
                  </div>
                  <span style={{ fontSize: 11, color: '#d1d5db', display: 'flex', alignItems: 'center', gap: 2 }}>
                    打开 <span style={{ fontSize: 14, lineHeight: 1 }}>›</span>
                  </span>
                </div>
              );
            })}
            <button onClick={(e) => { e.stopPropagation(); onToggle(); }}
              style={{ fontSize: 11, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'right', paddingTop: 6 }}>
              <ChevronUp size={12} style={{ verticalAlign: 'middle', marginRight: 2 }} />收起
            </button>
          </div>
        </div>
      )}
      <style>{`.card-actions { opacity: 0; } .card-actions:hover { opacity: 1; }`}</style>
    </div>
  );
}

export default function Resources() {
  const [packs, setPacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [genPrompt, setGenPrompt] = useState('');
  const [step, setStep] = useState<'idle'|'planning'|'selecting'|'generating'|'done'>('idle');
  const [modes, setModes] = useState<any[]>([]);
  const [subject, setSubject] = useState('');
  const [genPct, setGenPct] = useState(0); const [genMsg, setGenMsg] = useState(''); const [genAgent, setGenAgent] = useState('');
  const [skeletonPack, setSkeletonPack] = useState<any>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reminder, setReminder] = useState<any>(null);
  const [showReminder, setShowReminder] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [hasKeywords, setHasKeywords] = useState(false);
  const [keywords, setKeywords] = useState<{name:string,description:string}[]>([]);
  const [keywordMsg, setKeywordMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [weeklyDays, setWeeklyDays] = useState<{date:string;label:string;isCheckedIn:boolean;isToday:boolean}[]>([]);
  const [monthTotal, setMonthTotal] = useState(0);

  const fetchCheckin = async () => {
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/checkin/weekly', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      if (d.code === 200) {
        setWeeklyDays(d.data.days || []);
        setMonthTotal(d.data.month_total || 0);
      }
    } catch { /* ignore */ }
  };
  const doCheckin = () => {
    const token = localStorage.getItem('token');
    if (token) fetch('/api/checkin/today', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  };

  useEffect(() => { loadPacks(); checkReminder(); loadProfile(); loadKeywords(); fetchCheckin(); doCheckin(); }, []);

  const loadKeywords = async () => {
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/resources/tutoring_keywords', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      if (d.code === 200 && d.data?.has_history) {
        setHasKeywords(true);
        setKeywords(d.data.keywords || []);
        setKeywordMsg(d.data.message || '');
      }
    } catch { /* ignore */ }
  };

  const checkReminder = async () => {
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/resources/check_reminder', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      if (d.code === 200 && d.data?.show_reminder) {
        setReminder(d.data);
        setTimeout(() => setShowReminder(true), 800);
      }
    } catch { /* ignore */ }
  };

  const loadProfile = async () => {
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      if (d.code === 200 && d.data) setProfile(d.data);
    } catch { /* ignore */ }
  };

  const loadRecs = async () => {
    try {
      const token = localStorage.getItem('token');
      const r = await fetch('/api/resources/recommendations', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      if (d.code === 200) setRecs(d.data.recommendations || []);
    } catch { /* ignore */ }
  };

  const loadPacks = async () => {
    setLoading(true);
    try {
      const res = await resourceAPI.list({ page_size: 200 }); const items = res.data.data?.items || [];
      const gm: Record<string, any> = {};
      for (const item of items) {
        const gid = item.group_id || `orphan_${item.id}`;
        if (!gm[gid]) gm[gid] = { group_id: gid, title: (item.title||'').replace(/\s*-\s*(学习文档|练习题|思维导图|代码案例|B站教学视频)/g,'').trim(), date: item.created_at, types: [], resources: [] };
        gm[gid].resources.push(item);
        if (item.resource_type && !gm[gid].types.includes(item.resource_type)) gm[gid].types.push(item.resource_type);
      }
      setPacks(Object.values(gm).sort((a:any,b:any)=>new Date(b.date).getTime()-new Date(a.date).getTime()));
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  const handlePlan = async () => { const t=(genPrompt||'').trim();if(t.length<2)return;setStep('planning');try{const r=await resourceAPI.plan(t);const d=await r.json();if(d.code===200&&d.data){setSubject(d.data.subject);setModes(d.data.modes||[]);setStep('selecting')}else{message.error('解析失败');setStep('idle')}}catch{message.error('网络错误');setStep('idle')}};
  const handleGenerate = async (modeId:string) => {
    const mode=modes.find(m=>m.id===modeId);if(!mode)return;
    setStep('generating');setGenPct(0);setGenMsg('启动Agent');setGenAgent('Orchestrator');setSkeletonPack(null);
    const timeout=setTimeout(()=>{setStep('idle');message.error('生成超时');},90000);
    try{
      const r=await resourceAPI.generateByPlan(subject,mode.types);
      if(!r.ok){clearTimeout(timeout);message.error('生成失败');setStep('idle');return}
      const reader=r.body?.getReader();if(!reader){clearTimeout(timeout);setStep('idle');return}
      const dec=new TextDecoder();let buf='';const total=mode.types.length+1;let dc=0;
      const partial:any={title:subject,date:new Date().toISOString(),types:[],doc:false,quiz:false,mindmap:false,code:false,video:false,resources:[]};
      while(true){
        const{value,done}=await reader.read();if(done)break;
        buf+=dec.decode(value,{stream:true});const ls=buf.split('\n');buf=ls.pop()||'';
        for(const l of ls){
          if(!l.startsWith('data: '))continue;
          try{const ev=JSON.parse(l.slice(6));
            if(ev.type==='progress'){dc++;
              // 优先使用后端推送的 pct，否则按事件计数估算
              const pct = (ev.pct !== undefined) ? ev.pct : Math.round((dc/total)*100);
              // flushSync 强制 React 立即渲染，杜绝批处理合并
              flushSync(() => {
                setGenPct(pct);
                setGenMsg(ev.message||'');
                setGenAgent(ev.agent||'');
              });
              if(ev.step&&ev.step.startsWith('done_')){const rt=ev.step.replace('done_','');if(rt&&ALL_TYPES.includes(rt)){partial[rt]=true;partial.types=[...new Set([...partial.types,rt])];
                flushSync(() => setSkeletonPack({...partial}));
              }}
            }else if(ev.type==='warning'){
              message.warning(ev.message||ev.agent+' 生成失败');
            }else if(ev.type==='result'){
              clearTimeout(timeout);setStep('done');setSkeletonPack(null);await loadPacks();return;
            }else if(ev.type==='error'){clearTimeout(timeout);message.error(ev.message);setStep('idle');return;}
          }catch{}
        }
      }
    }catch{clearTimeout(timeout);message.error('网络错误');setStep('idle');}
  };

  return (
    <div style={{ width: '100%', padding: '24px 28px', display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <ShapeGrid direction="diagonal" speed={0.3} squareSize={44} borderColor="rgba(108,92,231,0.07)" hoverFillColor="rgba(108,92,231,0.06)" shape="square" hoverTrailAmount={0} />
      </div>
      <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}><div style={{ width: 32, height: 32, borderRadius: 10, background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><BookOpen size={18} color="#4f46e5" /></div>学习资源</h1>
        <p style={{ fontSize: 13, color: '#6b7280', margin: '4px 0 0 40px' }}>{packs.length} 个资源包</p>
      </div>
      {/* ── Enhanced Search Bar ── */}
      <div style={{ marginBottom: 28, background: '#fff', borderRadius: 18, border: '1px solid rgba(229,231,235,0.8)', boxShadow: '0 4px 16px rgba(0,0,0,0.05)', padding: '10px 10px 10px 22px', display: 'flex', alignItems: 'center', gap: 12, transition: 'all 0.2s' }}
        onFocus={() => {} /* focus handled via CSS focus-within equivalent via JS below */}>
        <Search size={19} color="#9ca3af" style={{ flexShrink: 0 }} />
        <input ref={inputRef} value={genPrompt||''} onChange={e=>setGenPrompt(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')handlePlan()}} placeholder="输入想攻克的学习难题..." disabled={step==='generating'}
          style={{ flex: 1, border: 'none', outline: 'none', fontSize: 15, color: '#1f2937', background: 'transparent', padding: '7px 0' }} />
        <button onClick={handlePlan} disabled={(genPrompt||'').trim().length<2||step==='generating'}
          style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '11px 24px', borderRadius: 14, border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#fff', background: (genPrompt||'').trim().length>=2?'#4f46e5':'#d1d5db', boxShadow: (genPrompt||'').trim().length>=2?'0 2px 8px rgba(79,70,229,0.3)':'none', transition: 'all 0.2s' }}>
          <Sparkles size={16} />生成资源包</button>
      </div>
      {step==='planning'&&<div style={{padding:16,background:'#eef2ff',borderRadius:10,textAlign:'center',marginBottom:20,fontSize:13,color:'#4f46e5',fontWeight:500}}><div style={{width:18,height:18,border:'2px solid #4f46e5',borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite',margin:'0 auto 8px'}} />正在分析你的需求...</div>}
      {step==='selecting'&&(<div style={{marginBottom:24}}><p style={{fontSize:14,fontWeight:600,color:'#374151',marginBottom:10}}>选择「{subject}」的学习模式</p><div style={{display:'flex',gap:12,flexWrap:'wrap'}}>{modes.map(mode=>{const I=MODE_ICONS[mode.icon]||Book;return(<button key={mode.id} onClick={()=>handleGenerate(mode.id)} style={{flex:'1 1 180px',maxWidth:260,padding:'18px 16px',borderRadius:14,border:'1px solid #e5e7eb',background:'#fff',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'flex-start',gap:8,textAlign:'left',transition:'all 0.2s'}} onMouseEnter={e=>{e.currentTarget.style.borderColor='#c7d2fe';e.currentTarget.style.transform='translateY(-2px)'}} onMouseLeave={e=>{e.currentTarget.style.borderColor='#e5e7eb';e.currentTarget.style.transform=''}}><div style={{width:36,height:36,borderRadius:10,background:'#eef2ff',display:'flex',alignItems:'center',justifyContent:'center'}}><I size={18} color="#4f46e5" /></div><div><div style={{fontSize:14,fontWeight:700,color:'#111827'}}>{mode.label}</div><div style={{fontSize:11,color:'#9ca3af',marginTop:2}}>{mode.desc}</div></div></button>)})}</div><button onClick={()=>setStep('idle')} style={{marginTop:10,fontSize:12,color:'#9ca3af',background:'none',border:'none',cursor:'pointer'}}>取消</button></div>)}
      {step==='generating'&&(<div style={{marginBottom:24,padding:14,background:'#fff',borderRadius:10,boxShadow:'0 1px 3px rgba(0,0,0,0.04)'}}><div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}><span style={{fontSize:12,color:'#6b7280'}}>{genMsg} <span style={{color:'#4f46e5',fontWeight:500}}>{genAgent}</span></span><span style={{fontSize:11,color:'#9ca3af'}}>{genPct}%</span></div><div style={{width:'100%',height:4,background:'#e5e7eb',borderRadius:10,overflow:'hidden'}}><div style={{height:'100%',width:`${genPct}%`,background:'#6366f1',borderRadius:10,transition:'width 0.5s'}} /></div></div>)}
      {/* Skeleton card — progressive build (only when generating, not done) */}
      {step==='generating'&&step!=='done'&&skeletonPack&&skeletonPack.title&&(
        <div style={{marginBottom:20}}>
          <p style={{fontSize:12,color:'#9ca3af',marginBottom:8}}>正在生成中...</p>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))',gap:16}}>
            <div style={{background:'#fff',borderRadius:14,border:'1px solid #e5e7eb',padding:20,opacity:0.5,animation:'pulse 2s ease-in-out infinite',transition:'opacity 0.5s'}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:2}}><h3 style={{fontSize:15,fontWeight:700,color:'#1f2937'}}>{skeletonPack.title}</h3><span style={{fontSize:9,color:'#4f46e5',background:'#eef2ff',padding:'1px 7px',borderRadius:20}}>生成中</span></div>
              <div style={{fontSize:11,color:'#9ca3af',marginBottom:10}}><Clock size={10}/> 正在生成...</div>
              <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:12}}>{ALL_TYPES.map(k=>{if(!skeletonPack[k])return null;const m=TYPE_SQ[k];return<span key={k} style={{width:32,height:32,borderRadius:7,display:'flex',alignItems:'center',justifyContent:'center',fontSize:13,fontWeight:700,background:m.bg,color:m.fg,opacity:skeletonPack[k]?1:0.3}}>{m.short}</span>})}</div>
              <div style={{display:'flex',alignItems:'center',gap:8}}><div style={{flex:1,height:6,background:'#e5e7eb',borderRadius:10,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.round((skeletonPack.types.length/5)*100)}%`,background:'#6366f1',borderRadius:10,transition:'width 0.5s'}}/></div><span style={{fontSize:10,color:'#9ca3af',fontFamily:'monospace'}}>{skeletonPack.types.length}/5</span></div>
            </div>
          </div>
        </div>
      )}
      {step==='done'&&<p style={{fontSize:13,color:'#059669',marginBottom:16}}>生成完毕</p>}

      {/* ── Profile Brief ── */}
      {profile&&(
        <div style={{width:'100%',marginBottom:20,padding:'10px 18px',background:'rgba(238,242,255,0.4)',borderRadius:14,border:'1px solid rgba(199,210,254,0.3)',display:'flex',alignItems:'center',gap:10,fontSize:12,color:'#6b7280'}}>
          <span style={{fontSize:16}}>🔍</span>
          <span>根据画像分析，你的学习节奏为 <span style={{color:'#4f46e5',fontWeight:600}}>{profile.learning_pace||'适中'}</span>，建议根据薄弱环节生成针对性练习资源。</span>
        </div>
      )}

      {/* ── Tutoring Keyword Card ── */}
      {hasKeywords && keywords.length > 0 && (
        <div style={{ marginBottom: 22, padding: 18, background: 'linear-gradient(135deg, rgba(238,242,255,0.7), rgba(245,243,255,0.7))', borderRadius: 16, border: '1px solid rgba(199,210,254,0.5)', animation: 'fadeIn 0.3s ease' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 13, color: '#4f46e5', fontWeight: 500 }}>
            <Sparkles size={15} />{keywordMsg || '系统根据您最近的辅导提问，提取了以下学习方向：'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {keywords.map((item, i) => (
              <div key={i} onClick={() => { setGenPrompt(item.name); inputRef.current?.focus(); }}
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '14px 16px', background: 'rgba(255,255,255,0.9)', borderRadius: 12, border: '1px solid rgba(199,210,254,0.4)', cursor: 'pointer', transition: 'all 0.2s', height: '100%' }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(99,102,241,0.1)'; e.currentTarget.style.borderColor = '#a5b4fc'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; e.currentTarget.style.borderColor = 'rgba(199,210,254,0.4)'; }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#1f2937' }}>{item.name}</span>
                  <span style={{ fontSize: 10, color: '#a5b4fc', display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>填入 <span style={{ fontSize: 12 }}>›</span></span>
                </div>
                {item.description && (
                  <p style={{ fontSize: 11, color: '#6b7280', lineHeight: 1.5, margin: 0, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{item.description}</p>
                )}
              </div>
            ))}
          </div>
          <p style={{ fontSize: 10, color: '#9ca3af', margin: '10px 0 0', textAlign: 'center' }}>👆 点击上方卡片，关键词将自动填入输入框，确认后生成学习资源</p>
        </div>
      )}

      {/* ── Toolbar: batch + search ── */}
      <div style={{ margin: '12px 0 18px' }}>
        <div style={{ width: '100%', height: 1, background: '#e5e7eb', marginBottom: 12 }} />
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button onClick={() => { setIsSelectMode(!isSelectMode); setSelectedIds(new Set()); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 8, border: '1px solid #e5e7eb', background: isSelectMode ? '#eef2ff' : '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: isSelectMode ? '#4f46e5' : '#6b7280' }}>
              {isSelectMode ? '退出选择' : '批量选择'}
            </button>
            {isSelectMode && (
              <>
                <button onClick={() => { const all = new Set(packs.map(p=>p.group_id)); setSelectedIds(selectedIds.size===all.size?new Set():all); }}
                  style={{ fontSize: 12, color: '#4f46e5', background: 'none', border: 'none', cursor: 'pointer' }}>
                  {selectedIds.size===packs.length?'取消全选':'全选'}
                </button>
                {selectedIds.size > 0 && (
                  <button onClick={async () => { if(!window.confirm(`确定删除${selectedIds.size}个资源包？`))return;try{const t=localStorage.getItem('token');await fetch('/api/resources/batch-delete',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${t}`},body:JSON.stringify({group_ids:[...selectedIds]})});message.success('已删除');setSelectedIds(new Set());setIsSelectMode(false);loadPacks()}catch{message.error('删除失败')}}}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '7px 14px', borderRadius: 8, border: 'none', background: '#fef2f2', cursor: 'pointer', fontSize: 12, fontWeight: 500, color: '#dc2626' }}>
                    <Trash2 size={13} />删除 {selectedIds.size} 项
                  </button>
                )}
              </>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', borderRadius: 8, padding: '5px 10px', border: '1px solid #e5e7eb' }}>
            <Search size={13} color="#9ca3af" />
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="筛选资源包..."
              style={{ width: searchQuery?180:120, border: 'none', outline: 'none', fontSize: 12, color: '#6b7280', background: 'transparent', transition: 'width 0.2s' }} />
          </div>
        </div>
      </div>

      {loading&&<div style={{textAlign:'center',padding:40}}><div style={{width:20,height:20,border:'2px solid #4f46e5',borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite',margin:'0 auto'}} /></div>}
      {!loading&&packs.length===0&&<div style={{textAlign:'center',padding:40,color:'#9ca3af',fontSize:13}}><FolderOpen size={32} color="#d1d5db" style={{marginBottom:8}} /><p>暂无资源包</p></div>}
      {!loading&&packs.length>0&&(
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16, maxWidth: 1280 }}>
          {packs.map(pack => {
            const isExpanded = expandedId === pack.group_id;
            const handleDelete = async () => {
              if (!window.confirm('确定删除此资源包？')) return;
              try {
                const token = localStorage.getItem('token');
                const resp = await fetch(`/api/resources/group/${pack.group_id}`, { method:'DELETE', headers:{Authorization:`Bearer ${token}`} });
                if (!resp.ok) throw new Error('fail');
                message.success('已删除');
                await loadPacks();
                setExpandedId(null);
              } catch { message.error('删除失败'); }
            };
            const handleRegenerate = () => { setExpandedId(null); setGenPrompt(pack.title); };
            const handleToggle = () => {
              if (isSelectMode) { const next=new Set(selectedIds); if(next.has(pack.group_id))next.delete(pack.group_id);else next.add(pack.group_id); setSelectedIds(next); }
              else setExpandedId(prev=>prev===pack.group_id?null:pack.group_id);
            };
            return <PackCard key={pack.group_id} pack={pack} expanded={isExpanded} onToggle={handleToggle} onDelete={handleDelete} onRegenerate={handleRegenerate} selectMode={isSelectMode} checked={selectedIds.has(pack.group_id)} />;
          })}
        </div>
      )}
      {!loading&&packs.length>0&&searchQuery&&packs.filter(p=>p.title.includes(searchQuery)).length===0&&(
        <p style={{textAlign:'center',color:'#9ca3af',fontSize:13,padding:20}}>没有匹配 "{searchQuery}" 的资源包</p>
      )}
      </div>{/* end flex-1 wrapper */}
      {/* ── Activity Calendar — 真实打卡数据驱动 ── */}
      {!loading && weeklyDays.length > 0 && (
        <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%', maxWidth: 600, margin: '0 auto', paddingTop: 20, paddingBottom: 12, borderTop: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, width: '100%' }}>
            {weeklyDays.map((day) => (
              <div key={day.date} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 12, color: day.isToday ? '#4f46e5' : '#6b7280', fontWeight: day.isToday ? 700 : 500 }}>
                  {day.label}
                </span>
                <div style={{
                  width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 600,
                  background: day.isCheckedIn ? '#4f46e5' : '#f3f4f6',
                  color: day.isCheckedIn ? '#fff' : '#d1d5db',
                  border: day.isToday ? '2px solid #818cf8' : '2px solid transparent',
                }}>{day.isCheckedIn ? '✓' : '-'}</div>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 13, color: '#9ca3af', margin: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: 15 }}>📚</span>
            本月已坚持学习 <span style={{ color: '#4f46e5', fontWeight: 600 }}>{monthTotal}</span> 天
          </p>
        </div>
      )}

      {/* ── Reminder Bubble ── */}
      {showReminder && reminder && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(16px)', border: '1px solid rgba(229,231,235,0.8)',
          borderRadius: 16, boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
          padding: 18, maxWidth: 320, zIndex: 50,
          animation: 'slideUp 0.3s ease',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🧠</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1f2937' }}>学情提醒</div>
              <div style={{ fontSize: 11, color: '#9ca3af' }}>检测到学习空窗期</div>
            </div>
          </div>
          <p style={{ fontSize: 13, color: '#4b5563', margin: '0 0 12px' }}>{reminder.recommend_action}</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button onClick={() => setShowReminder(false)}
              style={{ fontSize: 12, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', padding: '6px 12px' }}>忽略</button>
            <button onClick={() => { setGenPrompt(reminder.old_topic); handlePlan(); setShowReminder(false); }}
              style={{ fontSize: 12, color: '#fff', background: '#4f46e5', border: 'none', borderRadius: 20, cursor: 'pointer', padding: '6px 14px', fontWeight: 500 }}>前往复习</button>
          </div>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}} @keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}`}</style>
      </div>
    </div>
  );
}
