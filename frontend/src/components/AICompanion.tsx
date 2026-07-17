import { useState, useEffect, useRef } from 'react';
import { Input, Button, Spin, Tag, message } from 'antd';
import { SendOutlined, ThunderboltOutlined, BulbOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Sparkles, ChevronUp, ChevronDown } from 'lucide-react';

interface Props {
  activeStep: any;
  stepIndex: number;
  profile: any;
  onStartChallenge: () => void;
}

interface ChatMsg { role: 'user' | 'ai'; content: string; }

const HISTORY_KEY = 'ai_companion_history';
const MAX_HISTORY = 10;

function loadHistory(): ChatMsg[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}
function saveHistory(msgs: ChatMsg[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(msgs.slice(-MAX_HISTORY)));
}

function buildContext(step: any, profile: any) {
  return {
    currentStage: {
      title: step?.title || '',
      keywords: step?.keywords || [],
      checkpoint: step?.checkpoint || '',
      score: step?.score ?? '未挑战',
    },
    portrait: {
      cognitive_style: profile?.cognitive_style || '',
      learning_pace: profile?.learning_pace || '',
      weak_point_pref: profile?.weak_point_pref || '',
    },
  };
}

export default function AICompanion({ activeStep, stepIndex, profile, onStartChallenge }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(loadHistory);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const step = activeStep;
  const hasActive = step && step.status !== 'completed';

  // 自动滚动到底部
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streaming]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: ChatMsg = { role: 'user', content: text };
    const updated = [...messages, userMsg];
    setMessages(updated);
    saveHistory(updated);
    setInput('');
    setLoading(true);
    setStreaming('');

    try {
      const token = localStorage.getItem('token');
      const ctx = buildContext(step, profile);
      const resp = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: text, context: ctx }),
      });
      if (!resp.ok) throw new Error('request failed');
      const reader = resp.body?.getReader();
      if (!reader) throw new Error('no reader');
      const dec = new TextDecoder();
      let buf = '';
      let full = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n'); buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const ev = JSON.parse(line.slice(6));
            if (ev.type === 'chunk') { full += ev.content; setStreaming(full); }
            else if (ev.type === 'done') { full = ev.full || full; }
            else if (ev.type === 'error') { message.error('AI回复失败'); }
          } catch {}
        }
      }
      const aiMsg: ChatMsg = { role: 'ai', content: full || '抱歉，我暂时无法回答。' };
      const final = [...updated, aiMsg];
      setMessages(final);
      saveHistory(final);
    } catch { message.error('请求失败'); }
    setLoading(false);
    setStreaming('');
  };

  const quickActions = [
    { icon: <BulbOutlined />, label: '讲解一下', prompt: `请帮我讲解「${step?.title || '当前关卡'}」的核心概念` },
    { icon: <QuestionCircleOutlined />, label: '出个类似题', prompt: `请针对「${step?.title || '当前关卡'}」的知识点出一道类似题` },
    { icon: <ThunderboltOutlined />, label: '易错点提醒', prompt: `「${step?.title || '当前关卡'}」有哪些常见易错点？` },
  ];

  const placeholder = hasActive
    ? `关于「${(step?.title || '').slice(0, 12)}」有什么想问的？`
    : '选择关卡后开始伴学';

  return (
    <div style={{
      border: '1px solid #f0edf8', borderRadius: 14, overflow: 'hidden',
      background: '#fff', display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '14px 18px', borderBottom: '1px solid #f5f4f1',
        cursor: 'pointer',
      }} onClick={() => setCollapsed(!collapsed)}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(108,92,231,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={14} color="#6c5ce7" />
          </div>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e' }}>AI 伴学</span>
          {hasActive && (
            <Tag style={{ fontSize: 10, borderRadius: 6, background: '#f6ffed', border: '1px solid #b7eb8f', color: '#389e0d', margin: 0, lineHeight: '18px' }}>
              第{stepIndex + 1}关
            </Tag>
          )}
        </div>
        <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: '#9d9ab0' }}>
          {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* Current level status */}
          {hasActive ? (
            <div style={{ padding: '12px 18px', background: '#faf9f7', borderBottom: '1px solid #f5f4f1', fontSize: 12, color: '#6b6880' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>当前关卡</span>
                <span style={{ fontWeight: 500, color: '#1e1b2e' }}>{step.title?.slice(0, 20)}</span>
              </div>
              {step.score != null && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>上次得分</span>
                  <span style={{ color: step.score >= 70 ? '#389e0d' : '#d46b08', fontWeight: 500 }}>{step.score}分</span>
                </div>
              )}
              {step.status === 'in_progress' && (
                <div style={{ marginTop: 6, padding: '6px 10px', background: '#fff7e6', borderRadius: 6, fontSize: 11, color: '#c77800' }}>
                  你上次卡在这一关，需要我帮你梳理一下吗？
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: '16px 18px', background: '#faf9f7', borderBottom: '1px solid #f5f4f1', fontSize: 12, color: '#9d9ab0', textAlign: 'center' }}>
              当前无活跃关卡，请选择关卡开始挑战
            </div>
          )}

          {/* Chat messages — 固定高度，内容溢出自动滚动 */}
          <div style={{ height: 260, overflowY: 'auto', padding: '12px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.length === 0 && !streaming && (
              <div style={{ textAlign: 'center', fontSize: 12, color: '#9d9ab0', padding: '20px 0' }}>
                问我任何关于当前关卡的问题
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} style={{
                display: 'flex', flexDirection: 'column',
                alignItems: m.role === 'user' ? 'flex-end' : 'flex-start',
              }}>
                <div style={{
                  maxWidth: '85%', padding: '8px 12px', borderRadius: 10,
                  background: m.role === 'user' ? 'rgba(108,92,231,0.08)' : '#f5f4f1',
                  color: m.role === 'user' ? '#5b5bd6' : '#2d2a3e',
                  fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                }}>
                  {m.content}
                </div>
              </div>
            ))}
            {streaming && (
              <div style={{ alignSelf: 'flex-start', maxWidth: '85%', padding: '8px 12px', borderRadius: 10, background: '#f5f4f1', fontSize: 12, lineHeight: 1.6, color: '#2d2a3e' }}>
                {streaming}<span style={{ animation: 'blink 1s step-end infinite', color: '#6c5ce7' }}>|</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick actions */}
          <div style={{ display: 'flex', gap: 6, padding: '10px 18px', flexWrap: 'wrap', borderTop: '1px solid #f5f4f1' }}>
            {quickActions.map(a => (
              <button key={a.label}
                onClick={() => sendMessage(a.prompt)}
                disabled={loading}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px', borderRadius: 16,
                  border: '1px solid #e0dce8', background: '#fff',
                  color: '#6b6880', fontSize: 11, fontWeight: 500,
                  cursor: 'pointer', fontFamily: 'inherit',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#6c5ce7'; e.currentTarget.style.color = '#6c5ce7'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#e0dce8'; e.currentTarget.style.color = '#6b6880'; }}>
                {a.icon}{a.label}
              </button>
            ))}
            {hasActive && (
              <button
                onClick={onStartChallenge}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px', borderRadius: 16,
                  border: 'none', background: '#6c5ce7', color: '#fff',
                  fontSize: 11, fontWeight: 600, cursor: 'pointer',
                  fontFamily: 'inherit', marginLeft: 'auto',
                }}>
                <ThunderboltOutlined />开始闯关
              </button>
            )}
          </div>

          {/* Input */}
          <div style={{ display: 'flex', gap: 8, padding: '10px 18px 14px', borderTop: '1px solid #f5f4f1' }}>
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              onPressEnter={() => sendMessage(input)}
              placeholder={placeholder}
              disabled={loading}
              style={{ flex: 1, borderRadius: 20, fontSize: 12, background: '#faf9f7', border: '1px solid #f0edf8' }}
            />
            <Button
              type="primary" shape="circle" size="small"
              icon={<SendOutlined />}
              onClick={() => sendMessage(input)}
              loading={loading}
              style={{ background: '#6c5ce7', border: 'none', flexShrink: 0 }}
            />
          </div>

        </>
      )}
      <style>{`@keyframes blink{0%,100%{opacity:1}50%{opacity:0}}`}</style>
    </div>
  );
}
