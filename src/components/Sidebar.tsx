import React, { useEffect, useRef, useState } from 'react';
import logoImg from '../../static/logo/image.png';
import {
  Bell,
  Camera,
  ChevronRight,
  LayoutDashboard,
  Power,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import type { PermissionKey, SessionUser, ViewName } from '../types/roomsync';

interface SidebarProps {
  session: SessionUser;
  activeView: ViewName;
  flaggedCount: number;
  t: (key: string, params?: Record<string, string | number>) => string;
  hasPermission: (perm: PermissionKey) => boolean;
  onSelectView: (view: ViewName) => void;
  onLockSession: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  session,
  activeView,
  flaggedCount,
  t,
  hasPermission,
  onSelectView,
  onLockSession,
}) => {
  const [hoverOpen, setHoverOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const mgmtRef = useRef<HTMLDivElement | null>(null);
  const flyoutOpen = hoverOpen || pinnedOpen;

  useEffect(() => {
    const handleDocClick = (e: MouseEvent) => {
      if (mgmtRef.current && !mgmtRef.current.contains(e.target as Node)) {
        setPinnedOpen(false);
        setHoverOpen(false);
      }
    };
    document.addEventListener('click', handleDocClick);
    return () => document.removeEventListener('click', handleDocClick);
  }, []);

  const isMgmtActive =
    activeView === 'manage-accounts' ||
    activeView === 'manage-students' ||
    activeView === 'manage-cameras';

  const mgmtItems: Array<{
    view: ViewName;
    perm: PermissionKey;
    titleKey: string;
    subKey: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      view: 'manage-accounts',
      perm: 'manageAccounts',
      titleKey: 'nav.manageAccounts',
      subKey: 'nav.manageAccountsSub',
      Icon: Shield,
    },
    {
      view: 'manage-students',
      perm: 'manageStudents',
      titleKey: 'nav.manageStudents',
      subKey: 'nav.manageStudentsSub',
      Icon: Users,
    },
    {
      view: 'manage-cameras',
      perm: 'manageCameras',
      titleKey: 'nav.manageCameras',
      subKey: 'nav.manageCamerasSub',
      Icon: Camera,
    },
  ];

  const handleSelectMgmt = (view: ViewName) => {
    setPinnedOpen(false);
    setHoverOpen(false);
    onSelectView(view);
  };

  return (
    <aside
      aria-label="Main Navigation"
      className="glass-surface rounded-2xl p-4 w-full md:w-[292px] md:sticky md:top-3.5 md:h-[calc(100vh-28px)] shrink-0 flex flex-col justify-between z-40"
    >
      <div>
        <div className="flex flex-col items-start gap-2.5 px-1.5 pb-4 border-b border-[var(--border-glass)]">
          <img
            src={logoImg}
            alt="Logo hệ thống"
            className="w-50 h-18 rounded-xl object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] leading-tight">
              Hệ thống giám sát học đường thông minh
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5 mt-4">
          <button
            type="button"
            onClick={() => onSelectView('dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'dashboard'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-sky-500/25'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left truncate">{t('nav.dashboard')}</span>
          </button>

          {/* Management with Right-Expanding Floating Flyout */}
          <div
            ref={mgmtRef}
            className="relative"
            onMouseEnter={() => setHoverOpen(true)}
            onMouseLeave={() => setHoverOpen(false)}
          >
            <button
              type="button"
              aria-expanded={flyoutOpen}
              aria-controls="mgmt-flyout"
              onClick={(e) => {
                e.stopPropagation();
                setPinnedOpen((prev) => !prev);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isMgmtActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-sky-500/25'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left truncate">{t('nav.management')}</span>
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                  flyoutOpen ? 'translate-x-0.5' : ''
                }`}
              />
            </button>

            {/* Right-Expanding Floating Flyout Menu (never shifts Notifications below) */}
            <div
              id="mgmt-flyout"
              role="menu"
              style={{ background: 'var(--flyout-bg)', boxShadow: 'var(--shadow-glass)' }}
              className={`md:absolute md:left-[calc(100%+14px)] md:-top-1.5 md:w-[280px] rounded-2xl p-2.5 border border-[var(--border-glass)] backdrop-blur-xl z-50 transition-all duration-150 origin-top-left ${
                flyoutOpen
                  ? 'opacity-100 visible translate-x-0 scale-100 mt-1.5 md:mt-0'
                  : 'opacity-0 invisible -translate-x-2 scale-95 hidden md:block'
              }`}
            >
              {/* Invisible pointer bridge */}
              <div className="hidden md:block absolute -left-4 top-0 w-4 h-full" aria-hidden="true" />
              <div className="px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)]">
                {t('nav.managementMenu')}
              </div>
              {mgmtItems.map(({ view, perm, titleKey, subKey, Icon }) => {
                const allowed = hasPermission(perm);
                const selected = activeView === view;
                return (
                  <button
                    key={view}
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectMgmt(view)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                    } ${!allowed ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-[var(--surface-subtle)] grid place-items-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-tight truncate">{t(titleKey)}</div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">{t(subKey)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectView('notifications')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'notifications'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-sky-500/25'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left truncate">{t('nav.notifications')}</span>
            {flaggedCount > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 text-white text-xs font-bold font-mono-tabular grid place-items-center">
                {flaggedCount}
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* Footer Account & Lock Session */}
      <div className="pt-4 mt-4 border-t border-[var(--border-glass)] flex flex-col gap-2.5">
        <div className="flex items-center gap-2.5 px-1.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-bold text-xs grid place-items-center shrink-0">
            {session.username.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {session.username}
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate">{session.roleLabel}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLockSession}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300 hover:bg-red-500/20 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Power className="w-3.5 h-3.5 shrink-0" />
          <span>{t('nav.lockSession')}</span>
        </button>
      </div>
    </aside>
  );
};
