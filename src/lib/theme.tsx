import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';

export type ThemeId = 'alabaster' | 'crisp-emerald' | 'obsidian' | 'midnight' | 'carbon' | 'phantom';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  mode: 'light' | 'dark';
  swatches: [string, string, string]; // [background, card, accent]
}

export interface ChartPalette {
  total: string;
  newDev: string;
  updates: string;
  grid: string;
  axis: string;
  axisMuted: string;
  trackBg: string;
  radialLabel: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  tooltipMuted: string;
  series: string[];
}

const CHART_PALETTES: Record<ThemeId, ChartPalette> = {
  alabaster: {
    total: '#181512',
    newDev: '#B08D57',
    updates: '#8A6A3A',
    grid: '#E6DFD3',
    axis: '#8A6A3A',
    axisMuted: '#8E857B',
    trackBg: '#F5F2EB',
    radialLabel: '#FFFFFF',
    tooltipBg: '#FDFCFA',
    tooltipBorder: '#E6DFD3',
    tooltipText: '#181512',
    tooltipMuted: '#575049',
    series: ['#B08D57', '#181512', '#1F7A5A', '#2D5D8A', '#8A6A3A', '#A46836', '#575049', '#DFC9A6'],
  },
  'crisp-emerald': {
    total: '#0F172A',
    newDev: '#059669',
    updates: '#0D9488',
    grid: '#D5E2DD',
    axis: '#047857',
    axisMuted: '#64748B',
    trackBg: '#EEF4F2',
    radialLabel: '#FFFFFF',
    tooltipBg: '#FFFFFF',
    tooltipBorder: '#D5E2DD',
    tooltipText: '#0F172A',
    tooltipMuted: '#475569',
    series: ['#059669', '#0F172A', '#0D9488', '#2563EB', '#D97706', '#7C3AED', '#475569', '#34D399'],
  },
  obsidian: {
    total: '#E2E8F0',
    newDev: '#3ECF8E',
    updates: '#38BDF8',
    grid: '#262C33',
    axis: '#94A3B8',
    axisMuted: '#64748B',
    trackBg: '#1B1F23',
    radialLabel: '#062115',
    tooltipBg: '#14171A',
    tooltipBorder: '#262C33',
    tooltipText: '#F3F4F6',
    tooltipMuted: '#94A3B8',
    series: ['#3ECF8E', '#38BDF8', '#A78BFA', '#FBBF24', '#F472B6', '#2DD4BF', '#FB923C', '#94A3B8'],
  },
  midnight: {
    total: '#E2E8F0',
    newDev: '#818CF8',
    updates: '#38BDF8',
    grid: '#243045',
    axis: '#A5B4FC',
    axisMuted: '#94A3B8',
    trackBg: '#172033',
    radialLabel: '#090D16',
    tooltipBg: '#111827',
    tooltipBorder: '#243045',
    tooltipText: '#F1F5F9',
    tooltipMuted: '#94A3B8',
    series: ['#818CF8', '#38BDF8', '#34D399', '#C084FC', '#FBBF24', '#FB7185', '#2DD4BF', '#94A3B8'],
  },
  carbon: {
    total: '#EDE4D8',
    newDev: '#E08B3E',
    updates: '#F2B072',
    grid: '#332C25',
    axis: '#F2B072',
    axisMuted: '#A6998A',
    trackBg: '#231F1B',
    radialLabel: '#14100C',
    tooltipBg: '#1A1714',
    tooltipBorder: '#332C25',
    tooltipText: '#F5F0E8',
    tooltipMuted: '#D6CBBF',
    series: ['#E08B3E', '#F2B072', '#4FB286', '#6CA6CD', '#D97B66', '#B89B72', '#A6998A', '#F5D0A9'],
  },
  phantom: {
    total: '#FAFAFA',
    newDev: '#9B7BFF',
    updates: '#A3E635',
    grid: '#24242C',
    axis: '#C4B5FD',
    axisMuted: '#8A8A96',
    trackBg: '#1C1C23',
    radialLabel: '#0A0A0D',
    tooltipBg: '#121216',
    tooltipBorder: '#2C2C36',
    tooltipText: '#FAFAFA',
    tooltipMuted: '#A1A1AA',
    series: ['#9B7BFF', '#A3E635', '#F97316', '#C4B5FD', '#38BDF8', '#FB7185', '#7C3AED', '#A1A1AA'],
  },
};

