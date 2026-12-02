import type { Config } from 'tailwindcss';

// Design tokens from the ui-ux skill. Light values are the default; dark values use `dark:` classes
// (e.g. `bg-bg dark:bg-bg-dark`).
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: '#FFFFFF', dark: '#0B0F14' },
        surface: { DEFAULT: '#F4F6F8', dark: '#151B23' },
        text: { DEFAULT: '#0B0F14', dark: '#E6EDF3' },
        muted: { DEFAULT: '#5B6774', dark: '#8B98A5' },
        primary: '#22C55E',
        warn: '#F59E0B',
        danger: '#EF4444',
      },
      fontSize: {
        xs: '12px',
        sm: '14px',
        base: '16px',
        xl: '20px',
        '2xl': '28px',
        '3xl': '40px',
      },
      borderRadius: {
        card: '12px',
        chip: '999px',
      },
    },
  },
  plugins: [],
} satisfies Config;
