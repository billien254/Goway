'use client';

import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
function isOffline() { return !navigator.onLine; }
function serverSnapshot() { return false; }

export function PilotInstall() {
  const offline = useSyncExternalStore(subscribe, isOffline, serverSnapshot);
  return <>
    <div role="status" aria-live="polite" className="connection-notice">
      {offline
        ? 'Browser reports no connection. An already open sample may still be explored; reconnect before reopening or refreshing. No offline navigation or live data.'
        : 'Internet required to open or refresh this pilot. No offline navigation or live data.'}
    </div>
    <details className="install-help">
      <summary>Install this web pilot</summary>
      <p>Android or desktop Chrome/Edge: look for Install app or Add to home screen in the browser menu. On iPhone: open in Safari, choose Share, then Add to Home Screen. Options vary by browser and device.</p>
      <p>No app-store download, signup, payment or location access is needed for the fictional preview. The installed shortcut still needs a connection to reopen the app.</p>
    </details>
  </>;
}
