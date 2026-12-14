import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        agro: {
          primary: '#245C3A',
          dark: '#173F2A',
          gold: '#D4A84B',
          goldLight: '#F4EBD3',
          cream: '#F8F7F0',
          white: '#FFFFFF',
          text: '#202B24',
          muted: '#7A857D',
          border: '#E5E9E2',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        script: ['Caveat', 'Segoe Script', 'Brush Script MT', 'cursive'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(23, 63, 42, 0.06), 0 1px 2px -1px rgba(23, 63, 42, 0.04)',
        elevated: '0 8px 24px -6px rgba(23, 63, 42, 0.12)',
      },
    },
  },
  plugins: [],
};

export default config;

