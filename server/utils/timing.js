// Measures the steps of a request and sends them in a Server-Timing header,
// which Chrome DevTools shows under Network → (request) → Timing.
// Set LOG_TIMING=1 in .env to also print them in the server console.
//
//   const timer = startTimer(res, "tick");
//   const doc = await timer.step("db-update", Model.updateOne(...));
//   timer.done();

export const startTimer = (res, label) => {
  const start = performance.now();
  const steps = [];

  const step = async (name, promise) => {
    const t0 = performance.now();
    try {
      return await promise;
    } finally {
      steps.push([name, performance.now() - t0]);
    }
  };

  const done = () => {
    const total = performance.now() - start;
    const header = [...steps, ["total", total]].map(([n, ms]) => `${n};dur=${ms.toFixed(1)}`).join(", ");
    if (!res.headersSent) res.set("Server-Timing", header);
    if (process.env.LOG_TIMING === "1") {
      console.log(`[timing] ${label}: ${steps.map(([n, ms]) => `${n} ${ms.toFixed(0)}ms`).join(", ")} | total ${total.toFixed(0)}ms`);
    }
  };

  return { step, done };
};
