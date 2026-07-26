import { useEffect, useState, useRef, useCallback } from 'react';
import { Tag, Typography, Spin, Input, Button, Popconfirm, message } from 'antd';
import { SendOutlined, RobotOutlined, UserOutlined, ReloadOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';

const { Text, Title } = Typography;

const SUGGESTIONS = [
  { text: '我是计算机专业大二学生', icon: '🎓', color: '#6c5ce7' },
  { text: '学过Python和C++，想学机器学习', icon: '🐍', color: '#1890ff' },
  { text: '我对深度学习和神经网络感兴趣', icon: '🧠', color: '#722ed1' },
  { text: '数学基础薄弱，需要系统补习', icon: '📐', color: '#f59e0b' },
  { text: '希望三个月内掌握ML基础', icon: '🎯', color: '#52c41a' },
  { text: '擅长理解概念但动手写代码困难', icon: '💻', color: '#eb2f96' },
  { text: '有Java项目经验，准备转行AI', icon: '🔄', color: '#13c2c2' },
  { text: '喜欢看视频学习，不喜欢看书', icon: '📺', color: '#fa8c16' },
];

interface ProfilePanelProps {
  refreshTrigger?: number;
  loadPortrait: (skipCache?: boolean) => Promise<void>;
  loadProfileCompleteness: () => Promise<void>;
  resetProfile: () => Promise<boolean>;
}

export default function ProfilePanel({
  refreshTrigger = 0,
  loadPortrait,
  loadProfileCompleteness,
  resetProfile,
}: ProfilePanelProps) {
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [agentStatus, setAgentStatus] = useState('');
  const msgContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (msgContainerRef.current) {
        msgContainerRef.current.scrollTop = msgContainerRef.current.scrollHeight;
      }
    }, 50);
  }, []);

  const loadHistory = useCallback(async () => {
    const token = localStorage.getItem('token');
    try {
      const resp = await fetch('/api/profile/history?limit=20', { headers: { Authorization: `Bearer ${token}` } });
      const allItems = (await resp.json()).data?.items || [];
      const items = allItems.slice(-20);
      if (items.length) {
        setMessages(items.map((h: any) => ({
          role: h.role === 'user' ? 'user' : 'assistant',
          content: h.content,
        })));
        setTimeout(() => scrollToBottom(), 100);
      }
    } catch { }
  }, [scrollToBottom]);

  useEffect(() => { loadHistory(); }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    const userMsg = input.trim(); setInput(''); setSending(true);
    setMessages(prev => [...prev, { role: 'user', content: userMsg }, { role: 'assistant', content: '' }]);
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch('/api/profile/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: userMsg }),
      });
      // 检查HTTP状态码
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        if (resp.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('username');
          localStorage.removeItem('role');
          window.location.href = '/login';
          return;
        }
        throw new Error(errData.message || errData.detail || `请求失败(${resp.status})`);
      }
      const reader = resp.body?.getReader();
      if (!reader) throw new Error('No reader');
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n'); buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === 'agent_status') {
              const m: Record<string, string> = {
                thinking: '正在分析...', generating: '正在生成...',
                extracting: '正在提取画像特征...', completed: '',
              };
              setAgentStatus(m[evt.status] || evt.status || '');
            } else if (evt.type === 'chunk') {
              setAgentStatus('');
              setMessages(prev => {
                const u = [...prev]; const li = u.length - 1;
                if (u[li]?.role === 'assistant') u[li] = { ...u[li], content: u[li].content + evt.content };
                return u;
              });
            } else if (evt.type === 'profile_update') {
              setAgentStatus('');
              setTimeout(() => loadPortrait(true), 500);
              setTimeout(() => loadProfileCompleteness(), 500);
            } else if (evt.type === 'error') {
              setAgentStatus('');
              message.error(evt.message || '对话服务异常，请重试');
              setMessages(prev => prev.filter(m => m.content !== ''));
            }
          } catch { }
        }
      }
    } catch (err: any) {
      message.error(err.message || '对话服务异常，请重试');
      setMessages(prev => prev.filter(m => m.content !== ''));
    } finally { setSending(false); }
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      fontFamily: '-apple-system,BlinkMacSystemFont,sans-serif', color: '#0F172A',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
        padding: '16px 20px 12px', flexShrink: 0, borderBottom: '1px solid #F1F5F9',
      }}>
        <div>
          <Title level={5} style={{ margin: 0, fontWeight: 700, color: '#0F172A', fontSize: 16 }}>
            <RobotOutlined style={{ marginRight: 8, color: '#4F46E5' }} />对话画像构建
          </Title>
          <Text style={{ color: '#64748B', fontSize: 12 }}>
            通过自然对话让AI了解你，自动构建6维学习画像
          </Text>
        </div>
        <Popconfirm
          title="重新构建画像"
          description="将清空所有对话历史和画像数据，学习资源和路径不受影响。确认？"
          onConfirm={async () => {
            setMessages([]);
            const ok = await resetProfile();
            message[ok ? 'success' : 'error'](ok ? '画像已重置，开始新的对话吧' : '重置失败');
          }}
          okText="确认重置"
          cancelText="取消"
        >
          <Button size="small" icon={<ReloadOutlined />}
            style={{ borderRadius: 6, border: '1px solid #e0dce8', color: '#6b6880', fontSize: 12 }}>
            重新构建
          </Button>
        </Popconfirm>
      </div>

      {/* Messages */}
      <div ref={msgContainerRef} style={{
        flex: 1, overflowY: 'auto', padding: '18px 20px', background: '#fdfcfa', minHeight: 0,
      }}>
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 10px' }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16,
              background: '#fff',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 12, boxShadow: '0 6px 24px rgba(79,70,229,0.25)',
            }}>
              <img src="/ai-avatar.png" alt="AI" style={{ width: 36, height: 36, objectFit: 'contain' }} />
            </div>
            <Title level={5} style={{ marginBottom: 6 }}>开始对话，构建你的学习画像</Title>
            <Text style={{ color: '#64748B', fontSize: 12, display: 'block', marginBottom: 14 }}>
              试试下面的开场白，AI会通过对话了解你的学习情况
            </Text>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {SUGGESTIONS.map((t, i) => (
                <Tag key={i} onClick={() => setInput(t.text)}
                  style={{
                    cursor: 'pointer', padding: '6px 14px', borderRadius: 20,
                    border: `1px solid ${t.color}25`, background: `${t.color}06`,
                    color: t.color, fontWeight: 500, fontSize: 12, transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = `${t.color}12`;
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = `${t.color}06`;
                    e.currentTarget.style.transform = '';
                  }}>
                  {t.icon} {t.text}
                </Tag>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} style={{
              display: 'flex', gap: 10, marginBottom: 16,
              justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
            }}>
              {msg.role === 'assistant' && (
                <div style={{
                  width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                  background: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 3px 12px rgba(79,70,229,0.2)',
                }}>
                  <img src="/ai-avatar.png" alt="AI" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                </div>
              )}
              <div style={{
                maxWidth: '75%', padding: '12px 18px',
                borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                background: msg.role === 'user'
                  ? 'linear-gradient(135deg,#4F46E5,#6366F1)' : '#fff',
                color: msg.role === 'user' ? '#fff' : '#0F172A',
                boxShadow: msg.role === 'user'
                  ? '0 4px 14px rgba(79,70,229,0.22)' : '0 1px 3px rgba(0,0,0,0.05)',
                border: msg.role === 'assistant' ? '1px solid #E9EDF4' : 'none',
              }}>
                {msg.role === 'assistant' ? (
                  msg.content ? (
                    <div style={{ fontSize: 13, lineHeight: 1.8 }}>
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 0' }}>
                      <Spin size="small" />
                      <Text style={{ color: '#64748B', fontSize: 12 }}>思考中...</Text>
                    </div>
                  )
                ) : (
                  <Text style={{ color: '#fff', whiteSpace: 'pre-wrap', lineHeight: 1.7, fontSize: 13 }}>
                    {msg.content}
                  </Text>
                )}
              </div>
              {msg.role === 'user' && (
                <div style={{
                  width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                  background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: '1px solid #E2E8F0',
                }}>
                  <UserOutlined style={{ color: '#64748B', fontSize: 16 }} />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Agent status */}
      {agentStatus && (
        <div style={{
          padding: '6px 18px', background: '#FFFBEB', borderTop: '1px solid #FDE68A',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Spin size="small" />
          <Text style={{ color: '#92400E', fontSize: 12, fontWeight: 500 }}>{agentStatus}</Text>
        </div>
      )}

      {/* Input */}
      <div style={{
        padding: '12px 16px', borderTop: '1px solid #E9EDF4',
        display: 'flex', gap: 8, background: '#fff', alignItems: 'flex-end',
      }}>
        <Input.TextArea
          value={input}
          onChange={e => setInput(e.target.value)}
          onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); sendMessage(); } }}
          placeholder="说说你的学习情况..."
          autoSize={{ minRows: 1, maxRows: 3 }}
          disabled={sending}
          style={{
            flex: 1, borderRadius: 10, border: '1px solid #E2E8F0',
            padding: '8px 12px', fontSize: 13, resize: 'none', background: '#FAFBFC',
          }}
        />
        <Button
          type="primary" icon={<SendOutlined />} onClick={sendMessage}
          loading={sending}
          style={{
            width: 38, height: 38, borderRadius: 10,
            background: 'linear-gradient(135deg,#4F46E5,#6366F1)',
            border: 'none', boxShadow: '0 3px 10px rgba(79,70,229,0.25)',
          }}
        />
      </div>
    </div>
  );
}
