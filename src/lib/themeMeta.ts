import type { ResolvedColorMode, ThemeId } from '../types'

export interface ThemeSwatches {
  canvas: string
  surface: string
  primary: string
  accent: string
  complement: string
  ink: string
}

export interface ThemeMeta {
  id: ThemeId
  name: string
  nameMy: string
  tagline: string
  swatches: Record<ResolvedColorMode, ThemeSwatches>
}

/** Five Myanmar-inspired palettes shared with SayarCheck. */
export const THEME_META: readonly ThemeMeta[] = [
  {
    id: 'crimson-cream',
    name: 'Crimson Cream',
    nameMy: 'ကြက်သွေးနီ ခရင်မ်',
    tagline: 'Warm cream & padauk crimson inspired by the SayarCheck emblem.',
    swatches: {
      light: {
        canvas: '#F5F1E8',
        surface: '#FFFCF6',
        primary: '#6E2430',
        accent: '#A8323E',
        complement: '#2D6A6E',
        ink: '#1E2028',
      },
      dark: {
        canvas: '#190F13',
        surface: '#2F1E25',
        primary: '#D97889',
        accent: '#EC97A6',
        complement: '#6CC0B8',
        ink: '#F7ECE8',
      },
    },
  },
  {
    id: 'inle-slate',
    name: 'Inle Slate',
    nameMy: 'အင်းလေး ကျောက်ပြား',
    tagline: 'Misty lake slate-teal & terracotta, calm as dawn over Inle.',
    swatches: {
      light: {
        canvas: '#EEF3F4',
        surface: '#F8FBFB',
        primary: '#245C66',
        accent: '#3B7F8A',
        complement: '#C06648',
        ink: '#18262B',
      },
      dark: {
        canvas: '#0D171C',
        surface: '#162A32',
        primary: '#5CBDB8',
        accent: '#84D6D0',
        complement: '#E29C7A',
        ink: '#E8F3F3',
      },
    },
  },
  {
    id: 'bagan-amber',
    name: 'Bagan Amber',
    nameMy: 'ပုဂံ ပယင်းရောင်',
    tagline: 'Sunlit sandstone & burnt ochre glowing like Bagan at golden hour.',
    swatches: {
      light: {
        canvas: '#F6EFE2',
        surface: '#FCF8F0',
        primary: '#9A521E',
        accent: '#C46E2E',
        complement: '#46587C',
        ink: '#2B2118',
      },
      dark: {
        canvas: '#1A1410',
        surface: '#2E2118',
        primary: '#DDA45E',
        accent: '#F0BE7D',
        complement: '#8198BE',
        ink: '#F7EEDF',
      },
    },
  },
  {
    id: 'laphet-sage',
    name: 'Laphet Sage',
    nameMy: 'လက်ဖက် စိမ်းညင်း',
    tagline: 'Calm tea-leaf green & muted clay with a grounded, botanical feel.',
    swatches: {
      light: {
        canvas: '#EEF2EA',
        surface: '#F8FBF6',
        primary: '#2F5D4A',
        accent: '#4A7A63',
        complement: '#B46A4F',
        ink: '#1B2621',
      },
      dark: {
        canvas: '#0D1612',
        surface: '#16271F',
        primary: '#63BA91',
        accent: '#86D2AF',
        complement: '#D89F84',
        ink: '#E9F4EC',
      },
    },
  },
  {
    id: 'irrawaddy-dusk',
    name: 'Irrawaddy Dusk',
    nameMy: 'ဧရာဝတီ ညနေခင်း',
    tagline: 'Cool twilight indigo & warm coral like lanterns along the river.',
    swatches: {
      light: {
        canvas: '#F2F1F8',
        surface: '#FAF9FD',
        primary: '#3D3F78',
        accent: '#5A5DA0',
        complement: '#D06A54',
        ink: '#1E2030',
      },
      dark: {
        canvas: '#0E1020',
        surface: '#1A1C38',
        primary: '#8C90EA',
        accent: '#ADB0F6',
        complement: '#F3AA8C',
        ink: '#F0EEFA',
      },
    },
  },
] as const

export const META_COLOR: Record<ThemeId, Record<ResolvedColorMode, string>> = {
  'crimson-cream': { light: '#F5F1E8', dark: '#190F13' },
  'inle-slate': { light: '#EEF3F4', dark: '#0D171C' },
  'bagan-amber': { light: '#F6EFE2', dark: '#1A1410' },
  'laphet-sage': { light: '#EEF2EA', dark: '#0D1612' },
  'irrawaddy-dusk': { light: '#F2F1F8', dark: '#0E1020' },
}

export function themeMetaFor(id: ThemeId): ThemeMeta {
  return THEME_META.find((item) => item.id === id) ?? THEME_META[0]
}
