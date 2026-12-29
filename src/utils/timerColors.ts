export interface TimerColorPreset {
  name: string;
  hex: string;
}

export const TIMER_COLOR_PRESETS: TimerColorPreset[] = [
  { name: '블루', hex: '#007aff' },
  { name: '오렌지', hex: '#ff9500' },
  { name: '그린', hex: '#34c759' },
  { name: '퍼플', hex: '#af52de' },
  { name: '레드', hex: '#ff3b30' },
  { name: '틸', hex: '#00c7be' },
  { name: '핑크', hex: '#ff2d55' },
];

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function getNextTimerColor(usedColors: string[]): string {
  const used = new Set(usedColors.map((c) => c.toLowerCase()));
  for (const preset of TIMER_COLOR_PRESETS) {
    if (!used.has(preset.hex.toLowerCase())) return preset.hex;
  }
  return TIMER_COLOR_PRESETS[usedColors.length % TIMER_COLOR_PRESETS.length].hex;
}

export function getTimerColorByIndex(color: string | undefined, index: number): string {
  if (isValidHexColor(color)) return color;
  return TIMER_COLOR_PRESETS[Math.abs(index) % TIMER_COLOR_PRESETS.length].hex;
}
