import { useRef, useEffect } from 'react';

interface Dim {
  key: string;
  label: string;
  score: number; // 0-100
  icon?: string;
}

interface Props {
  dimensions: Dim[];
  size?: number;
}

export default function MiniRadar({ dimensions, size = 170 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.35;
    const count = dimensions.length;
    const angleStep = (Math.PI * 2) / count;

    // Draw grid
    for (let level = 1; level <= 4; level++) {
      const r = (radius / 4) * level;
      ctx.beginPath();
      for (let i = 0; i <= count; i++) {
        const a = angleStep * i - Math.PI / 2;
        const x = cx + r * Math.cos(a);
        const y = cy + r * Math.sin(a);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = level === 4 ? '#e0dce8' : '#eeebf5';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Draw axes
    for (let i = 0; i < count; i++) {
      const a = angleStep * i - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + radius * Math.cos(a), cy + radius * Math.sin(a));
      ctx.strokeStyle = '#eeebf5';
      ctx.stroke();
    }

    // Draw data polygon
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = angleStep * i - Math.PI / 2;
      const r = (radius * Math.max(dimensions[i].score, 5)) / 100;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(108,92,231,0.15)';
    ctx.fill();
    ctx.strokeStyle = '#6c5ce7';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw dots at data points
    for (let i = 0; i < count; i++) {
      const a = angleStep * i - Math.PI / 2;
      const r = (radius * Math.max(dimensions[i].score, 5)) / 100;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#6c5ce7';
      ctx.fill();
    }

    // Draw labels
    ctx.fillStyle = '#59557a';
    ctx.font = '600 10px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < count; i++) {
      const a = angleStep * i - Math.PI / 2;
      const labelR = radius + 14;
      const x = cx + labelR * Math.cos(a);
      const y = cy + labelR * Math.sin(a);
      ctx.fillText(dimensions[i].label, x, y);
    }
  }, [dimensions, size]);

  return <canvas ref={canvasRef} />;
}
