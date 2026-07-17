import { useEffect, useRef } from 'react';

export default function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0;
    const mouse = { x: -999, y: -999 };

    interface Star {
      ox: number; oy: number; // original position
      x: number; y: number;   // current position
      r: number; a: number; s: number;
    }
    const stars: Star[] = [];

    const resize = () => {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
      stars.length = 0;
      for (let i = 0; i < 400; i++) {
        const ox = Math.random() * w;
        const oy = Math.random() * h;
        stars.push({
          ox, oy, x: ox, y: oy,
          r: Math.random() * 1.5 + 0.5,
          a: Math.random() * 0.7 + 0.1,
          s: Math.random() * 0.025 + 0.01,
        });
      }
    };
    window.addEventListener('resize', resize);
    resize();

    const handleMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const handleLeave = () => { mouse.x = -999; mouse.y = -999; };
    window.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseleave', handleLeave);

    let animId: number;
    const draw = () => {
      animId = requestAnimationFrame(draw);
      ctx.clearRect(0, 0, w, h);

      const mx = mouse.x, my = mouse.y;
      for (const s of stars) {
        // Twinkle
        s.a += s.s;
        if (s.a > 1 || s.a < 0.05) s.s *= -1;

        // Mouse attraction
        if (mx > 0 && my > 0) {
          const dx = mx - s.ox;
          const dy = my - s.oy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const pull = Math.max(0, 1 - dist / 400);
          s.x = s.ox + dx * pull * 0.3;
          s.y = s.oy + dy * pull * 0.3;
        } else {
          s.x += (s.ox - s.x) * 0.02;
          s.y += (s.oy - s.y) * 0.02;
        }

        // Draw core
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(210,190,255,${s.a})`;
        ctx.fill();
        // Glow
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(170,150,240,${s.a * 0.12})`;
        ctx.fill();
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  return <canvas ref={canvasRef} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }} />;
}
