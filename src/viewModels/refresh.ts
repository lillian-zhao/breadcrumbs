type Refresher = () => Promise<void>;

/** Loaders for whatever is on screen right now. `useAsync` adds itself while its screen is focused. */
const refreshers = new Set<Refresher>();

/** Add a loader to pull-to-refresh. Returns a function that removes it. */
export function registerRefresher(refresher: Refresher): () => void {
  refreshers.add(refresher);
  return () => {
    refreshers.delete(refresher);
  };
}

/** Re-run every registered loader; resolves once they have all finished. */
export async function refreshAll(): Promise<void> {
  await Promise.all([...refreshers].map((refresher) => refresher()));
}
