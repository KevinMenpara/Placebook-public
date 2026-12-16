import React, { useEffect, useState } from 'react';

import './ServerWake.css';

// The API runs on Render's free tier, which sleeps when idle and can take
// up to a minute to wake. Ping it as soon as the page opens, and if it is
// slow to answer, say so instead of leaving the visitor at a frozen page.
const SHOW_AFTER_MS = 2500;
const GIVE_UP_MS = 90000;

const ServerWake = () => {
  const [state, setState] = useState('checking'); // checking | waking | ready | down

  useEffect(() => {
    let done = false;
    const controller = new AbortController();
    const showTimer = setTimeout(() => !done && setState('waking'), SHOW_AFTER_MS);
    const giveUpTimer = setTimeout(() => {
      if (!done) {
        done = true;
        controller.abort();
        setState('down');
      }
    }, GIVE_UP_MS);

    fetch(`${import.meta.env.REACT_APP_BACKEND_URL}/health`, { signal: controller.signal })
      .then(() => {
        if (!done) {
          done = true;
          setState('ready');
        }
      })
      .catch(() => {
        if (!done) {
          done = true;
          setState('down');
        }
      })
      .finally(() => {
        clearTimeout(showTimer);
        clearTimeout(giveUpTimer);
      });

    return () => {
      done = true;
      controller.abort();
      clearTimeout(showTimer);
      clearTimeout(giveUpTimer);
    };
  }, []);

  if (state === 'checking' || state === 'ready') return null;

  return (
    <div className="server-wake" role="status" aria-live="polite">
      {state === 'waking' ? (
        <>
          <span className="server-wake__dot" aria-hidden="true" />
          Waking the demo server (free hosting sleeps when idle). This can take up to a minute.
        </>
      ) : (
        <>
          The server didn't answer. Please refresh in a minute.
        </>
      )}
    </div>
  );
};

export default ServerWake;
