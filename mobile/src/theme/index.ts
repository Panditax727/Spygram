import { DarkTheme, Theme } from '@react-navigation/native';

/**
 * Mundo «Red de Metro» con los colores del logo: fondo vino, reglas de un solo grosor y cada lista
 * como una línea de color plano con su insignia (L1–L5). Sin sombras ni
 * degradados: la jerarquía la dan la escala tipográfica y el color de línea.
 */
export const palette = {
  bg: '#160D14',        // vino casi negro, del tono más oscuro del logo
  bgAlt: '#1F1420',     // barras y superficies base
  surface: '#2A1A29',   // superficie elevada (tonal)
  surfaceHi: '#35202F', // pulsado / seleccionado
  border: '#33222F',    // regla única
  borderStrong: '#4A2F42',
  text: '#FBF1F5',
  textDim: '#C2A9B6',
  textFaint: '#8E7484',
  accent: '#FF5C8A',    // rosa del logo: acción principal
  accentDim: '#4A1F36', // indicador de pestaña activa
  onAccent: '#2A0614',
  danger: '#FF4D6D',
  success: '#3DDC97',
  warning: '#FFB547',
  info: '#5AA9FF',
} as const;

/** Color de cada línea (lista). Se usan siempre juntos: insignia + nombre. */
export const lines = {
  nofollow: { code: 'L1', icon: 'person-remove', color: '#FF5C8A', label: 'No te siguen', hint: 'No te devuelven el follow' },
  fans: { code: 'L2', icon: 'person-add', color: '#FFB547', label: 'No sigues', hint: 'Te siguen y tú a ellos no' },
  lost: { code: 'L3', icon: 'trending-down', color: '#B57BFF', label: 'Perdidos', hint: 'Te dejaron de seguir' },
  new: { code: 'L4', icon: 'trending-up', color: '#3DDC97', label: 'Nuevos', hint: 'Empezaron a seguirte' },
  whitelist: { code: 'L5', icon: 'star', color: '#5AA9FF', label: 'Lista blanca', hint: 'Protegidas: nunca se tocan' },
} as const;
export type LineKey = keyof typeof lines;

/** Overpass (tipografía de señalética vial) para títulos, etiquetas y numerales. */
export const fonts = {
  regular: 'Overpass_400Regular',
  semibold: 'Overpass_600SemiBold',
  bold: 'Overpass_700Bold',
  extrabold: 'Overpass_800ExtraBold',
  black: 'Overpass_900Black',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const font = {
  h1: 28,
  h2: 20,
  title: 16,
  body: 15,
  small: 13,
  tiny: 12,
} as const;

/** El mundo no usa sombras: se conservan las claves para no romper estilos. */
export const shadow = { card: {} } as const;

/** Colores planos (pares iguales) para los LinearGradient heredados. */
export const gradients = {
  brand: [palette.accent, palette.accent],
  brandSoft: [palette.borderStrong, palette.borderStrong],
  screen: [palette.bg, palette.bg],
  card: [palette.bgAlt, palette.bgAlt],
  cardHi: [palette.surface, palette.surface],
  danger: [palette.danger, palette.danger],
  success: [palette.success, palette.success],
  warning: [palette.warning, palette.warning],
} as const;

export const glow = { accent: {}, danger: {}, soft: {} } as const;

export const navTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: palette.bg,
    card: palette.bgAlt,
    text: palette.text,
    border: palette.border,
    primary: palette.accent,
    notification: palette.accent,
  },
};
