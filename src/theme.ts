import { createTheme } from '@mui/material/styles';

const font = "'Mona Sans Variable', system-ui, sans-serif";

// For the pages still on MUI. Same colors as index.css; goes away with MUI.
export const createAppTheme = (darkMode: boolean, reducedMotion = false) => {
  const mode = darkMode ? 'dark' : 'light';
  const divider = darkMode ? '#352e5c' : '#dcd8ee';

  return createTheme({
    palette: {
      mode,
      primary: { main: darkMode ? '#d3ccff' : '#2a1f6b' },
      secondary: { main: '#ec4899' },
      success: { main: '#10b981' },
      warning: { main: '#f59e0b' },
      error: { main: '#ef4444' },
      background: {
        default: darkMode ? '#14102a' : '#ffffff',
        paper: darkMode ? '#1d1739' : '#ffffff',
      },
      text: {
        primary: darkMode ? '#efecff' : '#1b1446',
        secondary: darkMode ? '#b0a9d6' : '#5a5480',
      },
      divider,
    },
    shape: { borderRadius: 14 },
    ...(reducedMotion && { transitions: { create: () => 'none' } }),
    typography: {
      fontFamily: font,
      h4: {
        fontWeight: 700,
        letterSpacing: '-0.02em',
        fontSize: '1.75rem',
        '@media (min-width:600px)': { fontSize: '2.125rem' },
      },
      h5: { fontWeight: 700, letterSpacing: '-0.01em' },
      h6: { fontWeight: 600, letterSpacing: '-0.01em' },
      subtitle1: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButtonBase: { defaultProps: { disableRipple: reducedMotion } },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: `1px solid ${divider}`,
            boxShadow: 'none',
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 10, paddingInline: 18 },
          sizeLarge: { paddingBlock: 11 },
        },
      },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 20, boxShadow: '0 24px 64px rgba(15,23,42,0.25)' },
        },
      },
      MuiTooltip: {
        styleOverrides: { tooltip: { borderRadius: 8, fontSize: 12, fontWeight: 500 } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: 10 },
        },
      },
    },
  });
};
