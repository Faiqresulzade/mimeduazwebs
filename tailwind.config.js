const waveColors =
  'radial-gradient(90% 120% at 78% 8%, rgba(30,146,172,.7) 0%, rgba(30,146,172,0) 62%), linear-gradient(115deg, #08657a 0%, #0b6b86 50%, #11557f 100%)';

/** Rəngin içindəki yumşaq dalğalar: açıq firuzəyi, mavi və tünd zolaqlar blokun ölçüsünə uzanır. */
const waveSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' viewBox='0 0 400 200' preserveAspectRatio='none'><defs><linearGradient id='a'><stop stop-color='#3cc0c4' stop-opacity='.05'/><stop offset='.55' stop-color='#3cc0c4' stop-opacity='.3'/><stop offset='1' stop-color='#3cc0c4' stop-opacity='.04'/></linearGradient><linearGradient id='b'><stop stop-color='#4aa9d8' stop-opacity='.26'/><stop offset='1' stop-color='#4aa9d8' stop-opacity='.03'/></linearGradient></defs><path fill='url(#a)' d='M0 96C80 50 150 62 230 98S350 128 400 74V112C340 164 280 146 215 124S80 92 0 142Z'/><path fill='url(#b)' d='M0 150C70 112 140 122 215 152S340 184 400 142V168C340 204 270 192 205 174S70 152 0 184Z'/><path fill='#053f5c' fill-opacity='.2' d='M0 184C90 148 180 168 250 184S350 200 400 176V200H0Z'/></svg>`;
const waveLines = `url("data:image/svg+xml,${encodeURIComponent(waveSvg).replace(/'/g, '%27')}")`;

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
        'brand-wave': `${waveLines}, ${waveColors}`,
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
