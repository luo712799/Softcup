import { useState, useEffect } from 'react';
import { Progress, Slider, Tag, Typography } from 'antd';
import { HistoryOutlined, AimOutlined } from '@ant-design/icons';
import { usePortraitData } from '../hooks/usePortraitData';
import ProfilePanel from '../components/ProfilePanel';
import PortraitPanel from '../components/PortraitPanel';
import ShapeGrid from '../components/ShapeGrid';

const { Text } = Typography;

export default function Chat() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const portrait = usePortraitData();

  useEffect(() => {
    const t = setInterval(portrait.loadPortrait, 30000);
    return () => clearInterval(t);
  }, [portrait.loadPortrait]);

  useEffect(() => {
    if (refreshTrigger > 0) portrait.loadPortrait();
  }, [refreshTrigger]);

  const focusStatus = portrait.liveFocus >= 70 ? '高度专注' : portrait.liveFocus >= 45 ? '正常专注' : portrait.liveFocus >= 30 ? '轻度分心' : '需调整';

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] bg-gray-50/50" style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <ShapeGrid direction="diagonal" speed={0.3} squareSize={44} borderColor="rgba(108,92,231,0.07)" hoverFillColor="rgba(108,92,231,0.06)" shape="square" hoverTrailAmount={0} />
      </div>
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* ═══════ 主体: 左65% 右35% ═══════ */}
      <div className="flex flex-1 min-h-0 p-4 pb-0">
        {/* 左栏 65% — 对话区 */}
        <div className="w-[65%] flex flex-col bg-white rounded-xl border border-gray-100/80 shadow-sm overflow-hidden">
          <ProfilePanel
            refreshTrigger={refreshTrigger}
            loadPortrait={portrait.loadPortrait}
            loadProfileCompleteness={portrait.loadProfileCompleteness}
            resetProfile={portrait.resetProfile}
          />
        </div>

        {/* 右栏 35% — 数据面板 */}
        <div className="w-[35%] pl-4 flex flex-col gap-3 overflow-y-auto">
          <PortraitPanel
            data={portrait.data}
            loading={portrait.loading}
            curScores={portrait.curScores}
            cPts={portrait.cPts}
            hPts={portrait.hPts}
            selDim={portrait.selDim}
            hoveredDim={portrait.hoveredDim}
            summary={portrait.summary}
            entropy={portrait.entropy}
            hIdx={portrait.hIdx}
            snapshots={portrait.snapshots}
            setSelDim={portrait.setSelDim}
            setHoveredDim={portrait.setHoveredDim}
          />
        </div>
      </div>

      {/* ═══════ Footer: 全宽底部状态栏 ═══════ */}
      <div className="flex-shrink-0 flex items-center gap-4 mx-4 mb-4 px-5 py-2.5 bg-white rounded-xl border border-gray-100/80 shadow-sm">
        <HistoryOutlined style={{ color: '#94A3B8', fontSize: 13 }} />
        <div style={{ flex: 1, minWidth: 120 }}>
          <Slider
            min={-1} max={Math.max(0, portrait.snapshots.length - 1)}
            value={portrait.hIdx} onChange={portrait.setHIdx}
            marks={{
              '-1': '现在',
              ...Object.fromEntries(
                (portrait.snapshots || [])
                  .filter((_: any, i: number) => i % 3 === 0)
                  .map((s: any, i: number) => [
                    i * 3,
                    s.timestamp?.slice(5, 10) || s.date?.slice(5, 10) || '',
                  ] as const)
              ),
            }}
            styles={{
              track: { background: portrait.hIdx >= 0 ? '#F59E0B' : '#4F46E5', height: 3 },
              rail: { background: '#E9EDF4', height: 3 },
              handle: { width: 8, height: 8 },
            }}
          />
        </div>
        {portrait.hIdx >= 0 && (
          <Tag closable onClose={() => portrait.setHIdx(-1)} color="orange"
            style={{ borderRadius: 4, fontSize: 10 }}>
            历史快照
          </Tag>
        )}
        <div style={{ width: 1, height: 20, background: '#E9EDF4' }} />
        <Text style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>
          测评 <b>{portrait.meta?.quiz_count || 3}</b> 次
        </Text>
        <Text style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>
          均分 <b>{portrait.meta?.avg_score || '--'}</b>
        </Text>
        <Text style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap' }}>
          熵值 <b>{portrait.entropy}</b>
        </Text>
        <div style={{ width: 1, height: 20, background: '#E9EDF4' }} />
        <AimOutlined style={{ color: '#4F46E5', fontSize: 13 }} />
        <Text style={{ fontSize: 11, fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap' }}>
          实时专注度
        </Text>
        <div style={{ width: 100 }}>
          <Progress percent={portrait.liveFocus} showInfo={false}
            strokeColor={{ '0%': '#DC2626', '50%': '#F59E0B', '80%': '#16A34A' }}
            trailColor="#E9EDF4" size="small" />
        </div>
        <Text style={{
          fontSize: 16, fontWeight: 700, fontFamily: 'monospace',
          color: portrait.liveFocus >= 70 ? '#16A34A' : portrait.liveFocus >= 45 ? '#D97706' : '#DC2626',
        }}>
          {portrait.liveFocus}
        </Text>
        <Tag color={portrait.liveFocus >= 70 ? 'green' : portrait.liveFocus >= 45 ? 'orange' : 'red'}
          style={{ borderRadius: 4, fontSize: 10, margin: 0 }}>
          {focusStatus}
        </Tag>
      </div>
      </div>
    </div>
  );
}
