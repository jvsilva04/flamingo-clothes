/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#3D0C0C',
          50: '#FDF2F2',
          100: '#FAE2E2',
          200: '#F5B8B8',
          300: '#ED8585',
          400: '#E05252',
          500: '#C83030',
          600: '#A01C1C',
          700: '#7B1414',
          800: '#5C0E0E',
          900: '#3D0C0C',
        },
        cream: {
          DEFAULT: '#F5EDE3',
          50: '#FFFAF5',
          100: '#FDF5ED',
          200: '#F9EAD8',
          300: '#F5DEC2',
          400: '#F0D0A8',
          500: '#E8C08E',
          600: '#D9A870',
          700: '#C78E50',
        }
      },
      fontFamily: {
        serif: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Lato', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 12px rgba(61, 12, 12, 0.08)',
        'card-hover': '0 8px 30px rgba(61, 12, 12, 0.15)',
      }
    },
  },
  plugins: [],
}
