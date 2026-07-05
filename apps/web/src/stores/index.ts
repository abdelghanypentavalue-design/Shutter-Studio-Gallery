import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AuthSession } from '@shutter-studio/shared';

interface AuthState {
  session: AuthSession | null;
  isAuthenticated: boolean;
  hydrated: boolean;
  setSession: (session: AuthSession | null) => void;
  logout: () => void;
  setHydrated: (hydrated: boolean) => void;
  validateSession: () => void;
}

function isSessionValid(session: AuthSession | null): boolean {
  return Boolean(session?.token && session.expires_at > Date.now());
}

function deriveAuth(session: AuthSession | null) {
  const valid = isSessionValid(session);
  return { session: valid ? session : null, isAuthenticated: valid };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      isAuthenticated: false,
      hydrated: false,
      setSession: (session) => set(deriveAuth(session)),
      logout: () => set({ session: null, isAuthenticated: false }),
      setHydrated: (hydrated) => set({ hydrated }),
      validateSession: () => {
        const { session } = get();
        if (session && !isSessionValid(session)) {
          set({ session: null, isAuthenticated: false });
        }
      },
    }),
    {
      name: 'ssg-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const { session, isAuthenticated } = deriveAuth(state.session);
        state.session = session;
        state.isAuthenticated = isAuthenticated;
        state.validateSession();
      },
    }
  )
);

interface AppState {
  introComplete: boolean;
  sidebarOpen: boolean;
  setIntroComplete: (complete: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const INTRO_KEY = 'ssg-intro-complete';

export const useAppStore = create<AppState>((set) => ({
  introComplete: sessionStorage.getItem(INTRO_KEY) === '1',
  sidebarOpen: true,
  setIntroComplete: (complete) => {
    if (complete) sessionStorage.setItem(INTRO_KEY, '1');
    set({ introComplete: complete });
  },
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
