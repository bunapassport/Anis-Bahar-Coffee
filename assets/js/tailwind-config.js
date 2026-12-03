(function () {
  const isAdmin = document.documentElement.dataset.shell === 'admin';

  if (isAdmin) {
    window.tailwind = window.tailwind || {};
    window.tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            surface: '#131313',
            'surface-dim': '#111111',
            'surface-container-lowest': '#0b0b0b',
            'surface-container-low': '#181818',
            'surface-container': '#202020',
            'surface-container-high': '#282828',
            'surface-container-highest': '#333333',
            'charcoal-dark': '#1a1a1a',
            primary: '#eebd8f',
            'primary-container': '#b68b60',
            'on-primary': '#472a07',
            'on-surface': '#f1efe9',
            'on-surface-variant': '#c5bfb6',
            'muted-gray': '#8f8a82',
            'soft-sand': '#E6D8C8',
            'warm-ivory': '#F4F0E9',
            'outline-variant': 'rgba(255,255,255,0.08)'
          },
          fontFamily: {
            display: ['EB Garamond', 'serif'],
            headline: ['EB Garamond', 'serif'],
            body: ['Manrope', 'sans-serif'],
            mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
          }
        }
      }
    };
    return;
  }

  window.tailwind = window.tailwind || {};
  window.tailwind.config = {
    darkMode: 'class',
    theme: {
      extend: {
        colors: {
          surface: '#131313',
          'surface-tint': '#eebd8f',
          'on-tertiary-container': '#332b20',
          'on-tertiary-fixed-variant': '#4e453a',
          'surface-container': '#1f2020',
          error: '#ffb4ab',
          'soft-sand': '#E6D8C8',
          'primary-fixed-dim': '#eebd8f',
          'on-secondary-fixed-variant': '#474747',
          'surface-container-lowest': '#0e0e0e',
          'inverse-primary': '#7b5730',
          'on-tertiary': '#372f24',
          background: '#131313',
          'on-secondary-fixed': '#1b1c1c',
          'tertiary-container': '#9e9284',
          'charcoal-dark': '#242424',
          'on-error': '#690005',
          primary: '#eebd8f',
          'tertiary-fixed-dim': '#d2c4b5',
          'primary-container': '#b68b60',
          'outline-variant': '#50453b',
          'muted-gray': '#8B8883',
          tertiary: '#d2c4b5',
          'surface-container-high': '#2a2a2a',
          'error-container': '#93000a',
          'surface-variant': '#353535',
          'surface-bright': '#393939',
          'surface-dim': '#131313',
          'on-background': '#e4e2e1',
          'on-tertiary-fixed': '#211a11',
          'secondary-fixed-dim': '#c8c6c6',
          'on-primary-fixed-variant': '#61401b',
          'on-secondary': '#303030',
          'inverse-on-surface': '#303030',
          'on-primary-container': '#422604',
          secondary: '#c8c6c6',
          'on-surface': '#e4e2e1',
          'pure-white': '#FFFFFF',
          'warm-ivory': '#F4F0E9',
          'on-error-container': '#ffdad6',
          'surface-container-low': '#1b1c1c',
          'surface-container-highest': '#353535',
          outline: '#9c8e83',
          'inverse-surface': '#e4e2e1',
          'secondary-fixed': '#e4e2e2',
          'secondary-container': '#494949',
          'on-secondary-container': '#b9b8b8',
          'on-surface-variant': '#d3c4b7',
          'tertiary-fixed': '#efe0d0'
        },
        borderRadius: { DEFAULT: '0.25rem', lg: '0.5rem', xl: '0.75rem', full: '9999px' },
        spacing: {
          'space-3xl': '6.5rem',
          'margin-desktop': '4rem',
          margin: '1.25rem',
          'gutter-desktop': '2.5rem',
          'space-md': '1rem',
          gutter: '1.5rem',
          'space-sm': '0.5rem',
          'space-lg': '1.5rem',
          'space-2xl': '4rem',
          'space-xl': '2.5rem',
          'margin-tablet': '2.5rem',
          'space-xs': '0.25rem'
        },
        fontFamily: {
          'headline-md': ['EB Garamond'],
          display: ['EB Garamond'],
          'headline-sm': ['EB Garamond'],
          'body-md': ['Manrope'],
          'label-md': ['Manrope'],
          'body-sm': ['Manrope'],
          'body-lg': ['Manrope'],
          'display-mobile': ['EB Garamond'],
          'headline-lg': ['EB Garamond'],
          'title-md': ['Manrope'],
          'title-lg': ['Manrope'],
          'label-sm': ['Manrope'],
          'headline-lg-mobile': ['EB Garamond']
        },
        fontSize: {
          'headline-md': ['2.25rem', { lineHeight: '1.25', fontWeight: '400' }],
          display: ['4.5rem', { lineHeight: '1.05', letterSpacing: '-0.02em', fontWeight: '400' }],
          'headline-sm': ['1.5rem', { lineHeight: '1.35', fontWeight: '500' }],
          'body-md': ['0.9375rem', { lineHeight: '1.6', fontWeight: '400' }],
          'label-md': [
            '0.75rem',
            { lineHeight: '1.2', letterSpacing: '0.12em', fontWeight: '600' }
          ],
          'body-sm': ['0.8125rem', { lineHeight: '1.5', fontWeight: '400' }],
          'body-lg': ['1.125rem', { lineHeight: '1.6', fontWeight: '400' }],
          'display-mobile': [
            '2.75rem',
            { lineHeight: '1.1', letterSpacing: '-0.01em', fontWeight: '400' }
          ],
          'headline-lg': [
            '3.25rem',
            { lineHeight: '1.15', letterSpacing: '-0.015em', fontWeight: '400' }
          ],
          'title-md': ['1.125rem', { lineHeight: '1.45', fontWeight: '500' }],
          'title-lg': [
            '1.25rem',
            { lineHeight: '1.4', letterSpacing: '-0.01em', fontWeight: '600' }
          ],
          'label-sm': [
            '0.6875rem',
            { lineHeight: '1.2', letterSpacing: '0.14em', fontWeight: '600' }
          ],
          'headline-lg-mobile': [
            '2.125rem',
            { lineHeight: '1.2', letterSpacing: '-0.01em', fontWeight: '400' }
          ]
        }
      }
    }
  };
})();
