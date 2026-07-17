import { useState, useMemo } from 'react';
import { Card, Radio, Input, Button, Typography, Tag, Space, Progress, message, Result, Divider } from 'antd';
import { CheckOutlined, CloseOutlined, BulbOutlined, TrophyOutlined, SendOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import api from '../services/api';

const { Title, Text, Paragraph } = Typography;

interface QuizQuestion {
  type: 'choice' | 'fill' | 'programming' | 'case_analysis';
  difficulty: string;
  question: string;
  options?: string[];
  answer: string;
  explanation: string;
  knowledge_point: string;
  hint: string;
}

interface Props {
  content: string;
  resourceId: number;
  onScoreSaved?: (score: number, total: number) => void;
}

export default function QuizPlayer({ content, resourceId, onScoreSaved }: Props) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<{ correct: number; total: number } | null>(null);
  const [showExplanation, setShowExplanation] = useState<Record<number, boolean>>({});

  const questions: QuizQuestion[] = useMemo(() => {
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [content]);

  const handleAnswer = (index: number, value: string) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [index]: value }));
  };

  const handleSubmit = async () => {
    const correct = questions.filter((q, i) => {
      const userAns = (answers[i] || '').trim().toLowerCase();
      const correctAns = q.answer.trim().toLowerCase();
      return userAns === correctAns || userAns === correctAns.replace(/^[a-d][.、)\s]*/, '');
    }).length;
    const total = questions.length;
    setScore({ correct, total });
    setSubmitted(true);
    message.success(`答题完成！得分：${correct}/${total}`);

    // 保存到学习行为记录
    try {
      await api.post('/evaluation/track', null, {
        params: {
          behavior_type: 'complete_quiz',
          resource_id: resourceId,
          quiz_score: Math.round((correct / total) * 100),
        },
      });
    } catch (err) {
      console.error('Failed to save quiz score:', err);
    }

    if (onScoreSaved) onScoreSaved(correct, total);
  };

  const toggleExplanation = (index: number) => {
    setShowExplanation((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const wrongKws = questions.filter((q, i) => {
        const ua = (answers[i] || '').trim().toLowerCase();
        const ca = q.answer.trim().toLowerCase();
        return ua !== ca && ua !== ca.replace(/^[a-d][.、)\s]*/, '');
      }).map(q => q.knowledge_point).filter(Boolean);
      const token = localStorage.getItem('token');
      const resp = await fetch('/api/resources/quiz/append', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subject: questions[0]?.knowledge_point || '综合', wrong_keywords: wrongKws }),
      });
      const d = await resp.json();
      if (d.code === 200 && d.data?.content) {
        const parsed = JSON.parse(d.data.content);
        const newQuestions = Array.isArray(parsed) ? parsed : [];
        if (newQuestions.length > 0) {
          setQuestions(newQuestions);
          setAnswers({}); setSubmitted(false); setScore(null); setShowExplanation({});
          message.success(`已加载 ${newQuestions.length} 道新题`);
        }
      }
    } catch { message.error('刷新失败'); }
    setRefreshing(false);
  };

  if (questions.length === 0) {
    return (
      <Card variant="borderless" style={{ borderRadius: 14, border: '1px solid #f0edf8', textAlign: 'center', padding: 40 }}>
        <Text type="secondary">无法解析题目数据，请尝试重新生成</Text>
      </Card>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const progress = Math.round((answeredCount / questions.length) * 100);

  return (
    <div>
      {/* Progress bar (before submit) */}
      {!submitted && (
        <Card variant="borderless" style={{ borderRadius: 14, border: '1px solid #f0edf8', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text strong style={{ color: '#1e1b2e' }}>答题进度</Text>
            <Text style={{ color: '#6c5ce7', fontWeight: 600 }}>
              {answeredCount} / {questions.length} 题
            </Text>
          </div>
          <Progress percent={progress} strokeColor="#6c5ce7" trailColor="#f0edf8" />
        </Card>
      )}

      {/* Score result (after submit) */}
      {submitted && score && (
        <Card
          variant="borderless"
          style={{
            borderRadius: 14,
            border: '1px solid #f0edf8',
            marginBottom: 20,
            background: score.correct === score.total
              ? 'linear-gradient(135deg, #f6ffed, #e6ffe6)'
              : score.correct >= score.total / 2
              ? 'linear-gradient(135deg, #fffbe6, #fff7e6)'
              : 'linear-gradient(135deg, #fff2f0, #ffebe9)',
          }}
        >
          <Result
            icon={score.correct === score.total ? <TrophyOutlined style={{ color: '#52c41a' }} /> :
                  score.correct >= score.total / 2 ? <BulbOutlined style={{ color: '#f59e0b' }} /> : undefined}
            title={
              <Title level={4} style={{ color: '#1e1b2e' }}>
                得分：{score.correct} / {score.total}（{Math.round((score.correct / score.total) * 100)}%）
              </Title>
            }
            subTitle={
              score.correct === score.total ? '太棒了！全部正确！' :
              score.correct >= score.total / 2 ? '不错，继续加油！' :
              '需要多加练习，回顾知识点后再试一次'
            }
          />
        </Card>
      )}

      {/* Questions */}
      {questions.map((q, i) => {
        const userAns = answers[i] || '';
        const isCorrect = submitted && score
          ? (() => {
              const ua = userAns.trim().toLowerCase();
              const ca = q.answer.trim().toLowerCase();
              return ua === ca || ua === ca.replace(/^[a-d][.、)\s]*/, '');
            })()
          : null;

        return (
          <Card
            key={i}
            variant="borderless"
            style={{
              borderRadius: 14,
              border: submitted
                ? isCorrect ? '1px solid #b7eb8f' : '1px solid #ffccc7'
                : '1px solid #f0edf8',
              marginBottom: 16,
              boxShadow: '0 1px 3px rgba(108,92,231,0.04)',
              background: submitted
                ? isCorrect ? '#fcfff5' : '#fffbfb'
                : '#fff',
            }}
          >
            {/* Question header */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <Tag color={isCorrect === true ? 'success' : isCorrect === false ? 'error' : 'processing'}
                   style={{ borderRadius: 6, fontSize: 13, fontWeight: 600 }}>
                第{i + 1}题
              </Tag>
              <Tag style={{ borderRadius: 6, fontSize: 12 }}>{q.difficulty}</Tag>
              <Tag style={{ borderRadius: 6, fontSize: 12, background: '#f9f0ff', color: '#722ed1' }}>
                {q.type === 'choice' ? '选择题' : q.type === 'fill' ? '填空题' : q.type === 'programming' ? '编程题' : '案例分析'}
              </Tag>
              {submitted && (
                <Tag
                  color={isCorrect ? 'success' : 'error'}
                  icon={isCorrect ? <CheckOutlined /> : <CloseOutlined />}
                  style={{ borderRadius: 6, marginLeft: 'auto' }}
                >
                  {isCorrect ? '正确' : '错误'}
                </Tag>
              )}
            </div>

            {/* Question text */}
            <div className="markdown-content" style={{ marginBottom: 16, fontSize: 15, color: '#1e1b2e' }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {q.question}
              </ReactMarkdown>
            </div>

            {/* Answer area */}
            {q.type === 'choice' && q.options ? (
              <Radio.Group
                value={userAns}
                onChange={(e) => handleAnswer(i, e.target.value)}
                disabled={submitted}
                style={{ width: '100%' }}
              >
                <Space direction="vertical" style={{ width: '100%' }}>
                  {q.options.map((opt) => {
                    const optLetter = opt.charAt(0);
                    const isCorrectOpt = submitted && optLetter === q.answer;
                    const isWrongSelected = submitted && userAns === optLetter && optLetter !== q.answer;
                    return (
                      <Radio
                        key={opt}
                        value={optLetter}
                        style={{
                          padding: '12px 16px',
                          borderRadius: 10,
                          border: isCorrectOpt ? '1px solid #b7eb8f' : isWrongSelected ? '1px solid #ffccc7' : '1px solid #f0edf8',
                          background: isCorrectOpt ? '#f6ffed' : isWrongSelected ? '#fff2f0' : '#faf9f7',
                          width: '100%',
                          marginBottom: 4,
                          transition: 'all 0.2s',
                        }}
                      >
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{opt}</ReactMarkdown>
                        {isCorrectOpt && <CheckOutlined style={{ color: '#52c41a', marginLeft: 8 }} />}
                        {isWrongSelected && <CloseOutlined style={{ color: '#ff4d4f', marginLeft: 8 }} />}
                      </Radio>
                    );
                  })}
                </Space>
              </Radio.Group>
            ) : (
              <Input.TextArea
                value={userAns}
                onChange={(e) => handleAnswer(i, e.target.value)}
                disabled={submitted}
                placeholder={q.type === 'fill' ? '请输入你的答案...' : '请编写你的代码或分析...'}
                rows={q.type === 'programming' ? 8 : 3}
                style={{
                  borderRadius: 10,
                  border: submitted
                    ? isCorrect ? '1px solid #b7eb8f' : '1px solid #ffccc7'
                    : '1px solid #e8e5f0',
                  background: '#faf9f7',
                  fontSize: 14,
                }}
              />
            )}

            {/* Submit button (only on last question) */}
            {!submitted && i === questions.length - 1 && (
              <div style={{ marginTop: 20, textAlign: 'center' }}>
                <Button
                  type="primary"
                  size="large"
                  icon={<SendOutlined />}
                  onClick={handleSubmit}
                  disabled={answeredCount < questions.length}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #6c5ce7, #7c6ef0)',
                    border: 'none',
                    boxShadow: '0 4px 16px rgba(108,92,231,0.25)',
                    fontWeight: 600,
                    fontSize: 16,
                    padding: '0 48px',
                  }}
                >
                  提交答案
                </Button>
                {answeredCount < questions.length && (
                  <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
                    请完成所有题目后提交
                  </Text>
                )}
              </div>
            )}

            {/* Explanation (after submit) */}
            {submitted && (
              <div style={{ marginTop: 16 }}>
                <Button
                  type="link"
                  icon={<BulbOutlined />}
                  onClick={() => toggleExplanation(i)}
                  style={{ color: '#6c5ce7', padding: 0, fontWeight: 500 }}
                >
                  {showExplanation[i] ? '隐藏解析' : '查看解析'}
                </Button>
                {showExplanation[i] && (
                  <Card
                    size="small"
                    style={{
                      marginTop: 8,
                      borderRadius: 10,
                      background: '#f9f7ff',
                      border: '1px solid #d3adf7',
                    }}
                  >
                    <div className="markdown-content" style={{ fontSize: 14, lineHeight: 1.8 }}>
                      <ReactMarkdown>{q.explanation}</ReactMarkdown>
                    </div>
                  </Card>
                )}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
