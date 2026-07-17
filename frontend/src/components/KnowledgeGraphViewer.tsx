import { useEffect, useRef, useState, useMemo } from 'react';
import { Card, Spin, Empty, Button, Tag, Tooltip, Input, Segmented, Space, Badge } from 'antd';
import { FullscreenOutlined, ZoomInOutlined, ZoomOutOutlined, AimOutlined, NodeIndexOutlined, SearchOutlined, AppstoreOutlined, UnorderedListOutlined } from '@ant-design/icons';

interface KGEdge { source: string; target: string; label: string; }
interface KGRelation { subject: string; predicate: string; object: string; }
interface KGData { entities: string[]; relations: KGRelation[]; edges: KGEdge[]; entity_count: number; relation_count: number; error?: string; }

const PALETTE = ['#6c5ce7','#f59e0b','#52c41a','#1890ff','#eb2f96','#13c2c2','#fa8c16','#722ed1','#fa541c','#2f54eb'];

function entityHash(name: string): number {
  let h = 0; for (let i = 0; i < name.length; i++) h = ((h << 5) - h) + name.charCodeAt(i);
  return Math.abs(h);
}

type ViewMode = 'graph' | 'list' | 'radial';

export default function KnowledgeGraphViewer({ content }: { content: string }) {
  const [data, setData] = useState<KGData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('graph');
  const [search, setSearch] = useState('');
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!content?.trim()) return;
    try {
      const d = JSON.parse(content);
      d.error ? setError(d.error) : (setData(d), setError(null));
    } catch { setError('数据解析失败'); setData(null); }
  }, [content]);

  // Compute entity sizes based on connections
  const entityStats = useMemo(() => {
    if (!data) return {};
    const conns: Record<string, number> = {};
    data.edges.forEach((e: KGEdge) => { conns[e.source] = (conns[e.source] || 0) + 1; conns[e.target] = (conns[e.target] || 0) + 1; });
    const maxConn = Math.max(1, ...Object.values(conns));
    const stats: Record<string, { connections: number; size: number; color: string }> = {};
    data.entities.forEach((e, i) => {
      const c = conns[e] || 0;
      stats[e] = { connections: c, size: 14 + Math.round((c / maxConn) * 20), color: PALETTE[i % PALETTE.length] };
    });
    return stats;
  }, [data]);

  const filteredEntities = useMemo(() => {
    if (!data) return [];
    if (!search.trim()) return data.entities;
    const q = search.toLowerCase();
    return data.entities.filter(e => e.toLowerCase().includes(q));
  }, [data, search]);

  const neighbors = useMemo(() => {
    const n = new Set<string>();
    if (selected && data) {
      data.edges.forEach((e: KGEdge) => {
        if (e.source === selected) n.add(e.target);
        if (e.target === selected) n.add(e.source);
      });
    }
    return n;
  }, [selected, data]);

  const filteredRelations = useMemo(() => {
    if (!data) return [];
    if (!search.trim() && !selected) return data.relations;
    const q = search.toLowerCase();
    return data.relations.filter((r: KGRelation) => {
      if (selected) return r.subject === selected || r.object === selected;
      return r.subject.toLowerCase().includes(q) || r.predicate.toLowerCase().includes(q) || r.object.toLowerCase().includes(q);
    });
  }, [data, search, selected]);

  if (!content?.trim()) return <Empty description="暂无数据" />;
  if (error) return <Card variant="borderless" style={{ borderRadius: 14 }}><Empty description={error} /></Card>;
  if (!data) return <Spin tip="加载中..." />;

  return (
    <Card variant="borderless" style={{ borderRadius: 14, border: '1px solid #f0edf8' }}
      title={
        <Space wrap>
          <NodeIndexOutlined style={{ color: '#6c5ce7' }} />
          <span style={{ fontWeight: 600 }}>知识图谱</span>
          <Tag color="purple">{data.entity_count} 实体</Tag>
          <Tag color="blue">{data.relation_count} 关系</Tag>
          {selected && <Tag closable onClose={() => setSelected(null)}>🔍 {selected}</Tag>}
        </Space>
      }
      extra={
        <Space>
          <Input prefix={<SearchOutlined />} placeholder="搜索实体/关系" size="small" style={{ width: 160 }} value={search} onChange={e => setSearch(e.target.value)} allowClear />
          <Segmented size="small" value={viewMode} onChange={v => setViewMode(v as ViewMode)}
            options={[
              { value: 'graph', icon: <AppstoreOutlined />, label: '图谱' },
              { value: 'list', icon: <UnorderedListOutlined />, label: '列表' },
              { value: 'radial', icon: <AimOutlined />, label: '放射' },
            ]} />
          <Button size="small" icon={<ZoomInOutlined />} onClick={() => setScale(s => Math.min(2, s + 0.2))} />
          <Button size="small" icon={<ZoomOutOutlined />} onClick={() => setScale(s => Math.max(0.4, s - 0.2))} />
          <Button size="small" icon={<AimOutlined />} onClick={() => { setScale(1); setSelected(null); setSearch(''); }} />
        </Space>
      }>

      {/* ── STATS BAR ── */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
        {filteredEntities.slice(0, 5).map(e => (
          <Badge key={e} count={entityStats[e]?.connections || 0} size="small" offset={[-4, 0]}>
            <Tag style={{ cursor: 'pointer', background: selected === e ? entityStats[e]?.color : undefined, color: selected === e ? '#fff' : undefined, fontWeight: selected === e ? 600 : 400 }}
              onClick={() => setSelected(selected === e ? null : e)}>{e}</Tag>
          </Badge>
        ))}
        {filteredEntities.length > 5 && <Tag>+{filteredEntities.length - 5} 更多</Tag>}
      </div>

      {/* ── ENTITY NODES (Graph/Radial view) ── */}
      {viewMode !== 'list' && (
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top center', transition: 'transform 0.3s', marginBottom: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: viewMode === 'radial' ? 6 : 8, justifyContent: 'center' }}>
            {filteredEntities.map(e => {
              const s = entityStats[e] || { connections: 0, size: 14, color: '#666' };
              const isSel = selected === e;
              const isNb = neighbors.has(e);
              const dim = selected && !isSel && !isNb;
              return (
                <Tooltip key={e} title={`${e} (${s.connections} 连接)`}>
                  <div onClick={() => setSelected(isSel ? null : e)}
                    style={{
                      padding: `${Math.max(6, s.size / 3)}px ${Math.max(10, s.size / 1.5)}px`,
                      borderRadius: s.size > 20 ? 16 : 10,
                      background: isSel ? s.color : isNb ? `${s.color}20` : '#faf9f7',
                      color: isSel ? '#fff' : dim ? '#ccc' : '#1e1b2e',
                      border: `2px solid ${isSel || isNb ? s.color : '#e8e5f0'}`,
                      cursor: 'pointer', textAlign: 'center',
                      fontWeight: isSel ? 700 : s.connections > 3 ? 600 : 400,
                      fontSize: s.size,
                      transition: 'all 0.25s',
                      opacity: dim ? 0.35 : 1,
                      boxShadow: isSel ? `0 4px 16px ${s.color}40` : undefined,
                    }}>{e}</div>
                </Tooltip>
              );
            })}
          </div>
        </div>
      )}

      {/* ── RELATIONS ── */}
      <div style={{ borderTop: '1px solid #f0edf8', paddingTop: 16 }}>
        <div style={{ fontWeight: 600, color: '#59557a', marginBottom: 12, fontSize: 13 }}>
          {selected ? `与 "${selected}" 相关的关系 (${filteredRelations.length})` : `全部关系 (${filteredRelations.length})`}
        </div>
        <div style={{ maxHeight: 420, overflow: 'auto' }}>
          {filteredRelations.map((rel: KGRelation, i: number) => {
            const highlight = selected && (rel.subject === selected || rel.object === selected);
            const dim = selected && !highlight;
            return (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', marginBottom: 6,
                borderRadius: 10, background: highlight ? '#f9f7ff' : '#faf9f7',
                border: `1px solid ${highlight ? '#6c5ce7' : '#f0edf8'}`, opacity: dim ? 0.25 : 1, transition: 'all 0.25s',
              }}>
                <span onClick={() => setSelected(rel.subject)} style={{ color: entityStats[rel.subject]?.color || '#6c5ce7', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{rel.subject}</span>
                <span style={{ padding: '2px 12px', borderRadius: 20, background: 'linear-gradient(135deg,#6c5ce7,#a29bfe)', color: '#fff', fontSize: 12, fontWeight: 500 }}>{rel.predicate}</span>
                <span onClick={() => setSelected(rel.object)} style={{ color: entityStats[rel.object]?.color || '#6c5ce7', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{rel.object}</span>
              </div>
            );
          })}
          {filteredRelations.length === 0 && <Empty description={search ? '无匹配结果' : '暂无关系'} image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </div>
      </div>
    </Card>
  );
}
