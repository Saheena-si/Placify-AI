import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070F2B',
          900: '#0B193D',
          800: '#132757',
        },
        royal: {
          500: '#2563EB',
          600: '#1D4ED8',
          700: '#1E40AF',
        },
        accent: {
          purple: '#7C3AED',
          violet: '#8B5CF6',
        },
      },
    },
  },
  plugins: [],
};

export default config;
