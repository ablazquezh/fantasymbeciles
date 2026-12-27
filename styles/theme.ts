import { createTheme } from '@mui/material/styles'

// Brand red taken from the logo (public/static/weblogo.png)
const BRAND_RED = '#C80000'

export default createTheme({
  palette: {
    background: {
      default: '#f3f4f6',
      paper: '#fff',
    },
    primary: {
      main: BRAND_RED,
      dark: '#9A0000',
      contrastText: '#fff',
    },
  },
  shape: {
    borderRadius: 10,
  },
  typography: {
    allVariants: {
      color: '#444',
    },
  },
  components: {
    // Dark header with a red edge, so the logo (white outline) pops
    MuiAppBar: {
      styleOverrides: {
        colorPrimary: {
          background: 'linear-gradient(180deg, #232323 0%, #0e0e0e 100%)',
          borderBottom: `3px solid ${BRAND_RED}`,
          boxShadow: '0 4px 14px rgba(0,0,0,.35)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { fontWeight: 600, letterSpacing: '.04em' },
        containedPrimary: { boxShadow: '0 2px 6px rgba(200,0,0,.35)' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { boxShadow: '0 2px 12px rgba(0,0,0,.08)' },
      },
    },
  },
})
