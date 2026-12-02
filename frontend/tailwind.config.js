/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#070605',
          900: '#0b0907',
          850: '#110d09',
          800: '#16110b',
          750: '#1c160e',
          700: '#241c12',
          600: '#2f2516',
        },
        gold: {
          50: '#fff8e6',
          100: '#ffefc2',
          200: '#ffe08a',
          300: '#ffd25c',
          400: '#f8c23a',
          500: '#f0ac1c',
          600: '#d18c0b',
          700: '#a86a0a',
          800: '#7a4d0b',
        },
        sand: {
          100: '#f4efe6',
          300: '#cfc6b6',
          400: '#a89f91',
          500: '#857c6f',
          600: '#5f574c',
        },
        profit: '#3ecf8e',
        loss: '#f0566a',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', '"Cairo"', 'sans-serif'],
        sans: ['Manrope', '"Cairo"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        '2xl': '1.1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        gold: '0 10px 30px -10px rgba(240,172,28,0.45)',
        card: '0 1px 0 rgba(255,255,255,0.03) inset, 0 20px 40px -24px rgba(0,0,0,0.8)',
      },
      keyframes: {
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
      },
      animation: {
        marquee: 'marquee var(--marquee-duration, 40s) linear infinite',
        shimmer: 'shimmer 1.4s linear infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
