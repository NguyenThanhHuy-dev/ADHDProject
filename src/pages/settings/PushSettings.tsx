import { errorText } from '../../api/client';
import {
  usePushDevice,
  usePushSettings,
  useSendTestPush,
  useUpdatePushSettings,
} from '../../api/push';
import { showToast } from '../../store/toastStore';
import Setting from './Setting';

/** Push notifications: turn them on for this browser and pick which reminders to get. */
const PushSettings = () => {
  const device = usePushDevice();
  const { data: settings, error } = usePushSettings();
  const update = useUpdatePushSettings();
  const test = useSendTestPush();

  // No switch where it cannot work: say why instead.
  const problem = !device.supported
    ? 'This browser cannot receive push notifications. On iPhone, add the app to your Home Screen first.'
    : settings && !settings.available
      ? 'Notifications are not set up on this server.'
      : !settings && error && errorText(error);
  if (problem)
    return (
      <div className="setting">
        <span>
          <b>Push notifications</b>
          <span className="hint">{problem}</span>
        </span>
      </div>
    );
  if (!settings) return null;

  // Shows the choice at once, while it is being saved.
  const chosen = { ...settings, ...(update.isPending && update.variables) };
  const save = (changes: Parameters<typeof update.mutate>[0]) =>
    update.mutate(changes, {
      onError: (e) => showToast({ message: errorText(e), error: true }),
    });

  return (
    <>
      <Setting
        name="Push notifications"
        hint="Reminders in this browser, even when the app is closed."
        on={device.subscribed}
        busy={device.busy}
        onChange={(on) => void (on ? device.enable() : device.disable())}
      />
      {device.error && (
        <p className="error" role="alert">
          {device.error}
        </p>
      )}
      {device.subscribed && (
        <div className="nested">
          <Setting
            name="Remind me when a task is due within the hour"
            on={chosen.dueReminders}
            onChange={(dueReminders) => save({ dueReminders })}
          />
          <Setting
            name="Tell me when a focus session ends"
            on={chosen.timerEnd}
            onChange={(timerEnd) => save({ timerEnd })}
          />
          <button
            className="link"
            type="button"
            onClick={() => test.mutate()}
            disabled={test.isPending}
          >
            Send a test notification
          </button>
          <p role="status">
            {test.isError
              ? errorText(test.error)
              : test.data &&
                (test.data.sent > 0
                  ? 'Sent. It should appear in a moment.'
                  : 'Nothing was delivered. Turn notifications off and on again.')}
          </p>
        </div>
      )}
    </>
  );
};

export default PushSettings;
