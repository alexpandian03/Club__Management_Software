/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: 'var(--club-accent, #047857)',
          hover: 'var(--club-accent-hover, #059669)'
        },
        pine: {
          900: '#064E3B',
          700: '#047857',
          500: '#10B981',
          300: '#6EE7B7',
          100: '#D1FAE5'
        },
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
        surface: {
          DEFAULT: '#F1F5F3',
          card: '#FFFFFF',
          border: '#D5E2DC'
        }
      },
      borderRadius: {
        card: '12px',
        control: '8px'
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};
