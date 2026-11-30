/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#09090B',
          secondary: '#121215',
          tertiary: '#18181B',
          panel: '#121215',
          elevated: '#18181B',
          input: '#18181B',
          hover: '#27272A',
        },
        border: {
          default: '#27272A',
          strong: '#3F3F46',
          active: '#3F3F46',
          focus: '#10B981',
        },
        accent: {
          red: '#F43F5E',
          blue: '#38BDF8',
          safe: '#10B981',
          warn: '#F59E0B',
        },
        phantom: {
          green: '#10B981',
          'green-dim': '#059669',
          cyan: '#38BDF8',
          'cyan-dim': '#0284C7',
          amber: '#F59E0B',
          crimson: '#F43F5E',
          zinc: '#A1A1AA',
          gold: '#F59E0B',
        },
        severity: {
          critical: '#F43F5E',
          high: '#F97316',
          medium: '#F59E0B',
          low: '#38BDF8',
          info: '#A1A1AA',
        }
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        'xs': ['max(0.75rem, 12px)', { lineHeight: '1rem' }],
        'sm': ['max(0.875rem, 14px)', { lineHeight: '1.25rem' }],
        'base': ['max(1rem, 15px)', { lineHeight: '1.5rem' }],
        'lg': ['max(1.125rem, 18px)', { lineHeight: '1.75rem' }],
        'xl': ['max(1.25rem, 20px)', { lineHeight: '1.75rem' }],
      },
    },
  },
  plugins: [],
};
