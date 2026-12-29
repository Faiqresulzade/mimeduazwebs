const waveColors =
  'radial-gradient(90% 120% at 78% 8%, rgba(30,146,172,.7) 0%, rgba(30,146,172,0) 62%), linear-gradient(115deg, #08657a 0%, #0b6b86 50%, #11557f 100%)';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#0b5c7d',
          blueDark: '#053342',
          /* Əsas düymələr: poster sarısı, üzərində tünd göy yazı */
          yellow: '#f5d547',
          yellowDark: '#e9c42c',
          /* Posterlərdəki qızılı: nazik xətlər, ikonlar */
          gold: '#c9a24a',
          goldLight: '#f1d98a',
          goldBorder: '#e6dcc0',
          navy: '#0d2b45',
          navyDeep: '#063b4c',
          ink: '#26445a',
          slate: '#38566b',
          muted: '#587183',
          faint: '#678092',
          border: '#d3e2e9',
          borderLight: '#e1ebf0',
          bg: '#faf9f5',
          surface: '#ffffff',
          chipBg: '#f3f8fa',
          hoverBg: '#edf5f8',
        },
        live: { bg: '#e7f5f2', text: '#0e7c6b' },
        online: { bg: '#e6f2f7', text: '#053342' },
        video: { bg: '#f0edfd', text: '#4b3fa8' },
        paid: { bg: '#fdf0e7', text: '#a1532a' },
        free: { bg: '#e7f5f2', text: '#0e7c6b' },
        danger: { bg: '#fdf0e7', text: '#8f4520' },
      },
      fontFamily: {
        heading: ['Inter', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 26px rgba(13,43,69,.11)',
        toast: '0 12px 34px rgba(13,43,69,.24)',
      },
      borderRadius: {
        pill: '999px',
      },
      backgroundImage: {
        /* Posterdəki dalğanın tonları: firuzəyi → maviyə çalan işıq → loqonun göyü */
        'brand-tile': waveColors,
      },
      keyframes: {
        marquee: { to: { transform: 'translateX(-50%)' } },
      },
      animation: {
        marquee: 'marquee 30s linear infinite',
      },
      maxWidth: {
        shell: '1120px',
      },
    },
  },
  plugins: [],
}
