// Saves the latest value for each key, one request at a time.
//
// queue.set(key, confirmed, latest, send, onFail):
//   `confirmed` is what the server has now (used only for the first call),
//   `latest` the value the UI shows. While a request is in flight, more
//   clicks only change `latest`; when it returns, the newest value is sent if
//   it differs. So fast double clicks never race. If a request fails, the
//   value goes back to the last saved one and onFail(savedValue, error) runs.
export const makeSyncQueue = () => {
  const entries = new Map();

  const set = async (key, confirmed, latest, send, onFail) => {
    let entry = entries.get(key);
    if (!entry) {
      entry = { confirmed, sending: false };
      entries.set(key, entry);
    }
    entry.latest = latest;
    entry.send = send;
    entry.onFail = onFail;
    if (entry.sending) return;

    entry.sending = true;
    while (entry.latest !== entry.confirmed) {
      const target = entry.latest;
      try {
        await entry.send(target);
        entry.confirmed = target;
      } catch (err) {
        entry.latest = entry.confirmed;
        entry.onFail(entry.confirmed, err);
      }
    }
    entries.delete(key);
  };

  return { set };
};
