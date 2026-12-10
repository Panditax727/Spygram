import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { SpeedMode } from '@/services/unfollowService';

const KEY = 'spygram.config.v1';

export interface AppConfig {
  scanFollowing: boolean;
  scanFollowers: boolean;
  unfollowSpeed: SpeedMode;
  maxPerSession: number;
  dailyLimit: number;
  keepAwakeWhileScanning: boolean;
  incognitoStories: boolean;
}

const DEFAULTS: AppConfig = {
  scanFollowing: true,
  scanFollowers: true,
  unfollowSpeed: 'safe',
  maxPerSession: 40,
  dailyLimit: 150,
  keepAwakeWhileScanning: true,
  incognitoStories: true,
};

interface ConfigState extends AppConfig {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  update: (patch: Partial<AppConfig>) => void;
}

async function persist(cfg: AppConfig) {
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

export const useConfigStore = create<ConfigState>((set, get) => ({
  ...DEFAULTS,
  hydrated: false,
  hydrate: async () => {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      if (raw) set({ ...DEFAULTS, ...JSON.parse(raw), hydrated: true });
      else set({ hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
  update: (patch) => {
    set(patch);
    const { hydrated, hydrate, update, ...cfg } = get();
    void persist(cfg as AppConfig);
  },
}));
