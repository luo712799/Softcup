import { useEffect, useState, useCallback, useMemo } from 'react';

// ── S-curve mapping ──
export function sCurve(x: number): number {
  const t = x / 100;
  return Math.round(Math.min(100, 1 / (1 + Math.exp(-8 * (t - 0.45))) * 100));
}

// ── 6-dimension constants ──
export const DIM_KEYS = ['knowledge', 'cognitive', 'error', 'engagement', 'focus', 'goal'] as const;
export const DIM_LABELS: Record<string, string> = {
  knowledge: '知识掌握度', cognitive: '认知风格', error: '易错模式',
  engagement: '学习投入度', focus: '实时专注度', goal: '目标对齐度',
};
export const DIM_ANGLES = DIM_KEYS.map((_, i) => (Math.PI * 2 * i) / 6 - Math.PI / 2);
export const STAGE_LABELS = ['新手阶段', '理解阶段', '应用阶段', '精通阶段'];
export const STAGE_COLORS = ['#DC2626', '#F59E0B', '#3B82F6', '#16A34A'];
export const R = 102, C = 160;

export function getPts(scores: Record<string, number>, r: number) {
  return DIM_KEYS.map((k, i) => {
    const m = sCurve(Math.max(25, scores[k] || 25));
    const rr = (m / 100) * r;
    return { x: Math.cos(DIM_ANGLES[i]) * rr, y: Math.sin(DIM_ANGLES[i]) * rr, key: k };
  });
}

// ── Global focus tracker ──
let focusScore = 55, focusEvents = 0, lastActivity = Date.now();
if (typeof window !== 'undefined') {
  const bump = () => { focusEvents++; lastActivity = Date.now(); };
  window.addEventListener('mousemove', bump, { passive: true });
  window.addEventListener('keydown', bump, { passive: true });
  window.addEventListener('click', bump, { passive: true });
  setInterval(() => {
    const idle = (Date.now() - lastActivity) / 1000;
    focusScore = Math.max(10, Math.min(100, Math.round(
      idle < 5 ? 85 : idle < 15 ? 65 : idle < 30 ? 50 : idle < 60 ? 35 : 20
    )));
    const token = localStorage.getItem('token');
    if (token) fetch('/api/portrait/focus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ score: focusScore, events: focusEvents }),
    }).catch(() => {});
  }, 5000);
}

