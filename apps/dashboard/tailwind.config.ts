import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Fyllo brand palette
        brand: {
          50: '#F4F0FF',
          100: '#E9DEFF',
          200: '#D5C2FF',
          300: '#B79BFF',
          400: '#9970FF',
          500: '#7C3CFF',   // Primary Purple
          600: '#6B2BF0',
          700: '#5A30DB',   // Primary Dark
          800: '#4A20B8',
          900: '#34157A',
        },
        accent: {
          50: '#E5FBFF',
          100: '#CCF7FF',
          500: '#00D4FF',   // Cyan
        },
        neutral: {
          0: '#FFFFFF',
          25: '#FCFCFD',
          50: '#F8FAFC',
          100: '#F1F5F9',
          150: '#E5E7EB',
          200: '#D0D5DD',
          300: '#9CA3AF',
          400: '#6B7280',
          500: '#4B5563',
          600: '#374151',
          700: '#1F2937',
          800: '#111827',
          900: '#0C111D',
        },
        success: {
          50: '#ECFDF5',
          200: '#A7F3D0',
          500: '#22C55E',
          700: '#15803D',
        },
        warning: {
          50: '#FFFBEB',
          200: '#FDE68A',
          500: '#F59E0B',
          700: '#B45309',
        },
        error: {
          50: '#FEF2F2',
          200: '#FECACA',
          500: '#EF4444',
          700: '#B91C1C',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'xs': '0 1px 2px 0 rgba(16, 24, 40, 0.05)',
        'brand': '0 1px 2px 0 rgba(124, 60, 255, 0.05), 0 8px 24px -8px rgba(124, 60, 255, 0.25)',
      },
      borderRadius: {
        'xs': '4px',
        'sm': '6px',
        'md': '8px',
        'lg': '10px',
        'xl': '12px',
        '2xl': '16px',
      },
    },
  },
  plugins: [],
};

export default config;