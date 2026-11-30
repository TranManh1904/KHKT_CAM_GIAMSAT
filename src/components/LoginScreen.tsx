import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/roomsync';
import logoImg from '../../static/logo/image.png';

interface LoginScreenProps {
  theme: ThemeMode;
  lockNotice: string | null;
  t: (key: string, params?: Record<string, string | number>) => string;
  onToggleTheme: () => void;
  onStandardLogin: (username: string, password: string) => Promise<boolean>;
  onProctorLogin: (code: string) => Promise<boolean>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  lockNotice,
  t,
  onToggleTheme,
  onStandardLogin,
  onProctorLogin,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  const [tab, setTab] = useState<'standard' | 'proctor'>(
    lockNotice && lockNotice.toLowerCase().includes('proctor') ? 'proctor' : 'standard',
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [proctorCode, setProctorCode] = useState('');
  const [stdError, setStdError] = useState<string | null>(
    lockNotice && !lockNotice.toLowerCase().includes('proctor') ? lockNotice : null,
  );
  const [procError, setProcError] = useState<string | null>(
    lockNotice && lockNotice.toLowerCase().includes('proctor') ? lockNotice : null,
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!lockNotice) return;
    if (lockNotice.toLowerCase().includes('proctor')) {
      setTab('proctor');
      setProcError(lockNotice);
    } else {
      setTab('standard');
      setStdError(lockNotice);
    }
  }, [lockNotice]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const draw = (ms: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const isLight = themeRef.current === 'light';
      ctx.clearRect(0, 0, w, h);

      const step = 44;
      const shift = (ms * 0.014) % step;
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.055)' : 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;

      for (let x = shift; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = shift; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.fillStyle = isLight ? 'rgba(2, 132, 199, 0.20)' : 'rgba(56, 189, 248, 0.30)';
      for (let i = 0; i < 6; i++) {
        const px = (i * 257 + ms * 0.028) % w;
        const py = (i * 173 + ms * 0.018) % h;
        ctx.beginPath();
        ctx.arc(px, py, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleQuickFill = (who: 'dev' | 'op' | 'teacher' | 'proctor') => {
    setStdError(null);
    setProcError(null);
    if (who === 'proctor') {
      setTab('proctor');
      setProctorCode('EXAM-ROOM-A1');
      return;
    }
    setTab('standard');
    const map: Record<'dev' | 'op' | 'teacher', [string, string]> = {
      dev: ['devadmin', 'RoomSync#Dev2026'],
      op: ['proctor.lead', 'Proctor!2026'],
      teacher: ['teacher.minh', 'Teacher@2026'],
    };
    setUsername(map[who][0]);
    setPassword(map[who][1]);
  };

  const handleStandardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStdError(null);
    setSubmitting(true);
    try {
      const ok = await onStandardLogin(username, password);
      if (!ok) {
        setStdError(t('login.errInvalid'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleProctorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcError(null);
    setSubmitting(true);
    try {
      const ok = await onProctorLogin(proctorCode);
      if (!ok) {
        setProcError(t('login.errProctor'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="RoomSync Authentication"
      className="relative min-h-screen w-full grid place-items-center p-6 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0"
      />

      {/* Nút đổi giao diện Sáng / Tối */}
      <div className="fixed top-5 right-6 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleTheme}
          title={t('topbar.toggleTheme')}
          aria-label={t('topbar.toggleTheme')}
          className="w-10 h-10 rounded-xl border border-[var(--border-glass)] bg-[var(--surface-glass)] backdrop-blur-md grid place-items-center text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Khung đăng nhập chính */}
      <main className="relative z-10 w-full max-w-[480px] glass-surface rounded-3xl p-7 sm:p-8 shadow-2xl border border-[var(--border-glass)]">
        <header className="flex flex-col items-center text-center gap-3 mb-6">
          <img
            src={logoImg}
            alt="Logo hệ thống"
            className="w-70 h-25 rounded-xl object-contain shrink-0"
          />

          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] leading-tight">
              Hệ thống giám sát học đường thông minh
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-sm">
              {t('login.subtitle')}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t('login.zeroNetBadge')}</span>
          </div>
        </header>

        {/* Chuyển tab đăng nhập */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] mb-5"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'standard'}
            onClick={() => {
              setTab('standard');
              setProcError(null);
            }}
            className={`py-2 px-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'standard'
                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('login.tabStandard')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'proctor'}
            onClick={() => {
              setTab('proctor');
              setStdError(null);
            }}
            className={`py-2 px-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'proctor'
                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('login.tabProctor')}
          </button>
        </div>

        {/* Form đăng nhập tài khoản */}
        {tab === 'standard' ? (
          <form onSubmit={handleStandardSubmit} className="flex flex-col gap-4" autoComplete="off" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-username" className="text-xs font-semibold text-[var(--text-secondary)]">
                {t('login.usernameLabel')}
              </label>
              <input
                id="login-username"
                name="username"
                type="text"
                required
                autoComplete="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t('login.usernamePlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-password" className="text-xs font-semibold text-[var(--text-secondary)]">
                {t('login.passwordLabel')}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.passwordPlaceholder')}
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--text-secondary)] bg-[var(--surface-subtle)] border border-[var(--border-glass)] rounded-xl px-3 py-2.5">
              <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--text-muted)]" />
              <span>{t('login.volatileNotice')}</span>
            </div>

            {stdError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-300 bg-red-500/12 border border-red-500/30 rounded-xl px-3 py-2.5"
              >
                {stdError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-sky-600 to-indigo-600 hover:brightness-110 active:scale-[0.99] transition-all shadow-lg shadow-sky-600/20 cursor-pointer disabled:opacity-60"
            >
              {t('login.signInBtn')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleProctorSubmit} className="flex flex-col gap-4" autoComplete="off" noValidate>
            <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-xs leading-relaxed">
              <div className="font-semibold text-[var(--text-primary)]">{t('login.proctorTitle')}</div>
              <p className="mt-1 text-[var(--text-secondary)]">{t('login.proctorDesc')}</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="proctor-code" className="text-xs font-semibold text-[var(--text-secondary)]">
                {t('login.proctorCodeLabel')}
              </label>
              <input
                id="proctor-code"
                name="proctorCode"
                type="text"
                required
                autoComplete="off"
                value={proctorCode}
                onChange={(e) => setProctorCode(e.target.value)}
                placeholder={t('login.proctorCodePlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] font-mono-tabular text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            {procError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-300 bg-red-500/12 border border-red-500/30 rounded-xl px-3 py-2.5"
              >
                {procError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-sky-600 to-indigo-600 hover:brightness-110 active:scale-[0.99] transition-all shadow-lg shadow-sky-600/20 cursor-pointer disabled:opacity-60"
            >
              {t('login.proctorBtn')}
            </button>
          </form>
        )}

        {/* Điền nhanh tài khoản kiểm thử cục bộ */}
        <footer className="mt-6 pt-4 border-t border-[var(--border-glass)]">
          <div className="text-xs font-medium text-[var(--text-muted)] mb-2">{t('login.quickFill')}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(
              [
                ['dev', 'Dev Admin'],
                ['op', 'Operator'],
                ['teacher', 'Teacher'],
                ['proctor', 'Guest Proctor'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleQuickFill(key)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-sky-500/50 hover:bg-sky-500/10 transition-colors whitespace-nowrap cursor-pointer text-center"
              >
                {label}
              </button>
            ))}
          </div>
        </footer>
      </main>
    </section>
  );
};