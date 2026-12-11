/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      // Brand palette: change these two scales to re-theme the whole app
      colors: {
        brand: {
          50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981',
          600: '#06805a', 700: '#056649', 800: '#064e3b', 900: '#053b2d', 950: '#02241b'
        },
        accent: {
          50: '#f7fee7', 100: '#ecfccb', 200: '#d9f99d', 300: '#bef264', 400: '#a3e635', 500: '#84cc16',
          600: '#65a30d', 700: '#4d7c0f'
        },
        red: {
          50: '#fef2f2', 100: '#fee2e2', 200: '#fecaca', 300: '#fca5a5', 400: '#f87171', 500: '#ef4444',
          600: '#dc2626', 700: '#d10031', 800: '#991b1b', 900: '#7f1d1d', 950: '#ff003c'
        }
      },
      fontFamily: {
        sans: ['Rubik', 'system-ui', 'sans-serif'],
        display: ['Rubik', 'system-ui', 'sans-serif']
      },
      // Tailwind 4 utility names used by the component template
      spacing: { 4.5: '1.125rem' },
      boxShadow: { xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)' },
      backdropBlur: { xs: '4px' }
    }
  },
  plugins: []
};
