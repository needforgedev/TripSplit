import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Divide,
  Handshake,
  ReceiptText,
} from 'lucide-react';

const FEATURES = [
  {
    icon: ReceiptText,
    tint: 'bg-blue-50 text-blue-700',
    title: 'Track everything',
    text: 'Hotels, vans, entry fees, team dinners — every expense on one card, in one place.',
  },
  {
    icon: Divide,
    tint: 'bg-amber-50 text-amber-600',
    title: 'Split it fairly',
    text: 'Equal, by percentage, or custom shares — exact to the cent, every single time.',
  },
  {
    icon: Handshake,
    tint: 'bg-emerald-50 text-emerald-700',
    title: 'Settle in fewer payments',
    text: 'We do the math and suggest the minimum payments that zero everyone out.',
  },
  {
    icon: BarChart3,
    tint: 'bg-violet-50 text-violet-700',
    title: 'See the whole season',
    text: 'Roll every trip into one number — what the season actually costs your family.',
  },
];

const STEPS = [
  { n: '1', title: 'Create a trip', text: 'Name it, add the families, set a budget.' },
  { n: '2', title: 'Add expenses as you go', text: 'Whoever pays, logs it — takes ten seconds.' },
  { n: '3', title: 'Settle up once', text: 'One screen shows exactly who pays whom.' },
];

