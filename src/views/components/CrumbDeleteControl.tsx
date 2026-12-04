import { useState } from 'react';

import { ConfirmationSheet } from '@/views/components/ConfirmationSheet';
import { Button } from '@/views/components/ui';
import { deleteCrumb } from '@/viewModels/crumbs';

type Props = {
  crumbId: string;
  onDeleted: () => void;
};

export function CrumbDeleteControl({ crumbId, onDeleted }: Props) {
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await deleteCrumb(crumbId);
      setConfirmVisible(false);
      onDeleted();
    } catch (reason) {
      console.warn(reason);
      setError('Could not delete this crumb. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button label="Delete crumb" variant="secondary" onPress={() => { setError(undefined); setConfirmVisible(true); }} />
      <ConfirmationSheet
        visible={confirmVisible}
        title="Delete this crumb?"
        body="This crumb and its details will be removed from your journal. This can’t be undone."
        confirmLabel="Delete crumb"
        busyLabel="Deleting…"
        busy={busy}
        error={error}
        onCancel={() => setConfirmVisible(false)}
        onConfirm={() => { void remove(); }}
      />
    </>
  );
}
