import { Button, Typography, Popconfirm } from 'antd';
import {
  PlusOutlined, DeleteOutlined,
  MenuFoldOutlined, MenuUnfoldOutlined,
} from '@ant-design/icons';

const { Text } = Typography;

export interface SessionItem {
  id: string;
  title: string;
  last_time: string;
  updated_at: string;
  created_at: string;
}

export interface SessionGroup {
  label: string;
  sessions: SessionItem[];
}

interface ChatSidebarProps {
  groups: SessionGroup[];
  activeId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNewSession: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
}

const SIDEBAR_WIDTH = 260;

/** 前端计算相对时间显示 */
function formatRelativeTime(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return '刚刚';

  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return '刚刚';
  if (diffMins < 60) return `${diffMins}分钟前`;
  if (diffHours < 24) return `${diffHours}小时前`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `昨天 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  if (diffDays < 7) return `${diffDays}天前`;

  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

export default function ChatSidebar({
  groups,
  activeId,
  collapsed,
  onToggleCollapse,
  onNewSession,
  onSelectSession,
  onDeleteSession,
}: ChatSidebarProps) {
  const safeGroups = groups || [];
  const hasData = safeGroups.length > 0;

  return (
    <div
      style={{
        width: collapsed ? 0 : SIDEBAR_WIDTH,
        minWidth: collapsed ? 0 : SIDEBAR_WIDTH,
        height: '100%',
        background: '#f9fafb',
        borderLeft: collapsed ? 'none' : '1px solid #f3f4f6',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      {/* Toggle button */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: collapsed ? 4 : SIDEBAR_WIDTH - 4,
          zIndex: 10,
          transition: 'left 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <Button
          type="text"
          size="small"
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={onToggleCollapse}
          style={{
            color: '#6b7280', background: '#fff', borderRadius: 8,
            boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
            width: 32, height: 32,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        />
      </div>

      {!collapsed && (
        <>
          {/* Header */}
          <div style={{ padding: '20px 16px 12px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                <img src="/ai-avatar.png" alt="AI" style={{ width: 28, height: 28, objectFit: 'contain' }} />
              </div>
              <Text strong style={{ fontSize: 15, color: '#1f2937' }}>智程AI学习助手</Text>
            </div>

            <Button
              block
              icon={<PlusOutlined />}
              onClick={onNewSession}
              style={{
                height: 38, borderRadius: 10, fontWeight: 500, fontSize: 13,
                border: '1px solid #e5e7eb', background: '#fff', color: '#374151',
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
              }}
            >
              新建对话
            </Button>
          </div>

          {/* Session list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 10px 12px 10px' }}>
            {hasData ? (
              safeGroups.map((group) => (
                <div key={group.label} style={{ marginBottom: 6 }}>
                  <Text
                    style={{
                      display: 'block', padding: '12px 8px 4px 8px',
                      fontSize: 11, fontWeight: 600, color: '#9ca3af',
                      letterSpacing: 0.5,
                    }}
                  >
                    {group.label}
                  </Text>

                  {(group.sessions || []).map((session) => {
                    const displayTime = formatRelativeTime(session.updated_at || session.created_at) || session.last_time;
                    return (
                      <div
                        key={session.id}
                        onClick={() => onSelectSession(session.id)}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          padding: '9px 10px', borderRadius: 8, cursor: 'pointer',
                          background: activeId === session.id ? '#ede9fe' : 'transparent',
                          transition: 'background 0.12s',
                        }}
                        onMouseEnter={(e) => {
                          if (activeId !== session.id)
                            (e.currentTarget as HTMLElement).style.background = '#f3f4f6';
                        }}
                        onMouseLeave={(e) => {
                          if (activeId !== session.id)
                            (e.currentTarget as HTMLElement).style.background = 'transparent';
                        }}
                      >
                        <div style={{ overflow: 'hidden', flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: activeId === session.id ? 600 : 400,
                              color: activeId === session.id ? '#1e1b2e' : '#4b5563',
                              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                            }}
                          >
                            {session.title || '新对话'}
                          </div>
                          <Text style={{ fontSize: 11, color: '#9ca3af' }}>
                            {displayTime}
                          </Text>
                        </div>

                        <Popconfirm
                          title="确定删除？"
                          onConfirm={(e) => { e?.stopPropagation(); onDeleteSession(session.id); }}
                          onCancel={(e) => e?.stopPropagation()}
                          okText="删除" cancelText="取消"
                          placement="left"
                        >
                          <Button
                            type="text" size="small"
                            icon={<DeleteOutlined />}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              color: '#ef4444', opacity: 0, transition: 'opacity 0.15s', flexShrink: 0,
                            }}
                            onMouseEnter={(e2) => { (e2.currentTarget as HTMLElement).style.opacity = '1'; }}
                            onMouseLeave={(e2) => { (e2.currentTarget as HTMLElement).style.opacity = '0'; }}
                          />
                        </Popconfirm>
                      </div>
                    );
                  })}
                </div>
              ))
            ) : (
              <div style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                minHeight: 200,
              }}>
                <Text style={{ color: '#9ca3af', fontSize: 13, textAlign: 'center' }}>
                  点击上方「新建对话」按钮
                  <br />
                  开始你的第一次辅导
                </Text>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