const FAQS = [
  {
    q: 'Is this a real product?',
    a: 'This is the working demo build. Everything you see — trips, splits, balances, season totals — is fully functional and runs in your browser.',
  },
  {
    q: 'Where is my data stored?',
    a: 'In this browser session only. Nothing leaves your device, and a new session starts fresh. Accounts and team sync arrive with the full launch.',
  },
  {
    q: 'How is TripSplit different from Splitwise?',
    a: 'Splitwise splits a bill. TripSplit tracks a season: budgets per trip, settlement suggestions, and a season dashboard that shows what travel ball actually cost.',
  },
  {
    q: 'What does it cost?',
    a: 'The core product is free: unlimited trips, members, splits and exports. Premium adds templates, receipt scanning, optimization and payment links for $4.99/mo.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <span className="text-lg font-bold tracking-tight text-blue-700">✈️ TripSplit</span>
          <nav className="hidden items-center gap-6 text-sm font-medium text-stone-600 md:flex">
            <a href="#how-it-works" className="hover:text-stone-900">
              How it works
            </a>
            <a href="#features" className="hover:text-stone-900">
              Features
            </a>
            <a href="#pricing" className="hover:text-stone-900">
              Pricing
            </a>
            <a href="#faq" className="hover:text-stone-900">
              FAQ
            </a>
          </nav>
          <Link to="/dashboard" className="btn-primary">
            Open the app
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/80 via-stone-50 to-stone-50">
        <div
          aria-hidden
          className="absolute -top-24 -right-24 size-96 rounded-full bg-blue-100/70 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 pt-32 pb-20 md:grid-cols-2 md:pt-40 md:pb-28">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-xs font-semibold text-blue-700">
              ⚾ Built for youth sports families
            </p>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-balance md:text-5xl">
              Never wonder where your travel sports money went.
            </h1>
            <p className="mt-5 max-w-md text-lg text-stone-600">
              Track every trip. Split every expense. See what the season actually cost.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/trips/new" className="btn-primary px-6 py-3">
                Start free <ArrowRight className="size-4" aria-hidden />
              </Link>
              <a href="#how-it-works" className="btn-secondary px-6 py-3">
                See how it works
              </a>
            </div>
            <p className="mt-4 text-xs text-stone-400">
              Free to try · no sign-up · your data stays in this browser session
            </p>
          </div>

          {/* Abstract app preview — shapes only, no sample data */}
          <div className="relative mx-auto w-full max-w-sm" aria-hidden>
            <div className="rotate-1 rounded-3xl border border-stone-200 bg-white p-5 shadow-lift">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Settle up</p>
                <span className="pill bg-emerald-50 text-emerald-700">fewer payments</span>
              </div>
              <div className="mt-4 space-y-2">
                {[
                  { from: 'bg-amber-200', fromW: 'w-14', toW: 'w-10', amountW: 'w-12' },
                  { from: 'bg-violet-200', fromW: 'w-10', toW: 'w-10', amountW: 'w-9' },
                ].map((row, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-2xl bg-stone-50 px-3 py-3"
                  >
                    <span className="flex items-center gap-2">
                      <span className={`size-6 rounded-full ${row.from}`} />
                      <span className={`h-2.5 rounded-full bg-stone-200 ${row.fromW}`} />
                      <span className="text-stone-400">→</span>
                      <span className="size-6 rounded-full bg-blue-200" />
                      <span className={`h-2.5 rounded-full bg-stone-200 ${row.toW}`} />
                    </span>
                    <span className={`h-2.5 rounded-full bg-stone-300 ${row.amountW}`} />
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-2xl bg-blue-50 py-2.5 text-center text-sm font-semibold text-blue-700">
                Copy payment summary
              </div>
            </div>
            <div className="absolute -bottom-9 -left-5 -rotate-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-soft">
              <p className="text-xs text-stone-500">Season overview</p>
              <div className="mt-1.5 flex items-end gap-1">
                {[10, 18, 14, 24, 20].map((h, i) => (
                  <span
                    key={i}
                    className="w-2.5 rounded-sm bg-blue-600"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <figure className="rounded-3xl bg-stone-900 px-8 py-12 text-center md:px-16">
          <blockquote className="mx-auto max-w-2xl text-xl font-medium text-balance text-white md:text-2xl">
            “What he spent on travel ball would pay for his son's tuition.”
          </blockquote>
          <figcaption className="mt-4 text-sm text-stone-400">
            — a travel-sports parent, on X · July 2026
          </figcaption>
          <p className="mx-auto mt-6 max-w-xl text-sm text-stone-300">
            Group travel costs are out of control. Seeing where the money goes — trip by trip,
            season by season — is the first step to fixing it.
          </p>
        </figure>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-8 md:py-12">
        <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">
          Three steps, zero spreadsheets
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.n} className="card p-6">
              <span className="flex size-8 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white">
                {step.n}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm text-stone-600">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">
            Everything the team parent group needs
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="card card-hover p-6">
                <span
                  className={`flex size-11 items-center justify-center rounded-2xl ${f.tint}`}
                  aria-hidden
                >
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1 text-sm text-stone-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-16 md:py-20">
        <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">
          Simple pricing
        </h2>
        <div className="mx-auto mt-10 grid max-w-3xl gap-6 md:grid-cols-2">
          <div className="card flex flex-col p-7">
            <h3 className="font-semibold">Free</h3>
            <p className="mt-1 text-3xl font-extrabold">
              $0<span className="text-sm font-medium text-stone-500"> / forever</span>
            </p>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-stone-600">
              <li>✓ Unlimited trips &amp; members</li>
              <li>✓ All three split methods</li>
              <li>✓ Settle-up suggestions</li>
              <li>✓ Season dashboard &amp; insights</li>
              <li>✓ CSV export</li>
            </ul>
            <Link to="/trips/new" className="btn-primary mt-6">
              Start now
            </Link>
          </div>
          <div className="flex flex-col rounded-3xl border-2 border-blue-600 bg-white p-7 shadow-soft">
            <h3 className="flex items-center justify-between font-semibold">
              Premium
              <span className="pill bg-blue-50 text-blue-700">Coming soon</span>
            </h3>
            <p className="mt-1 text-3xl font-extrabold">
              $4.99<span className="text-sm font-medium text-stone-500"> / month</span>
            </p>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-stone-600">
              <li>✓ Youth sports trip templates</li>
              <li>✓ Cost optimization suggestions</li>
              <li>✓ Receipt scanning (OCR)</li>
              <li>✓ Stripe payment links</li>
              <li>✓ Everything in Free</li>
            </ul>
            <span className="btn-secondary mt-6 cursor-default text-stone-400">
              Join the waitlist at launch
            </span>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-6 py-16 md:py-20">
        <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">
          Frequently asked
        </h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="card group p-5">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">
                {f.q}
              </summary>
              <p className="mt-2 text-sm text-stone-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-6 py-10 text-center">
          <span className="text-lg font-bold tracking-tight text-blue-700">✈️ TripSplit</span>
          <nav className="flex gap-5 text-sm text-stone-500">
            <Link to="/dashboard" className="hover:text-blue-700">
              Dashboard
            </Link>
            <Link to="/trips" className="hover:text-blue-700">
              Trips
            </Link>
            <Link to="/season" className="hover:text-blue-700">
              Season
            </Link>
          </nav>
          <p className="text-xs text-stone-400">
            Demo build — your data lives only in this browser session. © 2026 NeedForge
          </p>
        </div>
      </footer>
    </div>
  );
}
