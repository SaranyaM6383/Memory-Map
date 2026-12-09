import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Clock,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Orbit,
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/capture', label: 'Capture Memory', icon: PlusCircle },
  { to: '/app/search', label: 'AI Search', icon: Search },
  { to: '/app/galaxy', label: 'Memory Galaxy', icon: Orbit },
  { to: '/app/timeline', label: 'Timeline', icon: Clock },
  { to: '/app/chat', label: 'AI Memory Chat', icon: MessageSquareText },
  { to: '/app/insights', label: 'Insights', icon: BarChart3 },
  { to: '/app/favorites', label: 'Favorites', icon: Heart },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, isDemoSession, capabilities, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link
          to="/"
          className="mb-6 flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-white/5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-gradient-to-br from-[#8B5CF6]/30 to-[#38BDF8]/20 shadow-violet-glow">
            <Orbit className="h-5 w-5 text-[#C4B5FD]" />
          </div>
          <div>
            <span className="font-display text-sm font-bold tracking-tight text-white">
              MEMORYMAP <span className="text-[#38BDF8]">AI</span>
            </span>
            <p className="text-[10px] text-slate-400">Personal Memory Universe</p>
          </div>
        </Link>

        {/* Quick Capture CTA */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            navigate('/app/capture');
          }}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-white shadow-violet-glow transition hover:opacity-95"
        >
          <PlusCircle className="h-4 w-4" />
          Capture Memory
        </button>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'border border-[#8B5CF6]/35 bg-[#8B5CF6]/20 text-white shadow-violet-glow'
                      : 'border border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0 text-[#C4B5FD]" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status & User */}
      <div className="space-y-3 border-t border-white/10 pt-4">
        <div
          className={`rounded-xl border px-3 py-2 text-[11px] ${
            isDemoSession || capabilities?.mode === 'demo'
              ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
              : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-3.5 w-3.5" />
            {isDemoSession
              ? 'Demo Mode (Sample Data)'
              : capabilities?.supabaseConfigured
                ? 'Cloud Vault Connected'
                : 'Local Vault Active'}
          </div>
          <p className="mt-0.5 text-[10px] opacity-80">
            AI: {capabilities?.geminiConfigured ? 'Gemini Connected' : 'Local Extractor'}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{user?.fullName}</p>
            <p className="truncate text-[10px] text-slate-400">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#080B18] text-white">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-white/10 bg-[#0B0F20]/90 backdrop-blur-xl lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="relative h-full w-72 border-r border-white/10 bg-[#0B0F20]"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
              {SidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar on Mobile / Tablet */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#080B18]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-200"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-bold">
            MEMORYMAP <span className="text-[#38BDF8]">AI</span>
          </span>
          <button
            type="button"
            onClick={() => navigate('/app/capture')}
            className="rounded-xl bg-[#8B5CF6] p-2 text-white"
            aria-label="Capture memory"
          >
            <PlusCircle className="h-5 w-5" />
          </button>
        </header>

        <main className="relative flex-1 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="mx-auto max-w-7xl"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
