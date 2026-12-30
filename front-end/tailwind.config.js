import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = join(__dirname, '').replace(/\\/g, '/')

const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: [`${projectRoot}/index.html`, `${projectRoot}/src/**/*.{vue,js,ts,jsx,tsx}`],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        surface: {
          DEFAULT: token('surface'),
          2: token('surface-2'),
          3: token('surface-3'),
        },
        border: token('border'),
        fg: {
          DEFAULT: token('fg'),
          muted: token('fg-muted'),
          subtle: token('fg-subtle'),
        },
        primary: {
          DEFAULT: token('primary'),
          hover: token('primary-hover'),
          fg: token('primary-fg'),
        },
        accent: {
          DEFAULT: token('accent'),
          fg: token('accent-fg'),
        },
        hero: {
          DEFAULT: token('hero'),
          fg: token('hero-fg'),
          muted: token('hero-muted'),
        },
        ink: {
          DEFAULT: token('ink'),
          fg: token('ink-fg'),
          hover: token('ink-hover'),
        },
        gold: token('gold'),
        danger: {
          DEFAULT: token('danger'),
          fg: token('danger-fg'),
          soft: token('danger-soft'),
        },
        success: {
          DEFAULT: token('success'),
          soft: token('success-soft'),
        },
        warning: token('warning'),
        ring: token('ring'),
      },
      fontFamily: {
        sans: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        poppins: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
      spacing: {
        sidebar: '18rem',
      },
      borderRadius: {
        '2.5xl': '1.25rem',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
