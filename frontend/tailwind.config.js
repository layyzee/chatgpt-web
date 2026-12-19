/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gpt: {
          sidebar: '#0B0C12',
          main: '#0F0F18',
          hover: '#1B2230',
          bubble: '#161B26',
          input: '#161B26',
          border: '#263142',
          green: '#177354',
          greenHover: '#1f8c67'
        }
      }
    },
  },
  plugins: [],
}
