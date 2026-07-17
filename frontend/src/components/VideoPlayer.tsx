import { useState, useMemo, useRef, useEffect } from 'react';
import { Card, Button, Typography, Tag, Space, Progress, Empty } from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  StepForwardOutlined,
  StepBackwardOutlined,
  CustomerServiceOutlined,
  ClockCircleOutlined,
  ExportOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';

const { Title, Text } = Typography;

interface Slide {
  title: string;
  timestamp: string;
  imageDesc: string;
  narration: string;
}

export default function VideoPlayer({ content, videoUrl }: { content: string; videoUrl?: string }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const timerRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesisUtterance | null>(null);

  const slides: Slide[] = useMemo(() => {
    try {
      return parseScriptToSlides(content);
    } catch {
      return [];
    }
  }, [content]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const speak = (text: string) => {
    window.speechSynthesis?.cancel();
    if (!window.speechSynthesis) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 0.9;
    utter.pitch = 1.0;
    synthRef.current = utter;
    setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const goToSlide = (index: number) => {
    if (index < 0 || index >= slides.length) return;
    setCurrentSlide(index);
    if (isPlaying) {
      speak(slides[index].narration);
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
      // Pause
      setIsPlaying(false);
      if (timerRef.current) clearInterval(timerRef.current);
      window.speechSynthesis?.cancel();
      setIsSpeaking(false);
    } else {
      // Play
      setIsPlaying(true);
      speak(slides[currentSlide].narration);
      timerRef.current = setInterval(() => {
        setCurrentSlide((prev) => {
          const next = prev + 1;
          if (next >= slides.length) {
            setIsPlaying(false);
            if (timerRef.current) clearInterval(timerRef.current);
            return prev;
          }
          speak(slides[next].narration);
          return next;
        });
      }, 8000); // 8 seconds per slide
    }
  };

  // If we have a real video URL, show it prominently
  if (videoUrl) {
    return (
      <div>
        <Card
          variant="borderless"
          style={{
            borderRadius: 14,
            border: '1px solid #f0edf8',
            marginBottom: 20,
            overflow: 'hidden',
            background: 'linear-gradient(180deg, #0a0a1a 0%, #1a1a2e 100%)',
          }}
        >
          <div style={{ padding: '60px 40px', textAlign: 'center' }}>
            <div
              style={{
                width: 100,
                height: 100,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 24,
                boxShadow: '0 0 60px rgba(108,92,231,0.5)',
              }}
            >
              <CustomerServiceOutlined style={{ fontSize: 44, color: '#fff' }} />
            </div>
            <Title level={3} style={{ color: '#fff', marginBottom: 8 }}>🎬 数字人讲解视频已生成</Title>
            <Text style={{ color: '#c4b5fd', fontSize: 16, display: 'block', marginBottom: 32 }}>
              包含完整动画、语音合成和专业演播室效果
            </Text>
            <Button
              type="primary"
              size="large"
              icon={<ExportOutlined />}
              onClick={() => window.open(videoUrl, '_blank')}
              style={{
                height: 52,
                borderRadius: 14,
                background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
                border: 'none',
                boxShadow: '0 6px 30px rgba(108,92,231,0.35)',
                fontWeight: 600,
                fontSize: 18,
                padding: '0 40px',
              }}
            >
              在新窗口播放数字人视频
            </Button>
            {slides.length > 0 && (
              <Text style={{ color: '#8a86a3', display: 'block', marginTop: 16, fontSize: 13 }}>
                共 {slides.length} 幕 · 自动翻页 · AI语音讲解
              </Text>
            )}
          </div>
        </Card>
        {/* Still show the slideshow below */}
        <Card title={<span style={{ fontWeight: 600, color: '#1e1b2e' }}>📝 视频脚本预览</span>}
              variant="borderless" style={{ borderRadius: 14, border: '1px solid #f0edf8' }}>
          <div className="markdown-content" style={{ lineHeight: 1.9, fontSize: 14 }}>
            <ReactMarkdown>{content || '*暂无内容*'}</ReactMarkdown>
          </div>
        </Card>
      </div>
    );
  }

  if (slides.length === 0) {
    return (
      <Empty description="无法解析视频脚本">
        <div className="markdown-content" style={{ lineHeight: 1.9, fontSize: 15 }}>
          <ReactMarkdown>{content || '*暂无内容*'}</ReactMarkdown>
        </div>
      </Empty>
    );
  }

  const progress = Math.round(((currentSlide + 1) / slides.length) * 100);

  return (
    <div>
      {/* Video-like player */}
      <Card
        variant="borderless"
        style={{
          borderRadius: 14,
          border: '1px solid #f0edf8',
          marginBottom: 20,
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #0a0a1a 0%, #1a1a2e 60%, #16213e 100%)',
          color: '#fff',
        }}
      >
        {/* Screen area */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16/9',
            background: 'radial-gradient(ellipse at center, #1a1a3e 0%, #0a0a1a 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 60px',
            minHeight: 400,
          }}
        >
          {/* Digital human avatar placeholder */}
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 24,
              boxShadow: '0 0 40px rgba(108,92,231,0.4)',
              animation: isSpeaking ? 'avatarPulse 1.5s ease-in-out infinite' : 'none',
            }}
          >
            <CustomerServiceOutlined style={{ fontSize: 36, color: '#fff' }} />
          </div>

          {/* Slide content */}
          <Title level={3} style={{ color: '#fff', textAlign: 'center', marginBottom: 12, fontWeight: 600 }}>
            {slides[currentSlide].title}
          </Title>
          <Text
            style={{
              color: '#c4b5fd',
              textAlign: 'center',
              fontSize: 15,
              lineHeight: 1.8,
              maxWidth: 600,
            }}
          >
            {slides[currentSlide].narration.length > 200
              ? slides[currentSlide].narration.slice(0, 200) + '...'
              : slides[currentSlide].narration}
          </Text>

          {/* Timestamp badge */}
          <Tag
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              borderRadius: 20,
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#c4b5fd',
            }}
          >
            <ClockCircleOutlined style={{ marginRight: 4 }} />
            {slides[currentSlide].timestamp}
          </Tag>
        </div>

        {/* Controls */}
        <div style={{ padding: '16px 24px', background: 'rgba(0,0,0,0.3)' }}>
          {/* Progress */}
          <div style={{ marginBottom: 12 }}>
            <Progress
              percent={progress}
              strokeColor={{ '0%': '#6c5ce7', '100%': '#a29bfe' }}
              trailColor="rgba(255,255,255,0.1)"
              size={4}
              showInfo={false}
            />
            <Text style={{ color: '#8a86a3', fontSize: 12 }}>
              幻灯片 {currentSlide + 1} / {slides.length}
            </Text>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, alignItems: 'center' }}>
            <Button
              ghost
              icon={<StepBackwardOutlined />}
              onClick={() => goToSlide(currentSlide - 1)}
              disabled={currentSlide === 0}
              style={{ borderRadius: 20, color: '#c4b5fd', borderColor: 'rgba(255,255,255,0.2)' }}
            />
            <Button
              type="primary"
              icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={togglePlay}
              size="large"
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: isPlaying
                  ? 'linear-gradient(135deg, #ff4d4f, #ff7875)'
                  : 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
                border: 'none',
                boxShadow: '0 4px 20px rgba(108,92,231,0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
              }}
            />
            <Button
              ghost
              icon={<StepForwardOutlined />}
              onClick={() => goToSlide(currentSlide + 1)}
              disabled={currentSlide >= slides.length - 1 && !isPlaying}
              style={{ borderRadius: 20, color: '#c4b5fd', borderColor: 'rgba(255,255,255,0.2)' }}
            />
          </div>
        </div>
      </Card>

      {/* Slide list */}
      <Card
        title={<span style={{ fontWeight: 600, color: '#1e1b2e' }}>📝 完整脚本</span>}
        variant="borderless"
        style={{ borderRadius: 14, border: '1px solid #f0edf8' }}
      >
        <div className="markdown-content" style={{ lineHeight: 1.9, fontSize: 14 }}>
          <ReactMarkdown>{content || '*暂无内容*'}</ReactMarkdown>
        </div>
      </Card>

      <style>{`
        @keyframes avatarPulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 40px rgba(108,92,231,0.4); }
          50% { transform: scale(1.05); box-shadow: 0 0 60px rgba(108,92,231,0.6); }
        }
      `}</style>
    </div>
  );
}

