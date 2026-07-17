import { useNavigate } from 'react-router-dom';
import { formatCents } from '../domain/money';
import { TEMPLATES } from '../lib/templates';
import { categoryMeta } from '../ui/categories';
import { getPrefs } from '../lib/prefs';

export default function TemplatesPage() {
  const navigate = useNavigate();
  const currency = getPrefs().defaultCurrency;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Templates</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Start a trip pre-configured for how your group actually travels.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="card card-hover flex flex-col p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-blue-50 text-2xl">
                <span aria-hidden>{t.emoji}</span>
              </span>
              <div>
                <h2 className="font-semibold">{t.name}</h2>
                <p className="text-xs text-stone-500">
                  Suggested budget {formatCents(t.suggestedBudgetCents, currency)}
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-stone-600">{t.blurb}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {t.categories.map((c) => {
                const meta = categoryMeta(c);
                return (
                  <span key={c} className="pill bg-stone-100 text-stone-600">
                    <span aria-hidden>{meta.emoji}</span> {meta.label}
                  </span>
                );
              })}
            </div>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-blue-700">Packing list</summary>
              <ul className="mt-2 list-inside list-disc space-y-0.5 text-stone-600">
                {t.packing.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </details>
            <button
              type="button"
              onClick={() => navigate('/trips/new', { state: { template: t.id } })}
              className="btn-primary mt-4"
            >
              Use template
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
