import { create } from 'zustand';
import { IgSession, clearSession, CachedProfile, saveProfile } from '@/auth/session';

interface AuthState {
  session: IgSession | null;
  profile: CachedProfile | null;
  setSession: (s: IgSession | null) => void;
  setProfile: (p: CachedProfile | null) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  profile: null,
  setSession: (s) => set({ session: s }),
  setProfile: (p) => {
    if (p) void saveProfile(p);
    set({ profile: p });
  },
  logout: async () => {
    await clearSession();
    set({ session: null, profile: null });
  },
}));
