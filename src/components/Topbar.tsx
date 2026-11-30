import React from 'react';
import { Clock, Moon, Sun, Terminal } from 'lucide-react';
import type { Language, SessionUser, ThemeMode, ViewName } from '../types/roomsync';

interface TopbarProps {
  activeView: ViewName;
  session: SessionUser;
  proctorSecondsLeft: number | null;
  autoAlertMode: boolean;
  lang: Language;
  theme: ThemeMode;
  canOpenConsole: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onToggleAutoAlert: () => void;
  onSetLang: (lang: Language) => void;
  onToggleTheme: () => void;
  onToggleConsole: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  activeView,
  session,
  proctorSecondsLeft,
  autoAlertMode,
  lang,
  theme,
  canOpenConsole,
  t,
  onToggleAutoAlert,
  onSetLang,
  onToggleTheme,
  onToggleConsole,
}) => {
  const formatCountdown = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  return (
    <header className="glass-surface rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
      <div className="min-w-0">
        <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)] truncate">
          {t(`view.${activeView}.title`)}
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] truncate">
          {t(`view.${activeView}.sub`)}
        </p>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        {session.isTemporary && proctorSecondsLeft !== null && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 text-xs font-semibold whitespace-nowrap shrink-0">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{t('topbar.slotEnds')}</span>
            <strong className="font-mono-tabular">{formatCountdown(proctorSecondsLeft)}</strong>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleAutoAlert}
          title="Auto-Alert Mode"
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            autoAlertMode
              ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : 'border-[var(--border-glass)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          <span>{t('topbar.autoAlert')}:</span>
          <strong>{t(autoAlertMode ? 'common.on' : 'common.off')}</strong>
        </button>

        <div
          className="inline-flex p-1 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)]"
          role="group"
          aria-label="Language"
        >
          <button
            type="button"
            onClick={() => onSetLang('en')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lang === 'en'
                ? 'bg-sky-600 text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onSetLang('vi')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              lang === 'vi'
                ? 'bg-sky-600 text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            VI
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={t('topbar.toggleTheme')}
          aria-label={t('topbar.toggleTheme')}
          className="w-9 h-9 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] text-[var(--text-primary)] grid place-items-center hover:border-[var(--accent)] transition-colors shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {canOpenConsole && (
          <button
            type="button"
            onClick={onToggleConsole}
            title="Ctrl + `"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-elevated)] text-[var(--text-primary)] text-xs font-semibold hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5 shrink-0" />
            <span>{t('topbar.osConsole')}</span>
          </button>
        )}
      </div>
    </header>
  );
};
