/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      colors: {
        ivory: {
          50: '#FCFBF9',
          100: '#FAF8F5',
          200: '#F3EFE8',
          300: '#E7E0D5',
        },
        champagne: {
          50: '#FBF7EE',
          100: '#F5EBD6',
          200: '#E9D5AC',
          500: '#B68D40',
          600: '#9A742E',
          700: '#7D5C22',
        },
        espresso: {
          800: '#27303F',
          900: '#1B2330',
        },
      },
      boxShadow: {
        luxury: '0 6px 28px -8px rgba(28, 25, 23, 0.07), 0 2px 8px -2px rgba(28, 25, 23, 0.04)',
        'luxury-lg': '0 18px 44px -12px rgba(28, 25, 23, 0.11), 0 4px 14px -4px rgba(28, 25, 23, 0.05)',
      },
    },
  },
  plugins: [],
};
