import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
import { watchInstallPrompt } from "./utils/install";
import { flushOutbox } from "./utils/outbox";

watchInstallPrompt();

// Ticks made offline are sent as soon as the device is back online.
window.addEventListener("online", () => flushOutbox());

// The service worker (public/sw.js) keeps the app shell for offline use.
// Production builds only: in development it would cache Vite's modules.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("Service worker:", error.message));
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
