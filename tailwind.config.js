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
