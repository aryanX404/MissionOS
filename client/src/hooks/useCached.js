import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { load, peek, subscribe, write } from "../utils/cache";

// [data, setData, { loading, error, refresh }] for one cached API read.
// Shows cached data at once (if any) and refreshes it in the background.
// setData(updater) changes the cached copy too.
const useCached = (key, fetcher) => {
  const data = useSyncExternalStore(
    useCallback((onChange) => subscribe(key, onChange), [key]),
    () => peek(key),
  );
  const [error, setError] = useState("");

  useEffect(() => {
    load(key, fetcher).catch((err) => setError(err.message));
    // The fetcher is the same for a key; reloading on every render would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const setData = useCallback((updater) => write(key, updater), [key]);
  const refresh = useCallback(() => load(key, fetcher), [key, fetcher]);

  return [data, setData, { loading: data === undefined && !error, error, refresh }];
};

export default useCached;
