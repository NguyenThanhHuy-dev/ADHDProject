import useSoundStore from '../../store/soundStore';
import useThemeStore from '../../store/themeStore';
import PushSettings from './PushSettings';
import Setting from './Setting';

const Settings = () => {
  const { soundEnabled, toggleSound } = useSoundStore();
  const { darkMode, toggleDarkMode, reducedMotion, toggleReducedMotion } = useThemeStore();

  return (
    <div className="settings">
      <h1>Settings</h1>
      <p className="hint">Changes are saved right away.</p>
      <div className="list">
        <Setting
          name="Sound effects"
          hint="When you start, finish or win something."
          on={soundEnabled}
          onChange={toggleSound}
        />
        <PushSettings />
        <Setting name="Dark mode" on={darkMode} onChange={toggleDarkMode} />
        <Setting
          name="Reduce motion"
          hint="Turns off animations, for less distraction."
          on={reducedMotion}
          onChange={toggleReducedMotion}
        />
      </div>
      <p className="hint">Version 1.0.0</p>
    </div>
  );
};

export default Settings;
