/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#ECFDF5',
          100: '#D9F2E7',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#0E9F6E',
          700: '#0B7A55',
          800: '#075E43',
          900: '#064536',
          950: '#03291F',
        },
        sidebar: '#0A1F16',
        'sidebar-hover': '#12291E',
        'sidebar-active': '#0E9F6E',
      },
      fontFamily: {
        sans: ['DM Sans', 'ui-sans-serif', 'system-ui'],
        display: ['Fraunces', 'Georgia', 'serif'],
        mono: ['DM Mono', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.25s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'shimmer': 'shimmer 1.6s infinite linear',
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
        'count-up': 'countUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(16px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        pulseDot: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.4)', opacity: '0.7' },
        },
        countUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      boxShadow: {
        'card': '0 1px 4px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06)',
        'card-hover': '0 8px 30px -4px rgb(0 0 0 / 0.14), 0 4px 10px -2px rgb(0 0 0 / 0.08)',
        'card-xl': '0 20px 60px -10px rgb(0 0 0 / 0.18), 0 8px 20px -6px rgb(0 0 0 / 0.1)',
        'stat': '0 2px 8px 0 rgb(14 159 110 / 0.1)',
        'glass': '0 8px 32px 0 rgb(31 38 135 / 0.12), inset 0 0 0 1px rgb(255 255 255 / 0.3)',
        'inner-white': 'inset 0 1px 0 0 rgb(255 255 255 / 0.15)',
        'glow-brand': '0 0 24px rgb(52 211 153 / 0.4), 0 0 8px rgb(52 211 153 / 0.2)',
        'glow-brand-lg': '0 0 60px rgb(52 211 153 / 0.35), 0 0 20px rgb(52 211 153 / 0.2)',
        'glow-red': '0 0 24px rgb(239 68 68 / 0.35)',
        'glow-green': '0 0 24px rgb(16 185 129 / 0.35)',
        'glow-amber': '0 0 24px rgb(245 158 11 / 0.35)',
        'btn': '0 2px 8px -1px rgb(14 159 110 / 0.4), 0 1px 2px rgb(0 0 0 / 0.1)',
      },
      backgroundImage: {
        'grid-white': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20'%3E%3Cpath d='M 20 0 L 0 0 0 20' fill='none' stroke='white' stroke-width='0.5' opacity='0.1'/%3E%3C/svg%3E\")",
        'dots-white': "radial-gradient(circle, rgba(255,255,255,0.15) 1px, transparent 1px)",
      },
    },
  },
  plugins: [],
}

