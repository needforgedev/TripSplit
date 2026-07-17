import { useSyncExternalStore } from 'react';

export interface Prefs {
  displayName: string;
  workspaceName: string;
  defaultCurrency: string;
}

const KEY = 'tripsplit:prefs';
const DEFAULTS: Prefs = { displayName: '', workspaceName: '', defaultCurrency: 'USD' };
const EVENT = 'tripsplit:prefs-changed';

let cache: Prefs | null = null;

export function getPrefs(): Prefs {
  if (cache) return cache;
  let loaded: Prefs;
  try {
    loaded = { ...DEFAULTS, ...JSON.parse(window.sessionStorage.getItem(KEY) ?? '{}') };
  } catch {
    loaded = { ...DEFAULTS };
  }
  cache = loaded;
  return loaded;
}

export function setPrefs(patch: Partial<Prefs>): void {
  cache = { ...getPrefs(), ...patch };
  window.sessionStorage.setItem(KEY, JSON.stringify(cache));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs);
}
