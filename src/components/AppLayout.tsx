import { useState, type FormEvent } from 'react';
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  Bell,
  CalendarRange,
  CreditCard,
  FileText,
  LayoutDashboard,
  LayoutTemplate,
  Lightbulb,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Plus,
  ReceiptText,
  Search,
  Settings,
  User,
  UserPlus,
} from 'lucide-react';
import { useBundles, useProfile } from '../lib/queries';
import { usePrefs } from '../lib/prefs';
import { useAuth, useSession } from '../lib/auth';
import { DEMO_MODE } from '../lib/supabase';
import { Avatar } from './ui';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/trips', label: 'Trips', icon: Plane },
  { to: '/season', label: 'Season', icon: CalendarRange },
  { to: '/expenses', label: 'Expenses', icon: ReceiptText },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/templates', label: 'Templates', icon: LayoutTemplate },
  { to: '/insights', label: 'Insights', icon: Lightbulb },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_NAV = NAV.filter((n) =>
  ['/dashboard', '/trips', '/season', '/payments', '/settings'].includes(n.to),
);

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(
    () => window.sessionStorage.getItem('tripsplit:sidebar') === 'collapsed',
  );
  const location = useLocation();
  const { session, loading } = useSession();

  // Signed-out users never see the app (demo mode skips auth entirely).
  if (!DEMO_MODE) {
    if (loading) {
      return (
        <div className="grid min-h-dvh place-items-center bg-stone-50">
          <div className="skeleton h-28 w-72" />
        </div>
      );
    }
    if (!session) return <Navigate to="/login" replace />;
  }

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    window.sessionStorage.setItem('tripsplit:sidebar', next ? 'collapsed' : 'open');
  }

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      {/* Sidebar (desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-stone-200 bg-white transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className={`flex h-16 items-center px-5 ${collapsed ? 'justify-center px-0' : ''}`}>
          <Link to="/" className="text-lg font-bold tracking-tight text-blue-700">
            {collapsed ? '✈️' : '✈️ TripSplit'}
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  collapsed ? 'justify-center px-0' : ''
                } ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
                }`
              }
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              {!collapsed && label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-stone-200 p-3">
          <button
            type="button"
            onClick={toggleSidebar}
            className={`btn-ghost w-full ${collapsed ? 'justify-center' : 'justify-start'}`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-[18px]" aria-hidden />
            ) : (
              <>
                <PanelLeftClose className="size-[18px]" aria-hidden />
                Collapse
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className={`transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <TopBar />
        <main
          key={location.pathname}
          className="page-enter mx-auto w-full max-w-[1280px] px-4 py-8 pb-28 sm:px-6 lg:px-8 lg:pb-12"
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {MOBILE_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
                  isActive ? 'text-blue-700' : 'text-stone-500'
                }`
              }
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Floating add-expense button (mobile) */}
      <Link
        to="/expenses/new"
        aria-label="Add expense"
        className="fixed right-4 bottom-20 z-30 flex size-14 items-center justify-center rounded-full bg-blue-700 text-white shadow-lift transition hover:bg-blue-800 lg:hidden"
      >
        <Plus className="size-6" aria-hidden />
      </Link>
    </div>
  );
}

function TopBar() {
  const navigate = useNavigate();
  const { tripId } = useParams();
  const { data: bundles = [] } = useBundles();
  const prefs = usePrefs();
  const { session } = useSession();
  const { data: profile } = useProfile();
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const displayName = DEMO_MODE
    ? prefs.displayName
    : profile?.displayName || session?.user.email || '';

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    if (query.trim()) navigate(`/expenses?q=${encodeURIComponent(query.trim())}`);
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="text-lg font-bold tracking-tight text-blue-700 lg:hidden">
          ✈️
        </Link>
        <form onSubmit={submitSearch} className="relative min-w-0 flex-1 lg:max-w-sm" role="search">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone-400"
            aria-hidden
          />
          <input
            className="input pl-10"
            placeholder="Search expenses…"
            aria-label="Search expenses"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {bundles.length > 0 && (
            <select
              aria-label="Switch trip"
              className="input hidden w-44 md:block"
              value={tripId ?? ''}
              onChange={(e) => e.target.value && navigate(`/trips/${e.target.value}`)}
            >
              <option value="">Jump to trip…</option>
              {bundles.map(({ trip }) => (
                <option key={trip.id} value={trip.id}>
                  {trip.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={copyInvite} className="btn-secondary hidden xl:inline-flex">
            <UserPlus className="size-4" aria-hidden />
            {copied ? 'Link copied' : 'Invite'}
          </button>
          <Link to="/notifications" className="btn-ghost" aria-label="Notifications">
            <Bell className="size-[18px]" aria-hidden />
          </Link>
          <AccountMenu displayName={displayName} email={session?.user.email} />
        </div>
      </div>
    </header>
  );
}

function AccountMenu({ displayName, email }: { displayName: string; email?: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { signOut } = useAuth();

  if (DEMO_MODE) {
    return (
      <Link to="/profile" aria-label="Your profile">
        <Avatar name={displayName || '?'} />
      </Link>
    );
  }

  async function handleSignOut() {
    setOpen(false);
    await signOut();
    navigate('/login');
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <Avatar name={displayName || '?'} />
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="card absolute right-0 z-20 mt-2 w-60 p-2">
            <p className="truncate px-3 pt-2 pb-1 text-xs text-stone-400">{email}</p>
            <Link
              to="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              <User className="size-4" aria-hidden /> Profile
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
