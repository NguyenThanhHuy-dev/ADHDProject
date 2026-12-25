import useThemeStore from './themeStore';

describe('theme preferences', () => {
  it('saves the choices so they survive a reload', () => {
    useThemeStore.setState({ darkMode: false, reducedMotion: false });
    useThemeStore.getState().toggleDarkMode();
    useThemeStore.getState().toggleReducedMotion();
    const saved = JSON.parse(localStorage.getItem('ui-preferences')!);
    expect(saved.state).toMatchObject({ darkMode: true, reducedMotion: true });
  });
});
