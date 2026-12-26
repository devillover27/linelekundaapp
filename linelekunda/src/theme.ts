/** Colours and type from the Stitch design system. */
export const colors = {
  primary: '#0052A3',
  action: '#0B6BCB',
  navy: '#0F2537',
  tint: '#CCE2F9',
  sky: '#E0F2FE',
  background: '#F3F7FA',
  card: '#FFFFFF',
  field: '#F8FAFC',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  success: '#0F766E',
  successBg: '#CCFBF1',
  green: '#15803D',
  greenBg: '#DCFCE7',
  warning: '#92400E',
  warningBg: '#FEF3C7',
  danger: '#B91C1C',
  dangerBg: '#FFE0E0',
  white: '#FFFFFF',
} as const;

export const fonts = {
  display: 'RedHatDisplay_800ExtraBold',
  heading: 'RedHatDisplay_700Bold',
  body: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  bold: 'InstrumentSans_600SemiBold',
} as const;

export const radius = { field: 10, card: 16, pill: 999 } as const;
export const shadow = { boxShadow: '0 1px 4px rgba(15, 37, 55, 0.07)' } as const;
