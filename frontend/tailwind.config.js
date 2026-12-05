/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fdf8f3',
          100: '#f9ede0',
          500: '#c68b59',
          600: '#b07240',
          700: '#8f5830',
          900: '#1e293b',
        },
      },
    },
  },
  plugins: [],
};
