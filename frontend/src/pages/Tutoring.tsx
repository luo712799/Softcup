import { useState, useRef, useEffect } from 'react';
import { flushSync } from 'react-dom';
import {
  Input, Button, Typography, Spin, Tag, Popover, message,
} from 'antd';
import {
  SendOutlined, RobotOutlined, UserOutlined,
  CameraOutlined, CloseOutlined, LikeOutlined, DislikeOutlined,
  EyeOutlined, ArrowDownOutlined, CodeOutlined, AlertOutlined,
  ThunderboltOutlined, FunctionOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import ChatSidebar from '../components/ChatSidebar';
import ShapeGrid from '../components/ShapeGrid';
import { useTutoringStore } from '../store/tutoringStore';

const { Text } = Typography;

const QUICK_QUESTIONS = [
  { text: '什么是卷积神经网络(CNN)？请举个例子', color: '#6c5ce7' },
  { text: '梯度下降的原理是什么？', color: '#1890ff' },
  { text: 'Python中列表和元组有什么区别？', color: '#722ed1' },
  { text: '什么是过拟合？如何防止过拟合？', color: '#f59e0b' },
  { text: 'Transformer的自注意力机制详解', color: '#52c41a' },
  { text: '激活函数ReLU和Sigmoid的对比', color: '#eb2f96' },
];

export default function Tutoring() {
  const {
    groups, activeSessionId, setGroups, setActiveSession,
    removeSession, addSessionToTop,
  } = useTutoringStore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [agentStatus, setAgentStatus] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [feedbackingIdx, setFeedbackingIdx] = useState<number | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(activeSessionId);
  const lastQuestionRef = useRef('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Load groups on mount
  useEffect(() => { loadGroups(); }, []);

  const loadGroups = async () => {
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch('/api/tutoring/history/groups', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await resp.json();
      if (json.code === 200 && json.data?.groups) {
        setGroups(json.data.groups);
      }
    } catch { /* ignore */ }
  };

  // Load messages when clicking a sidebar session
  useEffect(() => {
    if (activeSessionId && activeSessionId !== currentSessionId) {
      loadSessionMessages(activeSessionId);
      setCurrentSessionId(activeSessionId);
    }
  }, [activeSessionId]);

  const loadSessionMessages = async (sid: string) => {
    if (!sid) return;
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch(`/api/tutoring/history/${sid}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) { message.error('加载失败'); return; }
      const json = await resp.json();
      if (json.code === 200 && json.data?.messages?.length > 0) {
        setMessages(json.data.messages
          .filter((m: any) => m.content)
          .map((m: any) => ({
            role: m.role === 'agent' ? 'assistant' : 'user',
            content: m.content,
          })));
      } else {
        setMessages([]); // 空会话或无消息，显示欢迎页
      }
    } catch { message.error('网络错误'); }
  };

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // Session actions
  const handleNewSession = async () => {
    setMessages([]); setSelectedImage(null); setImagePreview(null);
    setCurrentSessionId(null); setActiveSession(null);
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch('/api/tutoring/session/new', {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      const json = await resp.json();
      if (json.code === 200 && json.data) {
        const s = { id: json.data.session_id, title: json.data.title, last_time: '刚刚', updated_at: new Date().toISOString(), created_at: new Date().toISOString() };
        setActiveSession(s.id); setCurrentSessionId(s.id); addSessionToTop(s);
      }
    } catch { /* ignore */ }
  };

  const handleSelectSession = (id: string) => {
    setActiveSession(id);
    setCurrentSessionId(id);
    setSelectedImage(null); setImagePreview(null);
    loadSessionMessages(id);
  };

  const handleDeleteSession = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/tutoring/session/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      removeSession(id);
      if (id === currentSessionId) {
        setMessages([]); setCurrentSessionId(null); setActiveSession(null);
      }
    } catch { message.error('删除失败'); }
  };

  // Image handling
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { message.error('图片不能超过5MB'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { message.error('仅支持 JPG/PNG/WebP'); return; }
    setSelectedImage(f); setImagePreview(URL.createObjectURL(f));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };
  const clearImage = () => { if (imagePreview) URL.revokeObjectURL(imagePreview); setSelectedImage(null); setImagePreview(null); };

  // SSE processing
  const processSSEStream = async (resp: Response) => {
    const reader = resp.body?.getReader(); if (!reader) throw new Error('No reader');
    const decoder = new TextDecoder(); let buffer = '';
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n'); buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const evt = JSON.parse(line.slice(6));
          switch (evt.type) {
            case 'session_id':
              if (evt.session_id && !currentSessionId) {
                setCurrentSessionId(evt.session_id); setActiveSession(evt.session_id);
                loadGroups();
                const sg = groups || [];
                if (!sg.some(g => (g.sessions || []).some(s => s.id === evt.session_id))) {
                  addSessionToTop({ id: evt.session_id, title: (lastQuestionRef.current || '新对话').slice(0, 15), last_time: '刚刚', updated_at: new Date().toISOString(), created_at: new Date().toISOString() });
                }
              }
              break;
            case 'agent_status': setAgentStatus(evt.status || ''); break;
            case 'chunk':
              setAgentStatus('');
              flushSync(() => {
                setMessages(prev => {
                  const u = [...prev]; const li = u.length - 1;
                  if (u[li]?.role === 'assistant') u[li] = { ...u[li], content: u[li].content + (evt.content || '') };
                  return u;
                });
              });
              break;
            case 'ocr_result': if (evt.status === 'failed') message.info('OCR未能识别图片文字'); break;
            case 'warning': message.warning(evt.message || '警告'); break;
            case 'error': message.error(evt.message || '错误'); break;
          }
        } catch { /* skip */ }
      }
    }
  };

  // Send question
  const sendQuestion = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    setInput(''); setSending(true); setAgentStatus('thinking');
    lastQuestionRef.current = text;

    const userContent = selectedImage ? `[图片] ${text || '请解答这道题'}` : text;
    setMessages(prev => [...prev, { role: 'user', content: userContent }, { role: 'assistant', content: '' }]);

    try {
      const token = localStorage.getItem('token');
      if (selectedImage) {
        const fd = new FormData(); fd.append('file', selectedImage); fd.append('text', text || '请解答');
        if (currentSessionId) fd.append('session_id', currentSessionId);
        clearImage();
        const resp = await fetch('/api/tutoring/ask_with_image', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
        if (!resp.ok) { setSending(false); setAgentStatus(''); return; }
        await processSSEStream(resp);
      } else {
        const resp = await fetch('/api/tutoring/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ question: text, session_id: currentSessionId || '' }),
        });
        if (!resp.ok) { setSending(false); setAgentStatus(''); return; }
        await processSSEStream(resp);
      }
    } catch (err: any) {
      message.error('网络错误');
      setMessages(prev => prev.filter(m => m.content !== ''));
    } finally { setSending(false); setAgentStatus(''); }
  };

  // Feedback
  const submitFeedback = async (idx: number, type: 'positive' | 'correction', content?: string) => {
    try {
      const token = localStorage.getItem('token');
      await fetch('/api/tutoring/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ feedback_type: type, feedback_content: content || '', context: JSON.stringify({ question: messages[idx - 1]?.content?.slice(0, 200) || '', answer: messages[idx]?.content?.slice(0, 500) || '' }) }),
      });
      message.success(type === 'positive' ? '感谢你的反馈！' : '感谢你的指正！');
    } catch { message.error('反馈提交失败'); }
    setFeedbackingIdx(null);
  };

  const renderFeedbackPopover = (idx: number) => (
    <div style={{ width: 260 }}>
      <Text style={{ fontSize: 12, color: '#6b7280', display: 'block', marginBottom: 8 }}>请告诉我们哪里需要改进：</Text>
      <Input.TextArea rows={3} placeholder="例如：公式错误、解释不清楚..." style={{ marginBottom: 10, fontSize: 12 }} id={`fb-${idx}`} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
        <Button size="small" onClick={() => setFeedbackingIdx(null)}>取消</Button>
        <Button size="small" type="primary" onClick={() => {
          const el = document.getElementById(`fb-${idx}`) as HTMLTextAreaElement;
          submitFeedback(idx, 'correction', el?.value || '');
        }}>提交</Button>
      </div>
    </div>
  );

  const showWelcome = messages.length === 0;

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <ShapeGrid direction="diagonal" speed={0.3} squareSize={44} borderColor="rgba(108,92,231,0.07)" hoverFillColor="rgba(108,92,231,0.06)" shape="square" hoverTrailAmount={0} />
      </div>
      {/* Main Chat */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#faf9f7', minWidth: 0, overflow: 'hidden' }}>
        {/* Messages / Welcome */}
        <div ref={messagesContainerRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 12px', minHeight: 0 }}>
          {showWelcome ? (
            <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
            <div style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              padding: '40px 20px', animation: 'fadeIn 0.4s ease',
            }}>
              <div style={{
                width: 80, height: 80, borderRadius: 24,
                background: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: 20, boxShadow: '0 8px 32px rgba(108,92,231,0.25)',
              }}>
                <img src="/ai-avatar.png" alt="AI" style={{ width: 52, height: 52, objectFit: 'contain' }} />
              </div>
              <Text style={{ color: '#1e1b2e', fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
                智能学习辅导
              </Text>
              <Text style={{ color: '#8c88a0', fontSize: 14, marginBottom: 32, textAlign: 'center' }}>
                选一个快速提问，或在输入框输入你的问题
              </Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', maxWidth: 640 }}>
                {QUICK_QUESTIONS.map((q, i) => (
                  <Tag key={i}
                    onClick={() => { sendQuestion(q.text); }}
                    style={{
                      cursor: 'pointer', padding: '10px 18px', borderRadius: 24,
                      border: `1px solid ${q.color}40`, background: `${q.color}08`,
                      color: q.color, fontWeight: 500, fontSize: 13.5,
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.background = `${q.color}18`;
                      (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.background = `${q.color}08`;
                      (e.currentTarget as HTMLElement).style.transform = '';
                    }}
                  >
                    {q.text}
                  </Tag>
                ))}
              </div>
            </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '24px 16px' }}>
            {messages.map((msg, i) => {
              const isUser = msg.role === 'user';
              return (
              <div key={i} style={{
                display: 'flex', flexDirection: isUser ? 'row-reverse' : 'row',
                alignItems: 'flex-start', gap: 10,
                maxWidth: '85%',
                ...(isUser ? { marginLeft: 'auto' } : {}),
                animation: 'msgSlideIn 0.3s ease',
              }}>
                {/* Avatar */}
                <div style={{
                  width: 32, height: 32, borderRadius: '50%',
                  background: isUser ? '#f0edf8' : '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                  border: isUser ? '1px solid #e8e5f0' : 'none',
                }}>
                  {isUser
                    ? <UserOutlined style={{ color: '#7c7a90', fontSize: 15 }} />
                    : <img src="/ai-avatar.png" alt="AI" style={{ width: 20, height: 20, objectFit: 'contain' }} />
                  }
                </div>
                {/* Bubble */}
                <div style={{
                  width: 'fit-content', maxWidth: '100%',
                  padding: '10px 16px',
                  borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: isUser ? 'linear-gradient(135deg, #6c5ce7, #7c6ef0)' : '#fff',
                  color: isUser ? '#fff' : '#1e1b2e',
                  boxShadow: isUser ? 'none' : '0 1px 2px rgba(0,0,0,0.04)',
                  border: isUser ? 'none' : '1px solid #f0edf8',
                }}>
                  {isUser ? (
                    <Text style={{ color: '#fff', whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: 13.5 }}>{msg.content}</Text>
                  ) : (
                    msg.content ? (
                      <div className="markdown-content" style={{ fontSize: 13.5, lineHeight: 1.75 }}>
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 0' }}>
                        {[0, 1, 2].map(d => <span key={d} style={{ width: 7, height: 7, borderRadius: '50%', background: '#6c5ce7', animation: `typingDot 1.4s ease ${d * 0.2}s infinite` }} />)}
                      </div>
                    )
                  )}
                  {/* Feedback on AI messages */}
                  {!isUser && msg.content && (
                    <div style={{ display: 'flex', gap: 10, marginTop: 8, paddingTop: 8, borderTop: '1px solid #f0edf8' }}>
                      <Popover trigger="click" content={<div style={{ textAlign: 'center', fontSize: 13 }}><Text style={{ display: 'block', marginBottom: 8 }}>这个回答对你有帮助吗？</Text></div>}
                        onOpenChange={v => { if (v) submitFeedback(i, 'positive'); }}>
                        <LikeOutlined style={{ color: '#8c88a0', fontSize: 14, cursor: 'pointer' }}
                          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#52c41a'; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = '#8c88a0'; }} />
                      </Popover>
                      <Popover trigger="click" content={renderFeedbackPopover(i)}
                        open={feedbackingIdx === i} onOpenChange={v => { setFeedbackingIdx(v ? i : null); }} placement="topRight">
                        <DislikeOutlined style={{ color: '#8c88a0', fontSize: 14, cursor: 'pointer' }}
                          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#ef4444'; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = '#8c88a0'; }} />
                      </Popover>
                    </div>
                  )}
                </div>
              </div>
            )})}
            </div>
          )}
          {agentStatus && (
            <div style={{
              padding: '8px 16px', background: '#fffbe6', borderRadius: 10,
              marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8,
              alignSelf: 'center', border: '1px solid #ffe58f',
            }}>
              <Spin size="small" />
              <Text style={{ color: '#ad6800', fontSize: 12 }}>
                {agentStatus === 'thinking' ? '正在思考...' : agentStatus === 'analyzing' ? '正在分析图片...' : agentStatus}
              </Text>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Image preview */}
        {imagePreview && (
          <div style={{ padding: '8px 24px 0 24px', display: 'flex', alignItems: 'center', gap: 10, background: '#fff' }}>
            <div style={{ position: 'relative' }}>
              <img src={imagePreview} alt="preview" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 10, border: '1px solid #e8e5f0' }} />
              <Button type="text" size="small" icon={<CloseOutlined />} onClick={clearImage}
                style={{ position: 'absolute', top: -6, right: -6, background: '#ef4444', color: '#fff', borderRadius: '50%', width: 20, height: 20, minWidth: 20, fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
            </div>
            <Text style={{ color: '#8c88a0', fontSize: 12 }}>{selectedImage?.name}</Text>
          </div>
        )}

        {/* Input bar — always shown */}
        <div style={{
          padding: '14px 24px 16px 24px', borderTop: '1px solid #e8e5f0',
          display: 'flex', gap: 10, alignItems: 'flex-end', background: '#fff',
          flexShrink: 0, width: '100%',
        }}>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={handleImageSelect} style={{ display: 'none' }} />
          <Button type="text" icon={<CameraOutlined style={{ fontSize: 20 }} />} onClick={() => fileInputRef.current?.click()}
            style={{ width: 42, height: 42, borderRadius: 12, background: '#f0edf8', color: '#6c5ce7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }} />
          <Input.TextArea value={input} onChange={e => setInput(e.target.value)}
            onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); sendQuestion(); } }}
            placeholder="输入你的学习问题..." autoSize={{ minRows: 1, maxRows: 4 }} disabled={sending}
            style={{ flex: 1, borderRadius: 12, background: '#faf9f7', border: '1px solid #e8e5f0', color: '#1e1b2e', fontSize: 13.5, padding: '10px 14px', resize: 'none' }} />
          <Button type="primary" icon={<SendOutlined />} onClick={() => sendQuestion()} loading={sending} disabled={!input.trim() && !selectedImage}
            style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #6c5ce7, #7c6ef0)', border: 'none', boxShadow: '0 4px 14px rgba(108,92,231,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }} />
        </div>
      </div>

      {/* Sidebar (right) */}
      <div style={{ position: 'relative', height: '100%', flexShrink: 0 }}>
        <ChatSidebar
          groups={groups}
          activeId={currentSessionId}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          onNewSession={handleNewSession}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
        />
      </div>

      <style>{`
        @keyframes fadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes msgSlideIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes typingDot { 0%,60%,100%{transform:translateY(0);opacity:0.3} 30%{transform:translateY(-6px);opacity:1} }
        .markdown-content pre { background:#f5f3f0 !important; border-radius:8px; padding:14px !important; overflow-x:auto; }
        .markdown-content code { background:#f0edf8; padding:2px 6px; border-radius:4px; font-size:0.9em; }
        .markdown-content pre code { background:transparent; padding:0; }
        .markdown-content table { border-collapse:collapse; width:100%; }
        .markdown-content th,.markdown-content td { border:1px solid #e8e5f0; padding:8px 12px; text-align:left; }
        .markdown-content th { background:#f5f3f0; }
        .markdown-content blockquote { border-left:3px solid #6c5ce7; padding-left:12px; color:#8c88a0; margin-left:0; }
        .katex { color:#1e1b2e !important; }
        .katex-display { overflow-x:auto; overflow-y:hidden; }
      `}</style>
    </div>
  );
}
