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
        'mint-sidebar': '#0C0F0E',
        'mint-sidebar-hover': '#171D1B',
        'mint-sidebar-border': '#1F2724',
        'mint-sidebar-ink': '#F3F5F4',
        'mint-sidebar-muted': '#9CA8A3',
        'mint-canvas': 'var(--bg-canvas)',
        'mint-surface': 'var(--bg-surface)',
        'mint-wash': 'var(--bg-wash)',
        'mint-border': 'var(--border-color)',
        'mint-ink': 'var(--text-ink)',
        'mint-muted': 'var(--text-muted)',
        'mint-emerald': 'var(--accent)',
        'mint-emerald-hover': 'var(--accent-hover)',
        'mint-on-emerald': 'var(--on-accent)',
        'mint-ready': '#34D399',
        'mint-danger': '#DC2626',
        'mint-danger-bg': 'rgba(220, 38, 38, 0.12)',
        // Backward-compat aliases for PersonaSelector / AdminModal
        gpt: {
          sidebar: '#0C0F0E',
          main: 'var(--bg-canvas)',
          hover: 'var(--bg-wash)',
          bubble: 'var(--bg-surface)',
          input: 'var(--bg-surface)',
          border: 'var(--border-color)',
          green: 'var(--accent)',
          greenHover: 'var(--accent-hover)'
        }
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
