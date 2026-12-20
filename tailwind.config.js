/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        plate: { DEFAULT: '#0e5578', deep: '#0a4260', tint: '#dcebf3' }, // petrol blue of the app icon
        ground: '#f1f6f9',
        line: '#b9ccd8',
        ink: { DEFAULT: '#10222e', soft: '#3a4f5c' },
        rec: { DEFAULT: '#b3221f', deep: '#8f1916', tint: '#fbe3e1' },
        // Reading levels. Always shown together with a word.
        good: '#17663f',
        low: '#5b4a9c',
        mild: '#f6dd7a',
        warn: '#f3ac4b',
        high: '#b3221f',
        lcd: '#cfdacb'
      },
      // Nothing a parent reads is smaller than 18px.
      fontSize: {
        base: ['1.125rem', { lineHeight: '1.6' }],
        lg: ['1.3125rem', { lineHeight: '1.5' }],
        xl: ['1.5rem', { lineHeight: '1.35' }],
        '2xl': ['1.875rem', { lineHeight: '1.25' }],
        '3xl': ['2.25rem', { lineHeight: '1.15' }],
        '4xl': ['3rem', { lineHeight: '1' }]
      }
    }
  },
  plugins: []
};