export function usePortraitData() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hIdx, setHIdx] = useState(-1);
  const [selDim, setSelDim] = useState('knowledge');
  const [hoveredDim, setHoveredDim] = useState<string | null>(null);
  const [summary, setSummary] = useState('');
  const [liveFocus, setLiveFocus] = useState(55);
  const [period, setPeriod] = useState('today');
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [profileCompleteness, setProfileCompleteness] = useState(0);

  const loadPortrait = useCallback(async (skipCache = false) => {
    const CACHE_KEY = 'portrait_data_cache';
    const token = localStorage.getItem('token');
    const h = { Authorization: `Bearer ${token}` };

    // 非强制刷新时先从缓存加载
    if (!skipCache) {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const { data: cd, summary: cs, snapshots: css } = JSON.parse(cached);
          if (cd) { setData(cd); setLoading(false); }
          if (cs) setSummary(cs);
          if (css) setSnapshots(css);
        }
      } catch {}
    }

    // 再从服务器拉取最新数据
    try {
      const [pr, sr, snr] = await Promise.all([
        fetch('/api/portrait/current', { headers: h }).then(r => r.json()),
        fetch(`/api/profile/summary?period=${period}`, { headers: h }).then(r => r.json()),
        fetch('/api/portrait/snapshots', { headers: h }).then(r => r.json()),
      ]);
      if (pr.code === 200) setData(pr.data);
      if (sr.code === 200) {
        let s = sr.data.summary || '';
        s = s.replace(/学习时长\S*分钟/g, '').replace(/学习时长\S*小时/g, '')
          .replace(/今日.*?(?:学习|分钟|小时).*?[，。]/g, '').replace(/\s{2,}/g, ' ').trim();
        setSummary(s);
      }
      if (snr.code === 200 && snr.data?.snapshots) setSnapshots(snr.data.snapshots);

      // 缓存最新数据
      try {
        let finalSummary = '';
        if (sr.code === 200) {
          finalSummary = (sr.data.summary || '').replace(/学习时长\S*分钟/g, '').replace(/学习时长\S*小时/g, '')
            .replace(/今日.*?(?:学习|分钟|小时).*?[，。]/g, '').replace(/\s{2,}/g, ' ').trim();
        }
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({
          data: pr.data, summary: finalSummary, snapshots: snr.data?.snapshots || [],
        }));
      } catch {}
    } catch { } finally { setLoading(false); }
  }, [period]);

  const loadProfileCompleteness = useCallback(async () => {
    const token = localStorage.getItem('token');
    try {
      const resp = await fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } });
      const p = (await resp.json()).data;
      if (p) {
        const fields = ['knowledge_base', 'cognitive_style', 'weak_point_pref', 'learning_goal', 'learning_pace', 'major_background'];
        const filled = fields.filter((f: string) => {
          const v = p[f];
          return v && (typeof v === 'object' ? Object.keys(v).length > 0 : !!v);
        }).length;
        setProfileCompleteness(Math.round(filled / 6 * 100));
      }
    } catch { }
  }, []);

  const resetProfile = useCallback(async () => {
    const token = localStorage.getItem('token');
    const resp = await fetch('/api/profile/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = await resp.json();
    if (result.code === 200) {
      sessionStorage.removeItem('portrait_data_cache');
      setData(null);
      setSummary('');
      setLiveFocus(55);
      setLoading(true);
      setSnapshots([]);
      setHIdx(-1);
      setProfileCompleteness(0);
      loadPortrait();
      return true;
    }
    return false;
  }, [loadPortrait]);

  // ── Initial load ──
  useEffect(() => { loadPortrait(); loadProfileCompleteness(); }, []);

  // ── Live focus ──
  useEffect(() => {
    const t = setInterval(() => setLiveFocus(focusScore), 5000);
    return () => clearInterval(t);
  }, []);

  // ── Derived data ──
  const curScores = useMemo(() => {
    const s: Record<string, number> = {};
    DIM_KEYS.forEach(k => { const v = data?.dimensions?.[k]?.score; s[k] = (v !== undefined) ? v : 25; });
    return s;
  }, [data]);

  const histScores = useMemo(() => {
    if (hIdx < 0 || !snapshots[hIdx]) return null;
    const s: Record<string, number> = {};
    DIM_KEYS.forEach(k => {
      const snap = snapshots[hIdx]?.portrait?.dimensions?.[k];
      s[k] = snap?.score || 25;
    });
    return s;
  }, [hIdx, snapshots]);

  const cPts = useMemo(() => getPts(curScores, 115), [curScores]);
  const hPts = histScores ? getPts(histScores, 115) : null;

  const entropy = data?.entropy || 0;
  const sel = data?.factors?.[selDim] || {};
  const focusStatus = liveFocus >= 70 ? '高度专注' : liveFocus >= 45 ? '正常专注' : liveFocus >= 30 ? '轻度分心' : '需调整';
  const meta = data?.meta || {};

  return {
    // raw state
    data, loading, hIdx, selDim, hoveredDim, summary, liveFocus, period, snapshots, profileCompleteness,
    // derived
    curScores, histScores, cPts, hPts, entropy, sel, focusStatus, meta,
    // actions
    setSelDim, setHoveredDim, setHIdx, setPeriod,
    loadPortrait, loadProfileCompleteness, resetProfile,
    setData, setSummary, setLiveFocus, setLoading,
  };
}
