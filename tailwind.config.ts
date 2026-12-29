import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#FFFFFF',
        surface: '#FFFFFF',
        'on-surface': '#18181A',
        'on-background': '#18181A',
        'on-surface-strong': '#000000',
        'on-surface-variant': '#454549',
        'on-surface-muted': '#B7B7BB',
        'surface-container-low': '#FAFAFB',
        'surface-container': '#F5F5F5',
        'surface-container-high': '#E6F4DC',
        overlay: '#C9C1FF4D',
        'overlay-strong': '#C9C1FF33',
        outline: '#E6E6E8',
        primary: '#6C5EDC',
        'on-primary': '#FFFFFF',
        'inverse-surface': '#2F2F31',
        secondary: '#FCB219',
        tertiary: '#7A4D00',
      },
      borderRadius: {
        xs: '5px',
        sm: '8px',
        md: '10px',
        lg: '24px',
        xl: '48px',
        full: '9999px',
      },
      spacing: {
        xs: '4px',
        sm: '7px',
        md: '12px',
        lg: '32px',
        xl: '64px',
        gutter: '12px',
        section: '64px',
        margin: '32px',
        container: '1440px',
      },
      fontFamily: {
        headline: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
        label: ['"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
