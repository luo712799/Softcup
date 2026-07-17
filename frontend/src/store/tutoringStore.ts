import { create } from 'zustand';

export interface SessionItem {
  id: string;
  title: string;
  last_time: string;
  created_at: string;
}

export interface SessionGroup {
  label: string;
  sessions: SessionItem[];
}

interface TutoringState {
  groups: SessionGroup[];
  activeSessionId: string | null;
  groupsLoaded: boolean;
  groupsCacheTime: number;

  setGroups: (groups: SessionGroup[]) => void;
  setActiveSession: (id: string | null) => void;
  removeSession: (id: string) => void;
  addSessionToTop: (session: SessionItem) => void;
  isCacheValid: () => boolean;
}

const CACHE_DURATION = 60000; // 1 minute

export const useTutoringStore = create<TutoringState>((set, get) => ({
  groups: [],
  activeSessionId: null,
  groupsLoaded: false,
  groupsCacheTime: 0,

  setGroups: (groups) => set({ groups, groupsLoaded: true, groupsCacheTime: Date.now() }),

  setActiveSession: (id) => set({ activeSessionId: id }),

  removeSession: (id) => set((state) => ({
    groups: state.groups.map((g) => ({
      ...g,
      sessions: g.sessions.filter((s) => s.id !== id),
    })).filter((g) => g.sessions.length > 0),
    activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
  })),

  addSessionToTop: (session) => set((state) => {
    const newGroups = [...state.groups];
    const todayGroup = newGroups.find((g) => g.label === '今天');
    if (todayGroup) {
      todayGroup.sessions.unshift(session);
    } else {
      newGroups.unshift({ label: '今天', sessions: [session] });
    }
    return { groups: newGroups, activeSessionId: session.id };
  }),

  isCacheValid: () => {
    const { groupsCacheTime, groupsLoaded } = get();
    return groupsLoaded && (Date.now() - groupsCacheTime) < CACHE_DURATION;
  },
}));
