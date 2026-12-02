/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: '#1877F2', dark: '#1469d6', light: '#e7f1ff' } },
      keyframes: { flash: { '0%,100%': { backgroundColor: 'transparent' }, '30%': { backgroundColor: '#dbeafe' } } },
      animation: { flash: 'flash 1.6s ease-in-out 1' },
    },
  },
  plugins: [],
};
