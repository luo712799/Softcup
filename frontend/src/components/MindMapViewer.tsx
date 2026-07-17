import { useMemo, useCallback, useState, useRef } from 'react';
import {
  ReactFlow, ReactFlowProvider, Node, Edge,
  useNodesState, useEdgesState, Handle, Position,
  NodeProps, Controls, MiniMap, useReactFlow,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Card, Empty, Button, Tooltip, message, Popover } from 'antd';
import { Maximize2, Minimize2, ChevronsUp, RotateCcw, Download, FileText, Minus, Plus } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { toPng, toSvg } from 'html-to-image';

/* ═══════════════════════════════════════════════════════════════════════════ Types ═══════════════════════════════════════════════════════════════════════════ */
interface KNode {
  name: string;
  type: 'core' | 'formula' | 'practice' | 'detail' | 'warning';
  weight: number;
  content: string;
  formula?: string;
  children?: KNode[];
}
interface FlowNodeData { knode: KNode; depth: number; collapsed: boolean; onToggleChildren: () => void; childCount: number; }

/* ── 类型颜色 ── */
const TYPE_STYLE: Record<string, { border: string; bg: string; tag: string; tagBg: string }> = {
  core:    { border: '#3b82f6', bg: '#eff6ff', tag: '核心概念', tagBg: '#dbeafe' },
  formula: { border: '#8b5cf6', bg: '#f5f3ff', tag: '公式定理', tagBg: '#ede9fe' },
  practice:{ border: '#10b981', bg: '#ecfdf5', tag: '实践应用', tagBg: '#d1fae5' },
  detail:  { border: '#6b7280', bg: '#f9fafb', tag: '细节补充', tagBg: '#f3f4f6' },
  warning: { border: '#f59e0b', bg: '#fffbeb', tag: '易错警示', tagBg: '#fef3c7' },
};
/* ── 权重尺寸 ── */
const weightSize = (w: number) => ({ 5:{w:340,fs:'15px',p:'16px'},4:{w:310,fs:'14px',p:'14px'},3:{w:280,fs:'13px',p:'12px'},2:{w:250,fs:'12px',p:'10px'},1:{w:230,fs:'12px',p:'10px'} }[w] || {w:280,fs:'13px',p:'12px'});

/* ═══════════════════════════════════════════════════════════════════════════ Tree Layout ═══════════════════════════════════════════════════════════════════════════ */
const H_GAP = 60, NODE_H = 200;
function treeLayout(root: KNode): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  const levels: KNode[][] = [];
  const q: { node: KNode; depth: number }[] = [{ node: root, depth: 0 }];
  while (q.length) { const { node, depth } = q.shift()!; if (!levels[depth]) levels[depth] = []; levels[depth].push(node); (node.children || []).forEach(c => q.push({ node: c, depth: depth + 1 })); }
  const maxW = Math.max(...levels.map(l => l.length), 1);
  const tw = maxW * 380 + (maxW - 1) * 20;
  for (let d = 0; d < levels.length; d++) {
    const lw = levels[d].length * 380 + (levels[d].length - 1) * 20;
    const sx = (tw - lw) / 2;
    levels[d].forEach((n, i) => pos.set(n.name, { x: sx + i * 400, y: d * (NODE_H + H_GAP) + 50 }));
  }
  return pos;
}

