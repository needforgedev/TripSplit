import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { usePrefs, setPrefs } from '../lib/prefs';
import { useProfile, useUpdateProfile } from '../lib/queries';
import { DEMO_MODE } from '../lib/supabase';
import { Pill, SectionCard } from '../components/ui';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD'];

export default function SettingsPage() {
  const prefs = usePrefs();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const [workspace, setWorkspace] = useState(prefs.workspaceName);
  const [saved, setSaved] = useState(false);

  const currency = DEMO_MODE ? prefs.defaultCurrency : (profile?.defaultCurrency ?? 'USD');

  function changeCurrency(next: string) {
    // Mirror into local prefs either way so the new-trip wizard default follows.
    setPrefs({ defaultCurrency: next });
    if (!DEMO_MODE) updateProfile.mutate({ defaultCurrency: next });
  }

  function saveWorkspace() {
    setPrefs({ workspaceName: workspace.trim() });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  function exportJson() {
    const dump = {
      data: JSON.parse(window.sessionStorage.getItem('tripsplit:v1') ?? '{"trips":[],"expenses":[]}'),
      prefs: JSON.parse(window.sessionStorage.getItem('tripsplit:prefs') ?? '{}'),
      exportedAt: new Date().toISOString(),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'tripsplit-session.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function clearAll() {
    if (window.confirm('Clear every trip, expense and preference from this session?')) {
      window.sessionStorage.clear();
      window.location.href = '/dashboard';
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-0.5 text-sm text-stone-500">Workspace preferences for this session.</p>
      </div>

      <SectionCard title="Workspace">
        <div className="space-y-4">
          <label className="block max-w-md">
            <span className="label">Workspace name</span>
            <div className="flex gap-2">
              <input
                className="input"
                value={workspace}
                onChange={(e) => setWorkspace(e.target.value)}
                placeholder="Your team or group name"
              />
              <button type="button" onClick={saveWorkspace} className="btn-primary shrink-0">
                {saved ? 'Saved' : 'Save'}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-stone-400">Shown as the dashboard title.</p>
          </label>
          <label className="block max-w-xs">
            <span className="label">Default currency for new trips</span>
            <select
              className="input"
              value={currency}
              onChange={(e) => changeCurrency(e.target.value)}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {!DEMO_MODE && (
              <p className="mt-1.5 text-xs text-stone-400">Saved to your account.</p>
            )}
          </label>
        </div>
      </SectionCard>

      <SectionCard title="Appearance & accessibility">
        <ul className="space-y-3 text-sm">
          <li className="flex items-center justify-between">
            <span>
              Theme
              <span className="block text-xs text-stone-400">Dark mode arrives in Phase 2.</span>
            </span>
            <Pill tone="blue">Light</Pill>
          </li>
          <li className="flex items-center justify-between">
            <span>
              Reduced motion
              <span className="block text-xs text-stone-400">
                Follows your system setting automatically.
              </span>
            </span>
            <Pill tone="stone">System</Pill>
          </li>
          <li className="flex items-center justify-between">
            <span>
              Language
              <span className="block text-xs text-stone-400">
                Currency formatting follows your browser locale.
              </span>
            </span>
            <Pill tone="stone">Auto</Pill>
          </li>
        </ul>
      </SectionCard>

      {DEMO_MODE && (
      <SectionCard title="Data">
        <div className="space-y-3">
          <button type="button" onClick={exportJson} className="btn-secondary w-full justify-start">
            <Download className="size-4" aria-hidden /> Export session data (JSON)
          </button>
          <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
            <p className="text-sm font-semibold text-red-800">Clear session data</p>
            <p className="mt-1 text-xs text-red-700">
              Removes every trip, expense and preference. A new browser session always starts
              empty anyway — this just does it now.
            </p>
            <button
              type="button"
              onClick={clearAll}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="size-4" aria-hidden /> Clear everything
            </button>
          </div>
          <p className="text-xs text-stone-400">
            Demo build: data lives in sessionStorage only. Sign in on the real build to sync
            trips across devices.
          </p>
        </div>
      </SectionCard>
      )}
    </div>
  );
}
