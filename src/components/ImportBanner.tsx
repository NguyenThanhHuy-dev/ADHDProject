import { useState } from 'react';
import { useImportTasks } from '../api/hooks';
import { clearLegacyData, readLegacyTasks } from '../api/legacy';

/** Offers to move tasks saved in this browser (from before accounts) into the signed-in account. */
const ImportBanner = () => {
  const [tasks] = useState(() => readLegacyTasks());
  const [hidden, setHidden] = useState(false);
  const importTasks = useImportTasks();

  if (tasks.length === 0 || hidden) return null;

  return (
    <div className="banner" role="region" aria-label="Import saved tasks">
      <p role={importTasks.isError ? 'alert' : undefined}>
        {importTasks.isError
          ? `Import failed: ${importTasks.error.message}`
          : `Found ${tasks.length} task${tasks.length === 1 ? '' : 's'} saved in this browser. Import them into your account? Points and rewards are earned on the server and are not imported.`}
      </p>
      <button
        className="button"
        type="button"
        disabled={importTasks.isPending}
        onClick={() =>
          importTasks.mutate(tasks, {
            onSuccess: () => {
              clearLegacyData();
              setHidden(true);
            },
          })
        }
      >
        Import
      </button>
      <button
        className="link"
        type="button"
        disabled={importTasks.isPending}
        onClick={() => {
          clearLegacyData();
          setHidden(true);
        }}
      >
        Discard
      </button>
    </div>
  );
};

export default ImportBanner;
