import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { reducer } from './reducer.js';
import { SCHEMA_VERSION, seedState } from './seed.js';
import { BACKEND } from './backend.js';
import { demoNow, hhmm } from '../hooks.js';

/**
 * The app's one store of shared records.
 *
 * Local mode (no Supabase keys): the records live in this browser's localStorage, so they survive a
 * refresh, and every open tab stays in step. Sign in as a student in one tab and a lecturer in another,
 * and a check-in in the first appears in the second.
 *
 * Supabase mode (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set): the signed-in user's rows are
 * loaded from the database (row-level security decides which), every action is sent to the server,
 * and realtime changes are pulled back in. See remote.js.
 */
const KEY = 'rollcall:store';

function readLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.version === SCHEMA_VERSION) return { passes: [], enrolments: [], ...saved };
  } catch {
    /* corrupt or missing: fall through to a fresh seed */
  }
  return seedState();
}

export function useStore(session) {
  const [state, rawDispatch] = useReducer(reducer, undefined, BACKEND === 'local' ? readLocal : emptyState);
  const [status, setStatus] = useState(BACKEND === 'local' ? 'ready' : 'loading'); // loading | ready | error
  const remote = useRef(null);
  const reload = useRef(null);
  const fromStorage = useRef(false);

  /* ---- Local: save on every change, follow other tabs ---- */
  useEffect(() => {
    if (BACKEND !== 'local') return;
    if (fromStorage.current) {
      fromStorage.current = false;
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [state]);

  useEffect(() => {
    if (BACKEND !== 'local') return;
    const onStorage = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      try {
        const next = JSON.parse(e.newValue);
        if (next?.version !== SCHEMA_VERSION) return;
        fromStorage.current = true;
        rawDispatch({ type: 'reset', state: next });
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /* ---- Supabase: load what this user may see, then follow realtime ---- */
  useEffect(() => {
    if (BACKEND !== 'supabase' || !session) return undefined;
    let stop = () => {};
    let cancelled = false;
    setStatus('loading');
    import('./remote.js')
      .then(async (mod) => {
        remote.current = mod;
        const load = async () => {
          const next = await mod.loadState(session);
          if (!cancelled) rawDispatch({ type: 'reset', state: next });
        };
        reload.current = load;
        await load();
        if (cancelled) return;
        setStatus('ready');
        stop = mod.subscribe(load);
      })
      .catch((err) => {
        console.error('RollCall: could not load from Supabase', err);
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
      stop();
    };
  }, [session]);

  /** Apply an action locally at once, and send it to the server when connected. */
  const dispatch = useCallback(
    (action) => {
      const a = { at: hhmm(demoNow()), by: session ? { id: session.user.id, name: session.user.name, role: session.role } : null, ...action };
      rawDispatch(a);
      if (BACKEND === 'supabase') {
        remote.current
          ?.send(a)
          .then((r) => r?.reload && reload.current?.())
          .catch((err) => {
          console.error('RollCall: the server refused a change', a.type, err);
          setStatus('error');
        });
      }
    },
    [session],
  );

  const resetDemo = useCallback(() => {
    if (BACKEND !== 'local') return;
    localStorage.removeItem(KEY);
    rawDispatch({ type: 'reset', state: seedState() });
  }, []);

  return { state, dispatch, status, resetDemo };
}

function emptyState() {
  return { version: SCHEMA_VERSION, staff: [], courses: [], timetable: [], events: [], logs: [], excuses: [], excuseRules: {}, joinRequests: [], flags: [], passes: [], enrolments: [] };
}
