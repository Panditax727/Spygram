import { create } from 'zustand';
import { ScanResult } from '@/services/scanner';
import { IgUser } from '@/api/instagram';

interface LogEntry { at: number; msg: string }

export type ScanPhase = 'idle' | 'following' | 'followers' | 'comparing' | 'done';

interface ScanState {
  scanning: boolean;
  progress: ScanResult | null;
  logs: LogEntry[];
  phase: ScanPhase;
  liveFollowing: number;
  liveFollowers: number;
  whitelist: Set<string>;
  selected: Set<string>;
  activeTab: 'nofollow' | 'fans' | 'lost' | 'new' | 'wl';
  query: string;
  hideVerified: boolean;
  hideWhitelist: boolean;

  setScanning: (b: boolean) => void;
  setResult: (r: ScanResult) => void;
  setPhase: (p: ScanPhase) => void;
  setLive: (kind: 'following' | 'followers', n: number) => void;
  addLog: (msg: string) => void;
  clearLogs: () => void;
  setWhitelist: (s: Set<string>) => void;
  toggleWhitelistLocal: (username: string) => void;
  toggleSelected: (pk: string) => void;
  clearSelected: () => void;
  removeUnfollowed: (pks: string[]) => void;
  setTab: (t: ScanState['activeTab']) => void;
  setQuery: (q: string) => void;
  setHideVerified: (b: boolean) => void;
  setHideWhitelist: (b: boolean) => void;
  selectAllVisible: (users: IgUser[]) => void;
}

export const useScanStore = create<ScanState>((set, get) => ({
  scanning: false,
  progress: null,
  logs: [],
  phase: 'idle',
  liveFollowing: 0,
  liveFollowers: 0,
  whitelist: new Set(),
  selected: new Set(),
  activeTab: 'nofollow',
  query: '',
  hideVerified: false,
  hideWhitelist: true,

  setScanning: (b) => set({ scanning: b }),
  setResult: (r) => set({ progress: r, selected: new Set(), phase: 'done' }),
  setPhase: (p) => set({ phase: p }),
  setLive: (kind, n) => set(kind === 'following' ? { liveFollowing: n } : { liveFollowers: n }),
  addLog: (msg) => set((s) => ({ logs: [...s.logs, { at: Date.now(), msg }].slice(-200) })),
  clearLogs: () => set({ logs: [] }),
  setWhitelist: (s) => set({ whitelist: s }),
  toggleWhitelistLocal: (u) =>
    set((s) => {
      const nx = new Set(s.whitelist);
      if (nx.has(u)) nx.delete(u); else nx.add(u);
      return { whitelist: nx };
    }),
  toggleSelected: (pk) =>
    set((s) => {
      const nx = new Set(s.selected);
      if (nx.has(pk)) nx.delete(pk); else nx.add(pk);
      return { selected: nx };
    }),
  clearSelected: () => set({ selected: new Set() }),
  removeUnfollowed: (pks) =>
    set((s) => {
      if (!s.progress || pks.length === 0) return {};
      const gone = new Set(pks);
      const p = s.progress;
      return {
        progress: {
          ...p,
          following: p.following.filter((u) => !gone.has(u.pk)),
          nofollow: p.nofollow.filter((u) => !gone.has(u.pk)),
        },
        selected: new Set(),
      };
    }),
  setTab: (t) => set({ activeTab: t }),
  setQuery: (q) => set({ query: q }),
  setHideVerified: (b) => set({ hideVerified: b }),
  setHideWhitelist: (b) => set({ hideWhitelist: b }),
  selectAllVisible: (users) => {
    const cur = get().selected;
    const allSelected = users.every((u) => cur.has(u.pk));
    const nx = new Set(cur);
    users.forEach((u) => (allSelected ? nx.delete(u.pk) : nx.add(u.pk)));
    set({ selected: nx });
  },
}));
