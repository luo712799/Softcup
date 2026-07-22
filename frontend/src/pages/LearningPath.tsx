import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Typography, Steps, Button, Progress, Spin, Empty, Tag, message, Modal, Radio, Space, Result } from 'antd';
import {
  NodeIndexOutlined, ReloadOutlined, CheckCircleOutlined, PlayCircleOutlined, ClockCircleOutlined,
  ThunderboltOutlined, ArrowRightOutlined, BulbOutlined, TrophyOutlined,
  FireOutlined, ToolOutlined, RobotOutlined,
} from '@ant-design/icons';
import { FileText, HelpCircle, Network, Code2, Video, Sparkles, Zap } from 'lucide-react';
import AICompanion from '../components/AICompanion';
import ShapeGrid from '../components/ShapeGrid';
import { pathAPI } from '../services/path';
import { animStyle } from '../utils/animations';

const { Title, Text } = Typography;

interface Question { question: string; options: string[]; answer: number; explanation: string; knowledge_point?: string; }
interface StepData { title: string; keywords?: string[]; reason?: string; checkpoint?: string; estimated_minutes?: number; status: string; score?: number; correct?: number; total?: number; is_patch?: boolean; type?: string; attempt_count?: number; }
interface RecResource { id: number; resource_type: string; title: string; content: string; difficulty: string; knowledge_points: string[]; relevance_score: number; }

const TYPE_ICON = { doc: FileText, quiz: HelpCircle, mindmap: Network, code: Code2, video: Video } as const;
const TYPE_LABEL: Record<string, string> = { doc: '学习文档', quiz: '练习题', mindmap: '思维导图', code: '代码案例', video: '教学视频' };
const TYPE_COLOR: Record<string, string> = { doc: '#6c5ce7', quiz: '#ea580c', mindmap: '#7c3aed', code: '#0891b2', video: '#dc2626' };
const TYPE_META = (r: RecResource): string => {
  if (r.resource_type === 'doc') return '阅读文档';
  if (r.resource_type === 'quiz') return '练习题目';
  if (r.resource_type === 'mindmap') return '交互式图谱';
  if (r.resource_type === 'code') return '可运行代码';
  if (r.resource_type === 'video') return 'B站教学视频';
  return '学习资源';
};

