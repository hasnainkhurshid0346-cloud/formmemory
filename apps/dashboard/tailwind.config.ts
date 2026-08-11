import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Match the extension's design tokens
        brand: {
          50: '#f4f3ff',
          100: '#ebe9fe',
          200: '#d9d6fe',
          300: '#bdb4fe',
          400: '#9b8afb',
          500: '#7a5af8',
          600: '#6938ef',
          700: '#5925dc',
          800: '#4a1fb8',
        },
        neutral: {
          0: '#ffffff',
          25: '#fcfcfd',
          50: '#f9fafb',
          100: '#f2f4f7',
          150: '#eaecf0',
          200: '#d0d5dd',
          300: '#98a2b3',
          400: '#667085',
          500: '#475467',
          600: '#344054',
          700: '#1d2939',
          800: '#101828',
          900: '#0c111d',
        },
        success: {
          50: '#ecfdf3',
          500: '#12b76a',
          700: '#067647',
        },
        warning: {
          50: '#fffaeb',
          500: '#f79009',
          700: '#b54708',
        },
        error: {
          50: '#fef3f2',
          500: '#f04438',
          700: '#b42318',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'brand': '0 1px 2px 0 rgba(105, 56, 239, 0.05), 0 8px 24px -8px rgba(105, 56, 239, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;