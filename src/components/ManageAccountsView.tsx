import React, { useState } from 'react';
import type { ProctorPassEntry, TeacherPermissions } from '../types/roomsync';
import { HARDCODED_USERS } from '../utils/auth';

interface ManageAccountsViewProps {
  teacherPermissions: TeacherPermissions;
  proctorPasses: ProctorPassEntry[];
  t: (key: string, params?: Record<string, string | number>) => string;
  onUpdateTeacherPerm: (key: keyof TeacherPermissions, value: boolean) => void;
  onGenerateProctorPass: (scope: string, ttlMinutes: number) => Promise<string>;
  onRevokeProctorPass: (id: string) => void;
  onCopyCode: (code: string) => void;
}

const PERM_LABELS: Array<{ key: keyof TeacherPermissions; label: string }> = [
  { key: 'toggleAI', label: 'Bật/tắt nhận diện AI' },
  { key: 'toggleROI', label: 'Bật/tắt vùng giám sát ROI' },
  { key: 'sendReports', label: 'Gửi báo cáo cho giáo viên' },
  { key: 'manageStudents', label: 'Quản lý danh sách thí sinh' },
  { key: 'manageCameras', label: 'Cấu hình camera & ROI' },
  { key: 'osConsole', label: 'Truy cập OS Console' },
];

export const ManageAccountsView: React.FC<ManageAccountsViewProps> = ({
  teacherPermissions,
  proctorPasses,
  t,
  onUpdateTeacherPerm,
  onGenerateProctorPass,
  onRevokeProctorPass,
  onCopyCode,
}) => {
  const [scope, setScope] = useState('All Exam Halls');
  const [ttlMinutes, setTtlMinutes] = useState(45);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const code = await onGenerateProctorPass(scope, ttlMinutes);
      setGeneratedCode(code);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Left: Hardcoded Credential Registry & Teacher Permission Matrix */}
      <section className="glass-surface rounded-2xl p-5">
        <header className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('acc.registryTitle')}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('acc.registrySub')}</p>
          </div>
          <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap shrink-0">
            {t('acc.rootProtected')}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border-glass)] text-[var(--text-secondary)]">
                <th className="py-2.5 px-2.5 font-semibold">{t('acc.colUser')}</th>
                <th className="py-2.5 px-2.5 font-semibold">{t('acc.colRole')}</th>
                <th className="py-2.5 px-2.5 font-semibold">{t('acc.colDigest')}</th>
                <th className="py-2.5 px-2.5 font-semibold">{t('acc.colStatus')}</th>
              </tr>
            </thead>
            <tbody>
              {HARDCODED_USERS.map((u) => (
                <tr key={u.username} className="border-b border-[var(--border-glass)] last:border-b-0">
                  <td className="py-2.5 px-2.5">
                    <div className="font-semibold text-[var(--text-primary)]">{u.username}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{u.displayName}</div>
                  </td>
                  <td className="py-2.5 px-2.5 text-xs font-medium text-sky-600 dark:text-sky-400 whitespace-nowrap">
                    {u.roleLabel}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {u.hash.slice(0, 14)}…
                  </td>
                  <td className="py-2.5 px-2.5 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                    {u.policy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="h-px bg-[var(--border-glass)] my-5" />

        <header className="mb-3">
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {t('acc.teacherPermsTitle')}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('acc.teacherPermsSub')}</p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {PERM_LABELS.map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(teacherPermissions[key])}
                onChange={(e) => onUpdateTeacherPerm(key, e.target.checked)}
                className="w-4 h-4 accent-sky-600 cursor-pointer"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Right: Temporary Proctor Pass Generator */}
      <section className="glass-surface rounded-2xl p-5">
        <header className="mb-4">
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {t('acc.proctorGenTitle')}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('acc.proctorGenSub')}</p>
        </header>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="proctor-scope-select" className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('acc.roomScope')}
            </label>
            <select
              id="proctor-scope-select"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
            >
              <option value="All Exam Halls">All Exam Halls</option>
              <option value="Room 101-102">Room 101 – 102</option>
              <option value="Room 103-104">Room 103 – 104</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="proctor-ttl-select" className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('acc.duration')}
            </label>
            <select
              id="proctor-ttl-select"
              value={ttlMinutes}
              onChange={(e) => setTtlMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
            >
              <option value={1}>1 min (Quick Expiry Test)</option>
              <option value={15}>15 min</option>
              <option value={45}>45 min</option>
              <option value={90}>90 min</option>
              <option value={120}>120 min</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="sm:col-span-2 py-2.5 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-sky-600 to-indigo-600 hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
          >
            {t('acc.generateBtn')}
          </button>
        </form>

        {generatedCode && (
          <div className="mt-4 px-3.5 py-3 rounded-xl bg-emerald-500/14 border border-emerald-500/35 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-emerald-700 dark:text-emerald-300">
                {t('acc.newCodeReady')}
              </div>
              <strong
                data-testid="generated-proctor-code"
                className="font-mono-tabular text-base text-[var(--text-primary)] tracking-wider"
              >
                {generatedCode}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => onCopyCode(generatedCode)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-sky-500 cursor-pointer"
            >
              {t('common.copy')}
            </button>
          </div>
        )}

        <div className="h-px bg-[var(--border-glass)] my-5" />

        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2.5">
          {t('acc.activePasses')}
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border-glass)] text-[var(--text-secondary)]">
                <th className="py-2 px-2.5 font-semibold">{t('acc.colCodeHint')}</th>
                <th className="py-2 px-2.5 font-semibold">{t('acc.colScope')}</th>
                <th className="py-2 px-2.5 font-semibold">{t('acc.colTTL')}</th>
                <th className="py-2 px-2.5 font-semibold">{t('acc.colAction')}</th>
              </tr>
            </thead>
            <tbody>
              {proctorPasses.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border-glass)] last:border-b-0">
                  <td className="py-2.5 px-2.5 font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                    {p.codeHint}
                  </td>
                  <td className="py-2.5 px-2.5 text-xs text-[var(--text-secondary)]">{p.scope}</td>
                  <td className="py-2.5 px-2.5 text-xs font-mono-tabular text-[var(--text-secondary)]">
                    {p.ttlMinutes} min
                  </td>
                  <td className="py-2.5 px-2.5">
                    {p.active ? (
                      <button
                        type="button"
                        onClick={() => onRevokeProctorPass(p.id)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                      >
                        {t('common.revoke')}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                        Revoked
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
