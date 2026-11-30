/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          700: '#28426C',
          800: '#1B2E4E',
          900: '#0F1E36',
          950: '#0A1220'
        },
        gold: {
          100: '#FDF5E6',
          500: '#B48324',
          600: '#966A18'
        },
        canvas: {
          DEFAULT: '#FDFCF7',
          surface: '#FFFFFF'
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        serif: ['Merriweather', 'Playfair Display', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};
