import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Bus,
  Gauge,
  LogOut,
  User as UserIcon,
  Menu,
  X,
  ChevronDown,
  Building2,
  Building,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from './UI';

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  match?: (pathname: string) => boolean;
}

const govLinks: NavItem[] = [
  { name: 'Transit Overview', path: '/gov/overview', icon: LayoutDashboard },
  { name: 'Demand & Corridors', path: '/gov/demand', icon: TrendingUp },
  { name: 'Operator Monitoring', path: '/gov/operators', icon: ShieldCheck },
  { name: 'Public Complaints', path: '/gov/complaints', icon: AlertTriangle },
  { name: 'Export & Audits', path: '/gov/export', icon: FileText },
];

const ownerLinks: NavItem[] = [
  { name: 'Fleet Overview', path: '/owner/fleet', icon: Bus },
  {
    name: 'Live Bus Monitor',
    path: '/owner/bus/bus-thikana-2345',
    icon: Gauge,
    match: (pathname) => pathname.startsWith('/owner/bus'),
  },
  { name: 'Demand & Scheduling', path: '/owner/demand', icon: TrendingUp },
  { name: 'Fleet Complaints', path: '/owner/complaints', icon: AlertTriangle },
];

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role, logout, switchRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
    setRoleDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setRoleDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (item: NavItem) =>
    item.match ? item.match(location.pathname) : location.pathname === item.path;

  const navLinks = role === 'government' ? govLinks : ownerLinks;

  const handleSwitchRole = async (next: 'government' | 'bus_owner') => {
    setRoleDropdownOpen(false);
    await switchRole(next);
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg">
      <header className="no-print sticky top-0 z-40 border-b border-neutral-200 bg-white/95 shadow-2xs backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-pothe text-base font-extrabold text-white shadow-xs">
                প
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-base font-extrabold tracking-tight text-neutral-900">
                    Pothe
                  </span>
                  <span className="hidden rounded-full border border-pothe-200 bg-pothe-50 px-2 py-0.5 text-[10px] font-bold text-pothe-800 sm:inline">
                    Intelligence Portal
                  </span>
                </div>
                <p className="hidden truncate text-[11px] font-medium text-neutral-500 sm:block">
                  Dhaka smart transit monitoring &amp; demand prediction
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setRoleDropdownOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={roleDropdownOpen}
                className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-bold text-neutral-900 shadow-2xs transition-colors hover:bg-neutral-50"
              >
                {role === 'government' ? (
                  <>
                    <Building2 className="h-4 w-4 text-pothe" aria-hidden="true" />
                    <span className="hidden sm:inline">Gov Authority (DTCA)</span>
                    <span className="sm:hidden">Gov</span>
                  </>
                ) : (
                  <>
                    <Building className="h-4 w-4 text-pothe" aria-hidden="true" />
                    <span className="hidden sm:inline">Bus Operator ({user?.company || 'Thikana'})</span>
                    <span className="sm:hidden">Owner</span>
                  </>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
              </button>

              {roleDropdownOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close role menu"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setRoleDropdownOpen(false)}
                  />
                  <div className="absolute right-0 z-50 mt-1 w-72 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1.5 shadow-popover">
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      Switch active role
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchRole('government')}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-neutral-50',
                        role === 'government' && 'bg-pothe-50/70'
                      )}
                    >
                      <span className="flex items-start gap-2">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-pothe" aria-hidden="true" />
                        <span>
                          <span className="block text-xs font-bold text-neutral-900">
                            Government Transit Authority
                          </span>
                          <span className="block text-[10px] font-medium text-neutral-500">
                            DTCA / city transport oversight
                          </span>
                        </span>
                      </span>
                      {role === 'government' && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-pothe" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchRole('bus_owner')}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-neutral-50',
                        role === 'bus_owner' && 'bg-pothe-50/70'
                      )}
                    >
                      <span className="flex items-start gap-2">
                        <Building className="mt-0.5 h-4 w-4 shrink-0 text-pothe" aria-hidden="true" />
                        <span>
                          <span className="block text-xs font-bold text-neutral-900">Bus Fleet Operator</span>
                          <span className="block text-[10px] font-medium text-neutral-500">
                            Thikana Paribahan fleet
                          </span>
                        </span>
                      </span>
                      {role === 'bus_owner' && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-pothe" />
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 border-l border-neutral-200 pl-2 sm:pl-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-pothe text-xs font-bold text-white">
                {user?.name ? user.name[0] : <UserIcon className="h-4 w-4" aria-hidden="true" />}
              </div>
              <div className="hidden text-left text-xs sm:block">
                <p className="font-bold leading-none text-neutral-900">{user?.name || 'Portal user'}</p>
                <p className="mt-0.5 text-[10px] font-medium text-neutral-500">
                  {user?.email || user?.phone || ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-status-dangerLight hover:text-status-red"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
        <aside className="no-print hidden w-64 shrink-0 lg:block">
          <div className="sticky top-20 rounded-xl border border-neutral-200 bg-white p-3 shadow-card">
            <div className="px-3 py-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {role === 'government' ? 'Transit authority modules' : 'Fleet management modules'}
              </span>
            </div>
            <nav className="space-y-1" aria-label="Primary">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
                      active
                        ? 'bg-pothe text-white shadow-xs'
                        : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950'
                    )}
                  >
                    <Icon className={cn('h-4 w-4', active ? 'text-white' : 'text-neutral-500')} />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="mt-6 space-y-1.5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-neutral-900">
                <span className="h-2 w-2 rounded-full bg-status-green" />
                <span>SE231 Smart Transit</span>
              </div>
              <p className="text-[11px] font-medium leading-relaxed text-neutral-600">
                Data generated via geofenced human checkers and probabilistic Kalman filtering.
              </p>
            </div>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex bg-neutral-900/50 backdrop-blur-sm lg:hidden">
            <div className="flex h-full w-72 max-w-[85%] flex-col justify-between bg-white p-4 shadow-popover">
              <div>
                <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
                  <span className="text-sm font-bold text-neutral-900">Pothe navigation</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                <nav className="mt-4 space-y-1" aria-label="Mobile primary">
                  {navLinks.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item);
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors',
                          active
                            ? 'bg-pothe text-white'
                            : 'text-neutral-800 hover:bg-neutral-100'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.name}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-100 px-3 py-2 text-sm font-semibold text-neutral-800 transition-colors hover:bg-status-dangerLight hover:text-status-red"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </div>
            <button
              type="button"
              aria-label="Close navigation overlay"
              className="flex-1 cursor-default"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
};
