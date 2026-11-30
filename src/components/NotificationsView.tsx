import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CameraStream, TeacherReport } from '../types/roomsync';
import { buildTeacherSummaryText } from '../utils/storeLogic';
import { sendTelegramAlert } from '../utils/telegram';
import { CameraFeedCanvas } from './CameraFeedCanvas';

interface NotificationsViewProps {
  cameras: CameraStream[];
  reports: TeacherReport[];
  autoAlertMode: boolean;
  canSendReports: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onToggleAutoAlert: (enabled: boolean) => void;
  onSetWarningLevel: (camId: string, level: 0 | 1 | 2 | 3) => void;
  onSendSummary: (camId: string, note: string) => void;
  onInspectReport: (report: TeacherReport) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  cameras,
  reports,
  autoAlertMode,
  canSendReports,
  t,
  onToggleAutoAlert,
  onSetWarningLevel,
  onSendSummary,
  onInspectReport,
}) => {
  const [selectedRoomCamId, setSelectedRoomCamId] = useState(cameras[0]?.id ?? 'CAM-101');
  const [note, setNote] = useState('');

  const composerCam = cameras.find((c) => c.id === selectedRoomCamId) ?? cameras[0];
  const draft = useMemo(
    () => (composerCam ? buildTeacherSummaryText(composerCam) : null),
    [composerCam],
  );

  const seenReportIdsRef = useRef<Set<string>>(new Set(reports.map((r) => r.id)));

  useEffect(() => {
    const newReports = reports.filter((r) => !seenReportIdsRef.current.has(r.id));
    if (newReports.length === 0) return;

    for (const r of newReports) {
      seenReportIdsRef.current.add(r.id);

      const summaryDetail = [
        r.statusTitle,
        r.plainSummary,
        r.note ? `Ghi chú: ${r.note}` : '',
        r.recommendation ? `Khuyến nghị: ${r.recommendation}` : '',
      ]
        .filter(Boolean)
        .join(' — ');

      void sendTelegramAlert({
        roomName: r.roomName, 
        levelLabel: r.isAuto ? 'Level 3 (Auto-Alert)' : 'Báo cáo thủ công',
        sourceAction: r.isAuto ? 'Cảnh báo tự động L3' : 'Lịch sử báo cáo',
        message: summaryDetail,
      }).then((res) => {
        if (!res.ok) {
          console.warn('[RoomSync Telegram]', res.error);
        }
      });
    }
  }, [reports]);

  const warnBadgeClass: Record<0 | 1 | 2 | 3, string> = {
    0: 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-400',
    1: 'bg-amber-500/16 text-amber-700 dark:text-amber-400',
    2: 'bg-orange-500/18 text-orange-700 dark:text-orange-400',
    3: 'bg-red-500/18 text-red-700 dark:text-red-400',
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Auto-Alert Banner */}
      <section className="glass-surface rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="max-w-2xl">
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {t('notif.autoAlertTitle')}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            {t('notif.autoAlertDesc')}
          </p>
        </div>

        <label className="inline-flex items-center gap-3 cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={autoAlertMode}
            onChange={(e) => onToggleAutoAlert(e.target.checked)}
            className="sr-only"
          />
          <span
            className={`w-11 h-6 rounded-full relative transition-colors border ${
              autoAlertMode
                ? 'bg-emerald-500 border-emerald-500'
                : 'bg-[var(--surface-hover)] border-[var(--border-strong)]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                autoAlertMode ? 'translate-x-5' : ''
              }`}
            />
          </span>
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {t('notif.autoAlertSwitch')}
          </span>
        </label>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1fr] gap-4">
        {/* Left: Room Escalation Controls & Teacher Summary Composer */}
        <div className="flex flex-col gap-4">
          <section className="glass-surface rounded-2xl p-5">
            <header className="mb-3.5">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {t('notif.escalationTitle')}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t('notif.escalationSub')}
              </p>
            </header>

            <div className="flex flex-col gap-2">
              {cameras.map((c) => (
                <div
                  key={c.id}
                  className="px-3 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-sm text-[var(--text-primary)]">{c.roomName}</strong>
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                        warnBadgeClass[c.warningLevel]
                      }`}
                    >
                      {t(`warn.${c.warningLevel}`)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {([0, 1, 2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        aria-label={`Set ${c.roomId} to Level ${lvl}`}
                        onClick={() => onSetWarningLevel(c.id, lvl)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          c.warningLevel === lvl
                            ? 'border-sky-500 bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border-glass)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)]'
                        } ${lvl === 3 ? 'text-red-600 dark:text-red-400' : 'text-[var(--text-primary)]'}`}
                      >
                        L{lvl}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {composerCam && draft && (
            <section className="glass-surface rounded-2xl p-5">
              <header className="flex items-start justify-between gap-3 flex-wrap mb-3.5">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {t('notif.composerTitle')}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {t('notif.composerSub')}
                  </p>
                </div>
                <select
                  aria-label="Select room for teacher summary"
                  value={composerCam.id}
                  onChange={(e) => setSelectedRoomCamId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.roomName}
                    </option>
                  ))}
                </select>
              </header>

              <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] mb-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <strong className="text-sm text-[var(--text-primary)]">
                    To: {composerCam.teacherName} ({composerCam.roomName})
                  </strong>
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                      warnBadgeClass[composerCam.warningLevel]
                    }`}
                  >
                    {draft.statusTitle}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {composerCam.anomalyNote} {draft.recommendation}
                </p>
                <div className="rounded-lg overflow-hidden border border-[var(--border-glass)] bg-slate-950 aspect-video max-h-40">
                  <CameraFeedCanvas camera={composerCam} className="w-full h-full object-cover block" />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 mb-3.5">
                <label
                  htmlFor="summary-teacher-note"
                  className="text-xs font-semibold text-[var(--text-secondary)]"
                >
                  {t('notif.noteLabel')}
                </label>
                <input
                  id="summary-teacher-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t('notif.notePlaceholder')}
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  disabled={!canSendReports}
                  onClick={() => {
                    onSendSummary(composerCam.id, note);
                    setNote('');
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white text-xs sm:text-sm font-semibold hover:brightness-110 cursor-pointer disabled:opacity-50"
                >
                  {t('notif.sendBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs sm:text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  {t('notif.printBtn')}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right: Dispatched Teacher Reports History */}
        <section className="glass-surface rounded-2xl p-5 flex flex-col">
          <header className="mb-3.5">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('notif.historyTitle')}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('notif.historySub')}</p>
          </header>

          {reports.length === 0 ? (
            <div className="flex-1 grid place-items-center p-6 text-center rounded-xl border border-dashed border-[var(--border-glass)]">
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-sm">
                {t('notif.emptyReports')}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 max-h-[620px] overflow-y-auto pr-1">
              {reports.map((r) => (
                <article
                  key={r.id}
                  data-testid={`report-card-${r.id}`}
                  className={`p-3.5 rounded-xl bg-[var(--surface-subtle)] border flex flex-col gap-2 ${
                    r.isAuto ? 'border-red-500/50' : 'border-[var(--border-glass)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <strong className="text-sm text-[var(--text-primary)]">{r.roomName}</strong>
                    <span
                      className={`text-xs font-semibold font-mono-tabular ${
                        r.isAuto
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {r.isAuto ? 'AUTO-ALERT L3' : 'MANUAL SUMMARY'} · {r.timestamp}
                    </span>
                  </div>

                  <div className="text-xs sm:text-sm text-[var(--text-primary)]">
                    <strong>{r.statusTitle}</strong> — {r.plainSummary}
                  </div>

                  {r.note && (
                    <div className="text-xs text-sky-600 dark:text-sky-400">
                      Proctor note: {r.note}
                    </div>
                  )}

                  <div className="text-xs text-[var(--text-secondary)]">
                    Sent to: {r.teacherName} · {r.recommendation}
                  </div>

                  {r.snapshot && (
                    <button
                      type="button"
                      onClick={() => onInspectReport(r)}
                      className="rounded-lg overflow-hidden border border-[var(--border-glass)] cursor-pointer text-left"
                    >
                      <img
                        src={r.snapshot}
                        alt={`Live snapshot of ${r.roomName}`}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-36 object-cover block"
                      />
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
