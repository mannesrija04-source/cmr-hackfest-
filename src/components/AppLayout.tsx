import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  Cpu,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sliders,
  Sprout,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGreenhouse } from '../context/GreenhouseContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSelector } from './LanguageSelector';
import { ToastNotifications } from './ToastNotifications';

export function AppLayout({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const { user, logout } = useAuth();
  const { alerts, connectionStatus } = useGreenhouse();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unreadCount = alerts.filter((a) => !a.acknowledged).length;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: t.nav.home, icon: Home, end: true },
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/crops', label: t.nav.crops, icon: Sprout },
    { to: '/automation', label: t.nav.automation, icon: Sliders },
    { to: '/alerts', label: t.nav.alerts, icon: Bell, badge: unreadCount },
    { to: '/reports', label: t.nav.reports, icon: BarChart3 },
    { to: '/language', label: t.nav.language, icon: Globe },
    { to: '/profile', label: t.nav.profile, icon: User },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  const primaryBottomItems = [
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/crops', label: t.nav.crops, icon: Sprout },
    { to: '/automation', label: t.nav.automation, icon: Sliders },
    { to: '/alerts', label: t.nav.alerts, icon: Bell, badge: unreadCount },
  ];

  const connectionBadge = () => {
    if (connectionStatus === 'connected') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900">
          <Wifi className="h-3.5 w-3.5 text-emerald-600" />
          <span className="hidden sm:inline">{t.dashboard.espConnected}</span>
        </span>
      );
    }
    if (connectionStatus === 'simulated') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1.5 text-xs font-bold text-teal-900">
          <Cpu className="h-3.5 w-3.5 text-teal-700" />
          <span className="hidden sm:inline">{t.dashboard.espSimulated}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
        <WifiOff className="h-3.5 w-3.5 text-amber-700" />
        <span className="hidden sm:inline">{t.dashboard.espDisconnected}</span>
      </span>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F4FAF6]">
      <ToastNotifications />

      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-emerald-100 bg-white/95 px-4 py-5 shadow-sm lg:flex">
        <Link to="/dashboard" className="flex items-center gap-3 px-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1B4332] text-white shadow-sm">
            <Sprout className="h-6 w-6 text-emerald-300" />
          </div>
          <div>
            <p className="text-lg font-extrabold leading-tight text-[#1B4332]">{t.brand.name}</p>
            <p className="text-xs font-medium text-emerald-700">{t.brand.tagline}</p>
          </div>
        </Link>

        <nav className="mt-6 flex flex-1 flex-col gap-1.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[46px] items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                    isActive
                      ? 'bg-[#1B4332] text-white shadow-sm'
                      : 'text-emerald-950/80 hover:bg-emerald-50 hover:text-emerald-950'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-emerald-100 pt-4">
          {user && (
            <div className="mb-3 rounded-2xl bg-emerald-50/80 px-3.5 py-2.5">
              <p className="truncate text-sm font-bold text-emerald-950">{user.fullName}</p>
              <p className="truncate text-xs text-emerald-800/70">{user.farmName}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-50"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-6">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-emerald-100 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <Link
                to="/dashboard"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332] text-white"
              >
                <Sprout className="h-5 w-5 text-emerald-300" />
              </Link>
              <span className="text-base font-extrabold text-[#1B4332]">{t.brand.name}</span>
            </div>

            <div className="hidden items-center gap-3 lg:flex">
              {connectionBadge()}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="lg:hidden">{connectionBadge()}</div>
              <LanguageSelector compact />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200 bg-white/95 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden"
        aria-label="Mobile bottom navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {primaryBottomItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center rounded-2xl py-2 text-[11px] font-bold transition ${
                    isActive ? 'bg-emerald-100 text-[#1B4332]' : 'text-emerald-950/70'
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 max-w-full truncate px-1">{item.label}</span>
                {item.badge ? (
                  <span className="absolute right-2 top-1 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center rounded-2xl py-2 text-[11px] font-bold text-emerald-950/70 transition hover:bg-emerald-50"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span className="mt-1">{t.nav.more}</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl bg-white p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="text-lg font-extrabold text-[#1B4332]">{t.brand.name}</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-emerald-50 p-2 text-emerald-900"
                  aria-label={t.common.close}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[50px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-bold ${
                          isActive
                            ? 'border-[#1B4332] bg-[#1B4332] text-white'
                            : 'border-emerald-100 bg-emerald-50/50 text-emerald-950'
                        }`
                      }
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleLogout();
                  }}
                  className="flex min-h-[50px] items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700"
                >
                  <LogOut className="h-5 w-5 shrink-0" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
