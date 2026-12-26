export type Palette = {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string; // Sanchalana red: breaking, active tab, primary buttons
  accentText: string;
  chip: string; // selected chip / language pill
  chipText: string;
  danger: string;
  overlay: string;
  placeholder: string;
};

export const dark: Palette = {
  background: '#0F1115',
  surface: '#171A21',
  surfaceAlt: '#1F232C',
  border: '#2A2F3A',
  text: '#F3F4F6',
  textMuted: '#A3A9B6',
  textFaint: '#6B7280',
  accent: '#E5193A',
  accentText: '#FFFFFF',
  chip: '#7C9CFF',
  chipText: '#0F1115',
  danger: '#F05252',
  overlay: 'rgba(0,0,0,0.55)',
  placeholder: '#262B35',
};

export const light: Palette = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF0F4',
  border: '#E1E4EA',
  text: '#111318',
  textMuted: '#4B5260',
  textFaint: '#8A909C',
  accent: '#D3122F',
  accentText: '#FFFFFF',
  chip: '#3D63E0',
  chipText: '#FFFFFF',
  danger: '#C81E1E',
  overlay: 'rgba(0,0,0,0.45)',
  placeholder: '#DCE0E7',
};

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
