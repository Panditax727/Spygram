import { create } from 'zustand';
import {
  UpdateInfo, checkForUpdate, downloadAndInstall, cancelDownload,
  getSkippedVersion, setSkippedVersion,
} from '@/services/updater';

export type UpdateStatus = 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'installing' | 'error';

interface UpdateState {
  status: UpdateStatus;
  info: UpdateInfo | null;
  progress: number;
  error: string | null;
  /** Si el aviso emergente está abierto. */
  sheetOpen: boolean;
  lastChecked: number | null;
  /** manual = el usuario pulsó «Buscar actualizaciones»: ignora «Más tarde». */
  check: (manual?: boolean) => Promise<void>;
  install: () => Promise<void>;
  cancel: () => Promise<void>;
  later: () => Promise<void>;
  openSheet: () => void;
  closeSheet: () => void;
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: 'idle',
  info: null,
  progress: 0,
  error: null,
  sheetOpen: false,
  lastChecked: null,

  check: async (manual = false) => {
    const st = get().status;
    if (st === 'checking' || st === 'downloading' || st === 'installing') return;
    set({ status: 'checking', error: null });
    try {
      const info = await checkForUpdate();
      if (!info) {
        set({ status: 'uptodate', info: null, lastChecked: Date.now() });
        return;
      }
      const skipped = await getSkippedVersion();
      const show = manual || skipped !== info.version;
      set({ status: 'available', info, lastChecked: Date.now(), sheetOpen: show });
    } catch (e) {
      // Al abrir la app, un fallo de red no debe molestar: solo se muestra si se buscó a mano.
      set({ status: manual ? 'error' : 'idle', error: (e as Error).message });
    }
  },

  install: async () => {
    const { info, status } = get();
    if (!info || status === 'downloading') return;
    set({ status: 'downloading', progress: 0, error: null, sheetOpen: true });
    try {
      await downloadAndInstall(info, (p) => set({ progress: p }));
      // El instalador de Android ya está abierto; si el usuario cancela allí, puede reintentar.
      set({ status: 'installing' });
    } catch (e) {
      const msg = (e as Error).message;
      set({ status: msg === 'Descarga cancelada.' ? 'available' : 'error', error: msg === 'Descarga cancelada.' ? null : msg });
    }
  },

  cancel: async () => {
    await cancelDownload();
    set({ status: get().info ? 'available' : 'idle', progress: 0 });
  },

  later: async () => {
    const { info } = get();
    if (info) await setSkippedVersion(info.version);
    set({ sheetOpen: false });
  },

  openSheet: () => set({ sheetOpen: true }),
  closeSheet: () => set({ sheetOpen: false }),
}));