/* ═══════════════════════════════════════════════════════════════════════════ ConceptCardNode ═══════════════════════════════════════════════════════════════════════════ */
const ConceptCardNode = ({ data, selected }: NodeProps<FlowNodeData>) => {
  const { knode, depth, collapsed, onToggleChildren, childCount } = data;
  const style = TYPE_STYLE[knode.type] || TYPE_STYLE.detail;
  const size = weightSize(knode.weight);
  const [showDetails, setShowDetails] = useState(depth <= 2);
  const [hovered, setHovered] = useState(false);

  const body = (
    <div
      className="concept-card"
      style={{
        width: size.w, background: '#fff', borderRadius: 12,
        borderLeft: `4px solid ${style.border}`,
        boxShadow: (selected || hovered) ? `0 6px 24px ${style.border}25` : '0 1px 4px rgba(0,0,0,0.05)',
        padding: size.p, cursor: 'default', fontSize: size.fs, position: 'relative',
        transition: 'box-shadow 0.2s',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* +/- 折叠按钮 */}
      {childCount > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleChildren(); }}
          title={collapsed ? '展开子节点' : '收起子节点'}
          style={{
            position: 'absolute', top: -10, right: -10, width: 24, height: 24,
            borderRadius: '50%', border: `2px solid ${collapsed ? '#10b981' : '#ef4444'}`,
            background: collapsed ? '#f0fdf4' : '#fef2f2',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', zIndex: 10, padding: 0,
            boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.2)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = ''; }}
        >
          {collapsed ? <Plus size={11} color="#10b981" /> : <Minus size={11} color="#ef4444" />}
        </button>
      )}

      {/* 标题 + 标签 */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8, paddingRight: childCount > 0 ? 16 : 0 }}>
        <div style={{ fontWeight: 700, color: '#1e293b', lineHeight: 1.3, flex: 1 }}>{knode.name}</div>
        <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: style.tagBg, color: style.border, whiteSpace: 'nowrap', flexShrink: 0 }}>{style.tag}</span>
      </div>

      {/* 权重条 */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 8 }}>
        {Array.from({ length: 5 }, (_, i) => (<div key={i} style={{ width: 16, height: 3, borderRadius: 2, background: i < knode.weight ? style.border : '#e5e7eb' }} />))}
      </div>

      {/* 内容预览 */}
      {showDetails && (
        <div style={{ marginTop: 8 }}>
          <div className="markdown-content" style={{ fontSize: '0.85em', lineHeight: 1.7, color: '#475569' }}>
            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{knode.content || ''}</ReactMarkdown>
          </div>
          {knode.formula && (
            <div style={{ marginTop: 8, padding: '8px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: '0.9em', overflow: 'auto' }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{knode.formula}</ReactMarkdown>
            </div>
          )}
        </div>
      )}

      {/* 展开/收起详情 */}
      {knode.content && knode.content.length > 30 && (
        <button onClick={(e) => { e.stopPropagation(); setShowDetails(!showDetails); }}
          style={{ marginTop: 8, fontSize: 11, color: style.border, background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: 500 }}>
          {showDetails ? '收起详情 ▲' : '展开详情 ▼'}
        </button>
      )}

      {/* 子节点指示 */}
      {childCount > 0 && (
        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #f1f5f9', fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
          {collapsed ? <><ChevronsUp size={12} /> {childCount} 个子节点 · 已折叠</> : <>{childCount} 个子节点 · 已展开</>}
        </div>
      )}
    </div>
  );

  return (
    <>
      <Handle type="target" position={Position.Top} style={{ background: style.border, width: 8, height: 8 }} />
      {hovered && (knode.content || knode.formula) ? (
        <Popover open placement="right" overlayStyle={{ maxWidth: 340, zIndex: 100 }}
          content={
            <div style={{ maxHeight: 380, overflow: 'auto' }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: style.border, marginBottom: 8 }}>{knode.name}</div>
              {knode.content && (
                <div className="markdown-content" style={{ fontSize: 13, lineHeight: 1.8, color: '#475569', marginBottom: 8 }}>
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{knode.content}</ReactMarkdown>
                </div>
              )}
              {knode.formula && (
                <div style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}>
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{knode.formula}</ReactMarkdown>
                </div>
              )}
            </div>
          }>
          {body}
        </Popover>
      ) : body}
      <Handle type="source" position={Position.Bottom} style={{ background: style.border, width: 8, height: 8 }} />
    </>
  );
};
const nodeTypes = { conceptCard: ConceptCardNode };

/* ═══════════════════════════════════════════════════════════════════════════ buildFlow ═══════════════════════════════════════════════════════════════════════════ */
function buildFlow(ktree: KNode, collapsedNodes: Set<string>) {
  const positions = treeLayout(ktree);
  const nodes: Node<FlowNodeData>[] = []; const edges: Edge[] = [];
  const queue: { knode: KNode; parentId: string }[] = [{ knode: ktree, parentId: '' }];
  let idCounter = 0;
  while (queue.length) {
    const { knode, parentId } = queue.shift()!;
    const nodeId = knode.name + '_' + (idCounter++);
    const pos = positions.get(knode.name) || { x: 0, y: 0 };
    const isCollapsed = collapsedNodes.has(nodeId);
    const childCount = (knode.children || []).length;
    nodes.push({ id: nodeId, type: 'conceptCard', position: pos,
      data: { knode, depth: parentId ? (nodes.find(n => n.id === parentId)?.data.depth ?? 0) + 1 : 0, collapsed: isCollapsed, onToggleChildren: () => {}, childCount },
      draggable: true });
    if (parentId) edges.push({ id: `${parentId}->${nodeId}`, source: parentId, target: nodeId, type: 'smoothstep', animated: true, style: { stroke: '#cbd5e1', strokeWidth: 1.5 } });
    if (!isCollapsed) (knode.children || []).forEach(child => queue.push({ knode: child, parentId: nodeId }));
  }
  return { nodes, edges };
}