export function getChartPalette(themeId: ThemeId): ChartPalette {
  return CHART_PALETTES[themeId] ?? CHART_PALETTES.alabaster;
}

export const THEME_STORAGE_KEY = 'wasp_theme';
const THEME_CHANNEL_NAME = 'wasp_theme_sync';
export const DEFAULT_THEME: ThemeId = 'alabaster';

export const THEMES: ThemeOption[] = [
  {
    id: 'alabaster',
    name: 'Alabaster',
    description: 'Warm stone & brass',
    mode: 'light',
    swatches: ['#F7F5F0', '#FDFCFA', '#B08D57'],
  },
  {
    id: 'crisp-emerald',
    name: 'Crisp Emerald',
    description: 'Clean light & teal',
    mode: 'light',
    swatches: ['#F4F7F6', '#FFFFFF', '#059669'],
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    description: 'Supabase dark & emerald',
    mode: 'dark',
    swatches: ['#0B0D0F', '#14171A', '#3ECF8E'],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Linear slate & indigo',
    mode: 'dark',
    swatches: ['#090D16', '#111827', '#6366F1'],
  },
  {
    id: 'carbon',
    name: 'Warm Carbon',
    description: 'Espresso dark & copper',
    mode: 'dark',
    swatches: ['#100E0C', '#1A1714', '#E08B3E'],
  },
  {
    id: 'phantom',
    name: 'Phantom',
    description: 'Pitch dark, violet & lime',
    mode: 'dark',
    swatches: ['#0A0A0D', '#121216', '#8B5CF6'],
  },
];

const THEME_MAP = new Map<ThemeId, ThemeOption>(THEMES.map((t) => [t.id, t]));

export function isValidTheme(value: string | null | undefined): value is ThemeId {
  return typeof value === 'string' && THEME_MAP.has(value as ThemeId);
}

export function applyThemeToDom(themeId: ThemeId): void {
  const option = THEME_MAP.get(themeId) ?? THEME_MAP.get(DEFAULT_THEME)!;
  const root = document.documentElement;
  root.setAttribute('data-theme', option.id);
  root.classList.toggle('dark', option.mode === 'dark');
  root.style.colorScheme = option.mode;
}

function readStoredTheme(): ThemeId {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(stored)) return stored;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_THEME;
}

interface ThemeContextValue {
  theme: ThemeId;
  activeTheme: ThemeOption;
  themes: ThemeOption[];
  setTheme: (theme: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => readStoredTheme());

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isValidTheme(event.newValue)) {
        applyThemeToDom(event.newValue);
        setThemeState(event.newValue);
      }
    };

    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(THEME_CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent<unknown>) => {
          if (typeof event.data === 'string' && isValidTheme(event.data)) {
            applyThemeToDom(event.data);
            setThemeState(event.data);
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  }, []);

  const setTheme = useCallback((nextTheme: ThemeId) => {
    applyThemeToDom(nextTheme);
    setThemeState(nextTheme);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write failures
    }

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel(THEME_CHANNEL_NAME);
        channel.postMessage(nextTheme);
        channel.close();
      } catch {
        // Ignore broadcast errors
      }
    }
  }, []);

  const activeTheme = THEME_MAP.get(theme) ?? THEME_MAP.get(DEFAULT_THEME)!;

  return (
    <ThemeContext.Provider value={{ theme, activeTheme, themes: THEMES, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
