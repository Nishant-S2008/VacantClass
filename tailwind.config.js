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
          navy: '#111C35',
          navyLight: '#1B2B4F',
          blue: '#176B9A',
          blueHover: '#13557A',
          sky: '#EBF4F9',
          bg: '#F5F7FC',
          card: '#FFFFFF',
          text: '#172033',
          secondary: '#68758A',
          border: '#E2E8F0',
        },
        status: {
          vacant: '#10B981',
          vacantBg: '#ECFDF5',
          vacantBorder: '#A7F3D0',
          occupied: '#DC4444',
          occupiedBg: '#FEF2F2',
          occupiedBorder: '#FECACA',
          unverified: '#D99A32',
          unverifiedBg: '#FFFBEB',
          unverifiedBorder: '#FDE68A',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        'card': '0 4px 6px -1px rgba(17, 28, 53, 0.05), 0 2px 4px -1px rgba(17, 28, 53, 0.03)',
        'card-hover': '0 10px 15px -3px rgba(17, 28, 53, 0.08), 0 4px 6px -2px rgba(17, 28, 53, 0.04)',
      }
    },
  },
  plugins: [],
}