/* ═══════════════════════════════════════════════════════════════════════════ Toolbar ═══════════════════════════════════════════════════════════════════════════ */
const Toolbar = ({ onCollapseAll, onResetView, onExportPng, onExportSvg, onExportOutline }: any) => (
  <div style={{ display: 'flex', gap: 6, padding: '8px 12px', background: '#fff', borderRadius: 10, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)', position: 'absolute', top: 12, right: 12, zIndex: 10 }}>
    <Tooltip title="全部收起（仅显示根节点）"><Button size="small" icon={<ChevronsUp size={14} />} onClick={onCollapseAll} style={{ borderRadius: 6 }}>全部收起</Button></Tooltip>
    <Tooltip title="重置视角"><Button size="small" icon={<RotateCcw size={14} />} onClick={onResetView} style={{ borderRadius: 6 }} /></Tooltip>
    <div style={{ width: 1, background: '#e5e7eb', margin: '2px 2px' }} />
    <Tooltip title="导出 PNG"><Button size="small" icon={<Download size={14} />} onClick={onExportPng} style={{ borderRadius: 6 }}>PNG</Button></Tooltip>
    <Tooltip title="导出 SVG"><Button size="small" icon={<Download size={14} />} onClick={onExportSvg} style={{ borderRadius: 6 }}>SVG</Button></Tooltip>
    <Tooltip title="导出大纲"><Button size="small" icon={<FileText size={14} />} onClick={onExportOutline} style={{ borderRadius: 6 }}>大纲</Button></Tooltip>
  </div>
);

/* ═══════════════════════════════════════════════════════════════════════════ MindMapFlow ═══════════════════════════════════════════════════════════════════════════ */
function MindMapFlow({ ktree }: { ktree: KNode }) {
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set());
  const flowRef = useRef<HTMLDivElement>(null);
  const { fitView } = useReactFlow();

  const rebuildWith = useCallback((cset: Set<string>) => {
    const { nodes: newNodes, edges: newEdges } = buildFlow(ktree, cset);
    setNodes(newNodes); setEdges(newEdges);
    setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 100);
  }, [ktree, fitView]);

  const { nodes: initNodes, edges: initEdges } = useMemo(() => buildFlow(ktree, collapsedNodes), [ktree]);
  const [nodes, setNodes, onNodesChange] = useNodesState(initNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initEdges);

  const toggleCollapse = useCallback((nodeId: string) => {
    setCollapsedNodes(prev => { const next = new Set(prev); if (next.has(nodeId)) next.delete(nodeId); else next.add(nodeId); rebuildWith(next); return next; });
  }, [rebuildWith]);

  const collapseAll = () => {
    const { nodes: allN } = buildFlow(ktree, new Set());
    const all = new Set(allN.filter(n => n.data.depth > 0 && n.data.childCount > 0).map(n => n.id));
    setCollapsedNodes(all); rebuildWith(all);
  };
  const resetView = () => fitView({ padding: 0.2, duration: 500 });

  const wiredNodes = useMemo(() => nodes.map(n => ({ ...n, data: { ...n.data, onToggleChildren: () => toggleCollapse(n.id) } })), [nodes, toggleCollapse]);

  const exportPng = () => { if (!flowRef.current) return; toPng(flowRef.current, { backgroundColor: '#f8fafc', pixelRatio: 2 }).then((url: string) => { const a = document.createElement('a'); a.href = url; a.download = 'mindmap.png'; a.click(); }).catch(() => message.error('导出失败')); };
  const exportSvg = () => { if (!flowRef.current) return; toSvg(flowRef.current, { backgroundColor: '#f8fafc' }).then((url: string) => { const a = document.createElement('a'); a.href = url; a.download = 'mindmap.svg'; a.click(); }).catch(() => message.error('导出失败')); };
  const exportOutline = () => {
    const walk = (node: KNode, indent = 0): string => { const pfx = '  '.repeat(indent); let o = `${pfx}- **${node.name}** [${node.type}] w${node.weight}\n`; if (node.content) o += `${pfx}  ${node.content.slice(0, 80)}...\n`; if (node.formula) o += `${pfx}  公式: ${node.formula}\n`; (node.children || []).forEach(c => { o += walk(c, indent + 1); }); return o; };
    const blob = new Blob([`# 知识卡片流大纲\n\n${walk(ktree)}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'outline.md'; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div ref={flowRef} style={{ width: '100%', height: 'calc(100vh - 180px)', background: '#f8fafc', borderRadius: 12, position: 'relative' }}>
      <Toolbar onCollapseAll={collapseAll} onResetView={resetView} onExportPng={exportPng} onExportSvg={exportSvg} onExportOutline={exportOutline} />
      <ReactFlow nodes={wiredNodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.2 }} minZoom={0.1} maxZoom={2}>
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap position="bottom-right" nodeStrokeWidth={3} style={{ borderRadius: 8, border: '1px solid #e2e8f0' }} nodeColor={n => TYPE_STYLE[(n.data as FlowNodeData).knode.type]?.border || '#6b7280'} />
      </ReactFlow>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ Public API ═══════════════════════════════════════════════════════════════════════════ */
export default function MindMapViewer({ content }: { content: string }) {
  const [fullscreen, setFullscreen] = useState(false); const containerRef = useRef<HTMLDivElement>(null);
  const ktree: KNode | null = useMemo(() => {
    if (!content?.trim()) return null;

    const tryParseJSON = (raw: string): object | null => {
      // 1. 直接解析
      try { return JSON.parse(raw.trim()); } catch {}
      // 2. 去掉 markdown 代码块
      let s = raw.trim();
      if (s.startsWith('```')) { const lines = s.split('\n'); s = lines.slice(1).join('\n'); }
      if (s.endsWith('```')) { s = s.slice(0, s.lastIndexOf('```')).trim(); }
      try { return JSON.parse(s); } catch {}
      // 3. 修复截断：补齐未闭合的字符串和括号
      let inString = false, escape = false, lastComma = 0;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (escape) { escape = false; continue; }
        if (ch === '\\' && inString) { escape = true; continue; }
        if (ch === '"') { inString = !inString; }
        else if (!inString && ch === ',') { lastComma = i; }
      }
      if (inString && lastComma > 0) s = s.slice(0, lastComma + 1);
      const openB = (s.match(/{/g) || []).length - (s.match(/}/g) || []).length;
      const openSq = (s.match(/\[/g) || []).length - (s.match(/\]/g) || []).length;
      s = s.replace(/,?\s*$/, '') + ']'.repeat(Math.max(0, openSq)) + '}'.repeat(Math.max(0, openB));
      try { return JSON.parse(s); } catch {}
      // 4. 去掉末尾不完整的键值对
      const lastBrace = s.lastIndexOf('}'), lastBracket = s.lastIndexOf(']');
      const cut = Math.max(lastBrace, lastBracket);
      if (cut > 0) { try { return JSON.parse(s.slice(0, cut + 1)); } catch {} }
      return null;
    };

    const parsed = tryParseJSON(content);
    if (parsed) {
      const migrate = (node: any): KNode => ({
        name: node.name || '未命名',
        type: node.type || 'detail',
        weight: node.weight || 1,
        content: node.content || node.details || '',
        formula: node.formula || '',
        children: (node.children || []).map(migrate),
      });
      return migrate(parsed);
    }
    // Fallback: try parsing as markdown headings
    const lines = content.split('\n').filter(l => l.trim()); if (lines.length === 0) return null;
    const root: KNode = { name: lines[0].replace(/^#+\s*/, '').trim() || '主题', type: 'core', weight: 5, content: '', children: [] };
    const stack: { node: KNode; level: number }[] = [{ node: root, level: 0 }];
    for (const line of lines.slice(1)) { const m = line.match(/^(#{1,6})\s+(.+)/); if (!m) continue; const level = m[1].length; let text = m[2].trim(), name = text, tcontent = ''; const sep = text.indexOf('：') > 0 ? text.indexOf('：') : text.indexOf(':'); if (sep > 0 && text.length - sep > 5) { name = text.slice(0, sep).trim(); tcontent = text.slice(sep + 1).trim(); } while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop(); const child: KNode = { name, type: 'detail', weight: Math.max(1, 5 - level), content: tcontent, children: [] }; stack[stack.length - 1].node.children!.push(child); stack.push({ node: child, level }); }
    return root;
  }, [content]);

  const toggleFs = async () => { const el = containerRef.current?.closest('.ant-card') as HTMLElement; if (!el) return; if (!document.fullscreenElement) { await el.requestFullscreen(); setFullscreen(true); } else { await document.exitFullscreen(); setFullscreen(false); } };
  if (!ktree) return <Empty description="暂无思维导图数据" />;

  return (
    <Card ref={containerRef} variant="borderless" style={{ borderRadius: 14, border: '1px solid #f0edf8', ...(fullscreen ? { width: '100vw', height: '100vh', maxHeight: '100vh', borderRadius: 0, padding: 24, background: '#fff', position: 'fixed', inset: 0, zIndex: 50 } : {}) }}
      title={<span style={{ fontWeight: 600, color: '#1e1b2e' }}>思维导图 · 知识卡片流</span>}
      extra={<Button size="small" onClick={toggleFs} icon={fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />} style={{ borderRadius: 6 }}>{fullscreen ? '退出全屏' : '全屏'}</Button>}>
      <div style={{ width: '100%', height: fullscreen ? 'calc(100vh - 120px)' : 600, overflow: 'hidden' }}>
        <ReactFlowProvider><MindMapFlow ktree={ktree} /></ReactFlowProvider>
      </div>
    </Card>
  );
}
