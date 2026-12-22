/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FFF7EC',
        paper: '#FFFCF6',
        ink: '#28231F',
        muted: '#807366',
        grid: '#D8CCBD',
        sun: '#F3EC76',
        clay: '#DA9654',
        line: '#D9CDBE',
        danger: '#9C3D2E',
        success: '#4B6B4A',
      },
      fontFamily: {
        display: ['Fraunces', 'Iowan Old Style', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        hand: ['Caveat', 'Segoe Script', 'Bradley Hand', 'cursive'],
      },
      borderRadius: {
        card: '10px',
        soft: '6px',
      },
      boxShadow: {
        paper: '0 1px 0 rgba(40, 35, 31, 0.08)',
        lift: '0 10px 30px -24px rgba(40, 35, 31, 0.55)',
      },
      maxWidth: {
        page: '1120px',
      },
      letterSpacing: {
        overline: '0.18em',
      },
      keyframes: {
        'soft-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-line': {
          '0%, 100%': { opacity: '0.35' },
          '50%': { opacity: '0.8' },
        },
        'marquee-dash': {
          to: { strokeDashoffset: '-48' },
        },
      },
      animation: {
        'soft-in': 'soft-in 420ms ease-out both',
        'pulse-line': 'pulse-line 2.4s ease-in-out infinite',
        'marquee-dash': 'marquee-dash 2.4s linear infinite',
      },
    },
  },
  plugins: [],
};