export default function LearningPath() {
  const navigate = useNavigate();
  const [path, setPath] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(-1);

  const [recResources, setRecResources] = useState<RecResource[]>([]);
  const [recLoading, setRecLoading] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [genMsg, setGenMsg] = useState('');
  const [genPct, setGenPct] = useState(0);
  const [profile, setProfile] = useState<any>(null);

  const [challengeOpen, setChallengeOpen] = useState(false);
  const [challengeStep, setChallengeStep] = useState<number>(-1);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeSubmitting, setChallengeSubmitting] = useState(false);
  const [challengeResult, setChallengeResult] = useState<any>(null);
  const [isRetry, setIsRetry] = useState(false);
  const [attemptNum, setAttemptNum] = useState(1);
  const [companionKey, setCompanionKey] = useState(0);

  // 恢复上次选中的步骤（从资源页返回时保持状态）
  useEffect(() => {
    const saved = sessionStorage.getItem('learningPathActiveStep');
    if (saved != null) {
      const idx = parseInt(saved, 10);
      if (!isNaN(idx) && idx >= 0) {
        setActiveStep(idx);
        loadRecommendations(idx);
      }
    }
    setMounted(true);
    loadPath();
    // 加载画像
    const token = localStorage.getItem('token');
    fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(d => { if (d.code === 200) setProfile(d.data); }).catch(() => {});
  }, []);

  // 步骤变化时持久化（用于从资源页返回后恢复）
  useEffect(() => {
    if (activeStep >= 0) {
      sessionStorage.setItem('learningPathActiveStep', String(activeStep));
    }
  }, [activeStep]);

  const loadPath = async () => {
    setLoading(true);
    try { const res = await pathAPI.get(); setPath(res.data.data || null); } catch {}
    finally { setLoading(false); }
  };

  const isProfileEmpty = () => {
    if (!profile) return true;
    const fields = ['knowledge_base', 'cognitive_style', 'weak_point_pref', 'learning_goal', 'learning_pace', 'major_background'];
    return fields.every(f => !profile[f] || (typeof profile[f] === 'object' && Object.keys(profile[f]).length === 0));
  };

  const handleGenerate = async () => {
    if (isProfileEmpty()) { message.warning('请先在「对话画像构建」中构建你的学习画像'); return; }
    setGenerating(true);
    try {
      const res = await pathAPI.generate();
      if (res.data.code !== 200) { message.warning(res.data.message || '生成失败'); return; }
      setPath(res.data.data);
      // 清空 AI 伴学历史对话
      localStorage.removeItem('ai_companion_history');
      setCompanionKey(k => k + 1);
      setRecResources([]);
      setActiveStep(-1);
      sessionStorage.removeItem('learningPathActiveStep');
      message.success('学习路径生成成功');
    }
    catch { message.error('生成失败'); }
    finally { setGenerating(false); }
  };

  const handleStepClick = useCallback((stepIndex: number) => {
    setActiveStep(stepIndex);
    loadRecommendations(stepIndex);
  }, []);

  const loadRecommendations = async (stepIndex: number) => {
    setRecLoading(true);
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch(`/api/path/step/${stepIndex}/recommendations`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await resp.json();
      setRecResources(data.code === 200 ? (data.data?.resources || []) : []);
    } catch { setRecResources([]); }
    finally { setRecLoading(false); }
  };

  const generateResources = async (stepIndex: number) => {
    setGenLoading(true); setGenPct(0); setGenMsg('正在启动...');
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch(`/api/path/step/${stepIndex}/generate-resources`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) { message.error('生成失败，请重新生成学习路径再试'); setGenLoading(false); return; }
      const reader = resp.body?.getReader(); if (!reader) { setGenLoading(false); return; }
      const dec = new TextDecoder(); let buf = '';
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n'); buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const ev = JSON.parse(line.slice(6));
            if (ev.type === 'progress') { setGenPct(ev.pct || 0); setGenMsg(ev.message || ''); }
            else if (ev.type === 'result') { setGenPct(100); setGenMsg('生成完成'); await loadRecommendations(stepIndex); setGenLoading(false); message.success(ev.message || '已生成'); return; }
            else if (ev.type === 'warning') { message.warning(ev.message); }
          } catch {}
        }
      }
    } catch { message.error('网络错误'); }
    await loadRecommendations(stepIndex); setGenLoading(false);
  };

  const isStepUnlocked = (idx: number): boolean => {
    const step = steps[idx];
    if (!step || step.is_patch) return true; // 补习步骤始终可挑战
    if (idx === 0) return true; // 第一关始终可挑战
    // 检查前一个原始关卡是否已完成（满分）
    for (let j = idx - 1; j >= 0; j--) {
      if (!steps[j].is_patch) {
        return steps[j].status === 'completed';
      }
    }
    return true;
  };

  const openChallenge = async (stepIndex: number) => {
    if (!isStepUnlocked(stepIndex)) {
      message.warning('请先满分通过上一关卡才能进入本关');
      return;
    }
    setChallengeStep(stepIndex); setAnswers([]); setChallengeResult(null); setIsRetry(false); setAttemptNum(1);
    setChallengeOpen(true); setChallengeLoading(true);
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch(`/api/path/step/${stepIndex}/challenge`, { headers: { Authorization: `Bearer ${token}` }, method: 'POST' });
      const data = await resp.json();
      if (data.data?.completed) { setChallengeResult({ score: data.data.score, passed: true, message: '该步骤已完成' }); }
      else { setQuestions(data.data?.questions || []); setIsRetry(data.data?.is_retry || false); setAttemptNum(data.data?.attempt_number || 1); }
    } catch { message.error('获取题目失败'); }
    finally { setChallengeLoading(false); }
  };

  const submitChallenge = async () => {
    if (answers.length < questions.length) { message.warning('请回答所有题目'); return; }
    setChallengeSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch(`/api/path/step/${challengeStep}/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ answers, questions }) });
      const data = await resp.json();
      setChallengeResult(data.data);
      loadPath(); loadRecommendations(challengeStep);
    } catch { message.error('提交失败'); }
    finally { setChallengeSubmitting(false); }
  };

  const closeChallenge = () => { setChallengeOpen(false); setQuestions([]); setAnswers([]); setChallengeResult(null); };

  const steps: StepData[] = path?.path?.steps || [];
  const totalSteps = steps.length;
  const completedCount = steps.filter((s: any) => s.status === 'completed').length;
  const inProgressCount = steps.filter((s: any) => s.status === 'in_progress').length;
  const patchCount = steps.filter((s: any) => s.is_patch).length;
  const currentProgress = path?.progress || 0;

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', position: 'relative' }}>
      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <ShapeGrid direction="diagonal" speed={0.3} squareSize={44} borderColor="rgba(108,92,231,0.07)" hoverFillColor="rgba(108,92,231,0.06)" shape="square" hoverTrailAmount={0} />
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
      {/* Header */}
      <div style={{ ...animStyle(mounted, 0), display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Title level={4} style={{ margin: 0, fontWeight: 700, color: '#1e1b2e' }}>
            <NodeIndexOutlined style={{ marginRight: 8, color: '#6c5ce7' }} />学习路径 · 闯关模式
          </Title>
          <Text style={{ color: '#59557a', fontSize: 14 }}>点击步骤查看配套资源，正确率 70% 自动通关，失败自动插入补习</Text>
        </div>
        <Button type="primary" icon={<ReloadOutlined />} onClick={handleGenerate} loading={generating} size="large"
          style={{ height: 44, borderRadius: 12, background: '#6c5ce7', border: 'none', fontWeight: 600 }}>
          {path ? '重新生成' : '生成路径'}
        </Button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 100 }}><Spin size="large" /><p style={{ marginTop: 16, color: '#59557a' }}>加载中...</p></div>
      ) : !steps.length ? (
        <Card variant="borderless" style={{ ...animStyle(mounted, 0.08), borderRadius: 14, border: '1px solid #f0edf8' }}>
          {isProfileEmpty() ? (
            <Empty description="请先构建学习画像" style={{ padding: 40 }}>
              <Text style={{ color: '#64748B', display: 'block', marginBottom: 16 }}>
                学习路径基于你的学习画像生成，请先在「对话画像构建」中完成画像构建
              </Text>
              <Button type="primary" onClick={() => navigate('/app/chat')}
                style={{ borderRadius: 8, background: '#4F46E5' }}>
                <RobotOutlined /> 前往构建画像
              </Button>
            </Empty>
          ) : (
            <Empty description="暂无学习路径" style={{ padding: 40 }}>
              <Button type="primary" onClick={handleGenerate} loading={generating} style={{ borderRadius: 8, background: '#6c5ce7' }}><ThunderboltOutlined /> 生成学习路径</Button>
            </Empty>
          )}
        </Card>
      ) : (
        <>
          {/* ── Progress：路线图里程碑 ── */}
          <div style={{ ...animStyle(mounted, 0.06), marginBottom: 24 }}>
            {/* Stats bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e' }}>学习进度</span>
              <div style={{ display: 'flex', gap: 16, fontSize: 13, color: '#6b6880' }}>
                <span>{completedCount}/{totalSteps} 站已到达</span>
                <span style={{ color: '#5b5bd6', fontWeight: 600 }}>{currentProgress}%</span>
              </div>
            </div>

            {/* Milestone track */}
            <div style={{ position: 'relative', padding: '0 8px' }}>
              {/* Connecting line */}
              <div style={{ position: 'absolute', left: 12, right: 12, top: 12, height: 2, background: '#e8e5f0', borderRadius: 1 }}>
                <div style={{ height: '100%', width: `${currentProgress}%`, background: 'linear-gradient(90deg,#5b5bd6,#8b8be6)', borderRadius: 1, transition: 'width 0.5s ease' }} />
              </div>
              {/* Nodes */}
              <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', marginBottom: 20 }}>
                {steps.map((step: any, i: number) => {
                  const isDone = step.status === 'completed';
                  const isCurrent = step.status === 'in_progress' || (!isDone && activeStep === i);
                  const isPatch = step.is_patch;
                  const isFuture = step.status !== 'completed' && step.status !== 'in_progress' && activeStep !== i;
                  const nodeColor = isPatch ? '#c77800' : isDone ? '#5b5bd6' : isCurrent ? '#5b5bd6' : '#d9d9d9';
                  const nodeBg = isPatch ? '#fef8f0' : isDone ? '#f3f0ff' : isCurrent ? '#fff' : '#fafafa';
                  const nodeBorder = isCurrent && !isDone ? `2px solid ${nodeColor}` : `2px solid ${nodeColor}`;

                  return (
                    <div key={i} style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center',
                      flex: '1 1 0', minWidth: 0, cursor: 'default',
                    }}>
                      {/* Node dot */}
                      <div style={{
                        width: isCurrent && !isDone ? 28 : 24,
                        height: isCurrent && !isDone ? 28 : 24,
                        borderRadius: isPatch ? 6 : '50%',
                        background: isDone ? nodeColor : isCurrent ? '#fff' : nodeBg,
                        border: nodeBorder,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.3s',
                        boxShadow: isCurrent && !isDone ? `0 0 0 4px ${nodeColor}20` : 'none',
                        animation: isCurrent && !isDone ? 'pulse-ring 2s ease-in-out infinite' : 'none',
                        position: 'relative',
                        transform: isPatch ? 'rotate(45deg)' : 'none',
                        marginBottom: 10,
                      }}>
                        {isDone && (
                          <CheckCircleOutlined style={{ color: '#fff', fontSize: 12, transform: isPatch ? 'rotate(-45deg)' : 'none' }} />
                        )}
                      </div>
                      {/* Label */}
                      <div style={{
                        fontSize: 11, fontWeight: isCurrent ? 600 : 400,
                        color: isCurrent ? '#1e1b2e' : isDone ? '#5b5bd6' : '#9d9ab0',
                        textAlign: 'center', lineHeight: 1.3,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        maxWidth: '100%',
                      }}>
                        {isPatch ? '补习' : step.title || `站${i + 1}`}
                      </div>
                      {/* Score / status */}
                      {isDone && step.score != null && (
                        <span style={{ fontSize: 10, color: '#9d9ab0', marginTop: 2 }}>{step.score}分</span>
                      )}
                      {isCurrent && !isDone && (
                        <span style={{ fontSize: 10, color: '#5b5bd6', marginTop: 2, fontWeight: 500 }}>当前站</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom info */}
            {inProgressCount > 0 || patchCount > 0 ? (
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#6b6880', paddingTop: 4, borderTop: '1px solid #f5f4f1' }}>
                {inProgressCount > 0 && <span>进行中 {inProgressCount} 站</span>}
                {patchCount > 0 && <span style={{ color: '#c77800' }}>补习 {patchCount} 站</span>}
                {steps[completedCount] && (
                  <span style={{ marginLeft: 'auto' }}>下一站：{steps[completedCount]?.title?.slice(0, 12)}</span>
                )}
              </div>
            ) : null}
          </div>

          {/* Two-column layout */}
          <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {/* LEFT: Steps Timeline — 主体 */}
            <div style={{ flex: '2 1 520px', minWidth: 380 }}>
              <Card variant="borderless" style={{ ...animStyle(mounted, 0.14), borderRadius: 14, border: '1px solid #f0edf8' }}>
                <style>{`.learning-path-steps .ant-steps-item { padding-bottom: 28px !important; } .learning-path-steps .ant-steps-item:last-child { padding-bottom: 0 !important; }`}</style>
                <div className="learning-path-steps">
                <Steps direction="vertical" current={completedCount}
                  items={steps.map((step: any, i: number) => ({
                    title: (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '2px 0' }}>
                        <Text strong style={{ color: step.status === 'completed' ? '#52c41a' : '#1e1b2e', fontSize: 15 }}>
                          {step.title || `步骤 ${i + 1}`}
                        </Text>
                        {step.is_patch && (
                          <Tag style={{ borderRadius: 6, background: '#fff7e6', border: '1px solid #f59e0b30', color: '#d46b08', fontWeight: 600, fontSize: 12 }}>
                            <FireOutlined /> 补习
                          </Tag>
                        )}
                        {step.status === 'completed' ? (
                          <Tag style={{ borderRadius: 6, background: '#f6ffed', border: '1px solid #52c41a30', color: '#389e0d', fontWeight: 500, fontSize: 12 }}>
                            <CheckCircleOutlined /> 满分通关{step.score != null ? ` ${step.score}分` : ''}
                          </Tag>
                        ) : step.status === 'reinforcement' ? (
                          <Tag style={{ borderRadius: 6, background: '#fff7e6', border: '1px solid #fa8c1630', color: '#d46b08', fontWeight: 500, fontSize: 12 }}>
                            <FireOutlined /> 需补习{step.score != null ? ` ${step.score}分` : ''}
                          </Tag>
                        ) : step.status === 'in_progress' ? (
                          <Tag style={{ borderRadius: 6, background: '#e6f7ff', border: '1px solid #1890ff30', color: '#1890ff', fontWeight: 500, fontSize: 12 }}>
                            <PlayCircleOutlined /> 进行中{step.score != null ? ` ${step.score}分` : ''}
                          </Tag>
                        ) : null}
                        {isRetry && activeStep === i && (
                          <Tag color="orange" style={{ borderRadius: 6, fontSize: 11 }}>错题变体</Tag>
                        )}
                        {/* 配套资源 */}
                        <span
                          onClick={(e) => { e.stopPropagation(); handleStepClick(i); }}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            height: 26, padding: '0 10px', borderRadius: 6,
                            fontSize: 12, cursor: 'pointer',
                            color: activeStep === i ? '#5b5bd6' : '#6b6880',
                            background: activeStep === i ? 'rgba(91,91,214,0.06)' : 'transparent',
                            fontWeight: 500,
                            transition: 'all 0.15s',
                            fontFamily: 'inherit',
                            border: 'none',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(91,91,214,0.06)'; e.currentTarget.style.color = '#5b5bd6'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = activeStep === i ? 'rgba(91,91,214,0.06)' : 'transparent'; e.currentTarget.style.color = activeStep === i ? '#5b5bd6' : '#6b6880'; }}>
                          <Sparkles size={12} />配套资源
                        </span>
                        {step.status !== 'completed' && isStepUnlocked(i) && (
                          <span
                            onClick={(e) => { e.stopPropagation(); openChallenge(i); }}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              height: 26, padding: '0 10px', borderRadius: 6,
                              fontSize: 12, cursor: 'pointer',
                              color: '#6b6880',
                              background: 'transparent',
                              fontWeight: 500,
                              transition: 'all 0.15s',
                              fontFamily: 'inherit',
                              border: 'none',
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(91,91,214,0.06)'; e.currentTarget.style.color = '#5b5bd6'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#6b6880'; }}>
                            <ThunderboltOutlined />开始闯关
                          </span>
                        )}
                      </div>
                    ),
                    description: (
                      <div style={{ marginTop: 6 }}>
                        {step.reason && <Text style={{ color: '#4a4760', fontSize: 13, display: 'block', lineHeight: 1.7 }}><BulbOutlined style={{ marginRight: 4, color: '#f59e0b' }} />{step.reason}</Text>}
                        <div style={{ display: 'flex', gap: 12, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          {step.estimated_minutes && <Text style={{ fontSize: 12, color: '#59557a' }}><ClockCircleOutlined /> 预计 {step.estimated_minutes} 分钟</Text>}
                          {step.checkpoint && <Tag color="blue" style={{ borderRadius: 6, fontSize: 11 }}>{step.checkpoint}</Tag>}
                          {step.keywords?.slice(0, 3).map((kw: string) => (
                            <Tag key={kw} style={{ borderRadius: 4, fontSize: 10, background: '#f9f7ff', border: '1px solid #e8e5f0', color: '#6c5ce7' }}>{kw}</Tag>
                          ))}
                        </div>
                      </div>
                    ),
                    icon: step.is_patch ? <ToolOutlined style={{ color: '#d46b08', fontSize: 20 }} />
                      : step.status === 'completed' ? <CheckCircleOutlined style={{ color: '#389e0d', fontSize: 20 }} />
                      : step.status === 'reinforcement' ? <FireOutlined style={{ color: '#ea580c', fontSize: 20 }} />
                      : step.status === 'in_progress' ? <PlayCircleOutlined style={{ color: '#1890ff', fontSize: 20 }} />
                      : <ClockCircleOutlined style={{ color: '#d9d9d9', fontSize: 20 }} />,
                  }))}
                />
                </div>
              </Card>
            </div>

            {/* RIGHT: Resource panel + AI伴学 */}
            <div style={{ flex: '1 1 360px', maxWidth: 440, minWidth: 300 }}>
              <div style={{ position: 'sticky', top: 80 }}>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: activeStep >= 0 ? 8 : 0 }}>
                    <div style={{ width: 3, height: 16, borderRadius: 2, background: '#6c5ce7' }} />
                    <Text strong style={{ fontSize: 15, color: '#1e1b2e' }}>
                      {activeStep >= 0 ? `第 ${activeStep + 1} 关 · 配套资源` : '配套资源'}
                    </Text>
                  </div>
                  {activeStep >= 0 && steps[activeStep]?.keywords?.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', paddingLeft: 11 }}>
                      {steps[activeStep].keywords.slice(0, 4).map((kw: string) => (
                        <span key={kw} style={{ fontSize: 10, color: '#9d9ab0', background: '#f5f4f1', padding: '2px 8px', borderRadius: 8 }}>{kw}</span>
                      ))}
                    </div>
                  )}
                </div>

                {activeStep < 0 ? (
                  <div style={{ textAlign: 'center', padding: '48px 20px', background: '#fff', borderRadius: 14, border: '1px solid #f0edf8' }}>
                    <Sparkles size={28} color="#c4b5fd" style={{ marginBottom: 10 }} />
                    <p style={{ fontSize: 13, fontWeight: 500, color: '#1e1b2e', margin: '0 0 4px' }}>选择左侧步骤</p>
                    <p style={{ fontSize: 12, color: '#9d9ab0', margin: 0 }}>查看该关卡配套学习资源</p>
                  </div>
                ) : recLoading || genLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[1, 2, 3].map(i => (
                      <div key={i} style={{ background: '#fff', borderRadius: 12, padding: 16, border: '1px solid #f0edf8', animation: 'pulse 1.8s ease-in-out infinite', opacity: 0.5 }}>
                        <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
                          <div style={{ width: 28, height: 28, borderRadius: 7, background: '#e8e5f0' }} />
                          <div style={{ flex: 1 }}>
                            <div style={{ height: 12, width: '70%', background: '#e8e5f0', borderRadius: 3, marginBottom: 6 }} />
                            <div style={{ height: 8, width: '40%', background: '#f5f4f1', borderRadius: 3 }} />
                          </div>
                        </div>
                        <div style={{ height: 8, width: '90%', background: '#f5f4f1', borderRadius: 3, marginBottom: 4 }} />
                        <div style={{ height: 8, width: '60%', background: '#f5f4f1', borderRadius: 3 }} />
                      </div>
                    ))}
                    {genLoading && <Progress percent={genPct} size="small" strokeColor="#6c5ce7" trailColor="#f0edf8" />}
                  </div>
                ) : recResources.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '32px 24px', background: '#fff', borderRadius: 14, border: '1px solid #f0edf8' }}>
                    <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(108,92,231,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                      <Zap size={20} color="#6c5ce7" />
                    </div>
                    <p style={{ fontSize: 13, fontWeight: 500, color: '#1e1b2e', margin: '0 0 6px' }}>暂无配套资源</p>
                    <p style={{ fontSize: 12, color: '#9d9ab0', margin: '0 0 18px', lineHeight: 1.6 }}>根据步骤关键词自动生成<br />文档与练习题</p>
                    <Button type="primary" icon={<ThunderboltOutlined />}
                      loading={genLoading}
                      onClick={() => generateResources(activeStep)}
                      style={{
                        borderRadius: 22, height: 38, fontSize: 13, fontWeight: 600, padding: '0 22px',
                        background: '#6c5ce7', border: 'none',
                      }}>
                      一键生成配套资源
                    </Button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto', paddingRight: 2 }}>
                    {recResources.map((r) => {
                      const iconColor = TYPE_COLOR[r.resource_type] || '#6c5ce7';
                      const IconComp = TYPE_ICON[r.resource_type] || FileText;
                      return (
                        <div key={r.id} onClick={() => navigate(`/app/resources/${r.id}`)}
                          style={{
                            padding: '16px', borderRadius: 12, cursor: 'pointer',
                            background: '#fff', border: '1px solid #f0edf8',
                            borderLeft: `3px solid ${iconColor}`,
                            transition: 'all 0.2s',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.05)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                            <div style={{ width: 26, height: 26, borderRadius: 7, background: `${iconColor}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <IconComp size={13} color={iconColor} />
                            </div>
                            <span style={{ fontSize: 11, fontWeight: 500, color: iconColor }}>{TYPE_LABEL[r.resource_type]}</span>
                            <span style={{ fontSize: 10, color: '#9d9ab0', background: '#f5f4f1', padding: '1px 7px', borderRadius: 6, marginLeft: 'auto' }}>{r.difficulty}</span>
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#1e1b2e', lineHeight: 1.4, marginBottom: 6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.title}</div>
                          <div style={{ fontSize: 11, color: '#6b6880', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 6 }}>
                            {(r.content || '').replace(/[#*`\n\r]/g, ' ').slice(0, 80)}
                          </div>
                          <div style={{ fontSize: 10, color: '#9d9ab0', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ width: 4, height: 4, borderRadius: '50%', background: iconColor, opacity: 0.4 }} />
                            {TYPE_META(r)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {/* ── AI 伴学模块 ── */}
                <div style={{ marginTop: 14 }}>
                  <AICompanion
                    key={companionKey}
                    activeStep={activeStep >= 0 ? steps[activeStep] : null}
                    stepIndex={activeStep}
                    profile={profile}
                    onStartChallenge={() => { if (activeStep >= 0) openChallenge(activeStep); }}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Challenge modal */}
      <Modal title={null} open={challengeOpen} onCancel={closeChallenge} footer={null} width={660} centered destroyOnHidden styles={{ body: { padding: 0 } }}>
        <div style={{ padding: '28px 32px' }}>
          {challengeLoading ? (
            <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /><p style={{ marginTop: 12, fontSize: 13, color: '#59557a' }}>生成题目中{isRetry ? '（错题变体）' : ''}...</p></div>
          ) : challengeSubmitting ? (
            <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /><p style={{ marginTop: 12, fontSize: 13, color: '#59557a' }}>批改中...</p></div>
          ) : challengeResult ? (
            <Result
              status={challengeResult.passed ? 'success' : 'warning'}
              title={challengeResult.passed ? '闯关成功' : '继续加油'}
              subTitle={
                <div>
                  <p style={{ fontSize: 14, color: '#1e1b2e' }}>正确 {challengeResult.correct}/{challengeResult.total} · 正确率 <strong style={{ color: challengeResult.passed ? '#389e0d' : '#d46b08' }}>{challengeResult.score}%</strong></p>
                  <p style={{ fontSize: 13, color: '#59557a' }}>{challengeResult.message}</p>
                  {challengeResult.patch_inserted && (
                    <Tag color="orange" style={{ marginTop: 8, borderRadius: 6, fontSize: 12 }}>
                      <FireOutlined /> 已自动插入补习步骤
                    </Tag>
                  )}
                </div>
              }
              extra={[
                challengeResult.passed
                  ? <Button key="close" onClick={closeChallenge} style={{ borderRadius: 6, height: 36 }}>继续学习</Button>
                  : <Space key="actions"><Button onClick={closeChallenge} style={{ borderRadius: 6, height: 36 }}>稍后再试</Button><Button type="primary" onClick={() => { setChallengeResult(null); }} style={{ borderRadius: 6, height: 36, background: '#6c5ce7' }}>重新挑战</Button></Space>
              ]}
            />
          ) : (
            <>
              <div style={{ marginBottom: 20, textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 600, color: '#1e1b2e' }}>
                  第 {challengeStep + 1} 关
                  {isRetry && <span style={{ fontSize: 12, fontWeight: 400, color: '#d46b08', marginLeft: 8 }}>第 {attemptNum} 次挑战 · 错题变体</span>}
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: '#59557a' }}>{steps[challengeStep]?.title}</p>
              </div>
              <Progress percent={Math.round(answers.filter(a => a !== undefined).length / questions.length * 100)} strokeColor="#6c5ce7" trailColor="#f0edf8" size="small" style={{ marginBottom: 20 }} />
              {questions.map((q, qi) => (
                <div key={qi} style={{ marginBottom: 16, padding: '16px 20px', background: '#faf9f7', borderRadius: 10, border: '1px solid #f0edf8' }}>
                  <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 500, color: '#1e1b2e' }}>{qi + 1}. {q.question}</p>
                  <Radio.Group value={answers[qi]} onChange={(e) => { const a = [...answers]; a[qi] = e.target.value; setAnswers(a); }} style={{ width: '100%' }}>
                    <Space direction="vertical" style={{ width: '100%' }}>
                      {q.options.map((opt, oi) => (
                        <Radio key={oi} value={oi} style={{ padding: '6px 12px', background: answers[qi] === oi ? 'rgba(108,92,231,0.06)' : '#fff', borderRadius: 6, width: '100%', border: answers[qi] === oi ? '1px solid #6c5ce7' : '1px solid transparent', fontSize: 13 }}>
                          {opt}
                        </Radio>
                      ))}
                    </Space>
                  </Radio.Group>
                </div>
              ))}
              <Button type="primary" block size="large" onClick={submitChallenge}
                disabled={answers.filter(a => a !== undefined).length < questions.length}
                style={{ height: 44, borderRadius: 10, background: '#6c5ce7', border: 'none', fontWeight: 600, fontSize: 15 }}>
                提交 ({answers.filter(a => a !== undefined).length}/{questions.length})
              </Button>
            </>
          )}
        </div>
      </Modal>
      <style>{`@keyframes pulse{0%,100%{opacity:0.5}50%{opacity:0.8}} @keyframes pulse-ring{0%,100%{box-shadow:0 0 0 4px rgba(91,91,214,0.12)}50%{box-shadow:0 0 0 8px rgba(91,91,214,0.04)}}`}</style>
    </div>
    </div>
  );
}