/** Parse video script into slides */
function parseScriptToSlides(content: string): Slide[] {
  const slides: Slide[] = [];
  // Parse format: ## 画面N (timestamp) \n **画面描述**：... \n **旁白**：...
  const slideRegex = /##\s*画面(\d+)\s*(?:\(([^)]*)\))?\s*\n\s*\*\*画面描述\*\*[：:]\s*([^\n]*)\n\s*\*\*旁白\*\*[：:]\s*([^\n]*)/g;
  let match;
  while ((match = slideRegex.exec(content)) !== null) {
    slides.push({
      title: `第${match[1]}幕`,
      timestamp: match[2] || `0:${(slides.length * 30).toString().padStart(2, '0')}`,
      imageDesc: match[3].trim(),
      narration: match[4].trim(),
    });
  }

  // Fallback: if regex didn't match, split by headings
  if (slides.length === 0) {
    const sections = content.split(/\n(?=##\s)/);
    for (const section of sections) {
      const lines = section.split('\n');
      const title = lines[0]?.replace(/^##\s*/, '').trim() || '幻灯片';
      const timestamp = (title.match(/\(([^)]+)\)/) || [])[1] || '';
      const text = lines.slice(1).join('\n').trim();
      const narrationMatch = text.match(/\*\*旁白\*\*[：:]\s*([\s\S]*)/);
      const imageMatch = text.match(/\*\*画面描述\*\*[：:]\s*([^\n]*)/);
      slides.push({
        title: title.replace(/\s*\([^)]*\)/, ''),
        timestamp,
        imageDesc: imageMatch?.[1]?.trim() || '',
        narration: narrationMatch?.[1]?.trim() || text.slice(0, 200),
      });
    }
  }

  return slides;
}
