import React, { useMemo, useState } from 'react';
import { sendTelegramAlert } from '../utils/telegram';
import { CameraFeedCanvas } from './CameraFeedCanvas';
import type { CameraStream, TeacherReport } from '../types/roomsync';

interface DashboardViewProps {
  cameras: CameraStream[];
  reports?: TeacherReport[];
  canToggleAI: boolean;
  canToggleROI: boolean;
  canSendReports: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onToggleAI: (camId: string) => void;
  onToggleROI: (camId: string) => void;
  onSetWarningLevel: (camId: string, level: 0 | 1 | 2 | 3) => void;
  onResetAllWarnings: () => void;
  onSendReport: (camId: string) => void;
  onOpenRoomDetail?: (camId: string) => void;
  registerVideoElement?: (camId: string, el: HTMLVideoElement | null) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  cameras,
  reports = [],
  canToggleAI,
  canToggleROI,
  canSendReports,
  t,
  onToggleAI,
  onToggleROI,
  onSetWarningLevel,
  onResetAllWarnings,
  onSendReport,
  onOpenRoomDetail,
}) => {
  const [filterWarn, setFilterWarn] = useState<'all' | 'flagged' | 'clear'>('all');

  const onlineCount = cameras.filter((c) => c.status === 'online').length;
  const aiCount = cameras.filter((c) => c.aiEnabled).length;
  const studentsTotal = cameras.reduce((acc, c) => acc + c.studentCount, 0);
  const warnRooms = cameras.filter((c) => c.warningLevel > 0).length;

  const filteredCameras = useMemo(() => {
    return cameras.filter((c) => {
      if (filterWarn === 'flagged') return c.warningLevel > 0;
      if (filterWarn === 'clear') return c.warningLevel === 0;
      return true;
    });
  }, [cameras, filterWarn]);

  const warnStyleMap: Record<0 | 1 | 2 | 3, string> = {
    0: 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-400',
    1: 'bg-amber-500/16 text-amber-700 dark:text-amber-400',
    2: 'bg-orange-500/18 text-orange-700 dark:text-orange-400',
    3: 'bg-red-500/18 text-red-700 dark:text-red-400',
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <article className="glass-surface rounded-2xl px-4.5 py-4">
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
            {t('dash.kpiCameras')}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-active-cams"
              className="text-2xl font-bold tracking-tight font-mono-tabular text-[var(--text-primary)]"
            >
              {onlineCount} / {cameras.length}
            </span>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {t('dash.liveBadge')}
            </span>
          </div>
        </article>

        <article className="glass-surface rounded-2xl px-4.5 py-4">
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
            {t('dash.kpiStudents')}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-students-monitored"
              className="text-2xl font-bold tracking-tight font-mono-tabular text-[var(--text-primary)]"
            >
              {studentsTotal}
            </span>
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {t('dash.activeTerm')}
            </span>
          </div>
        </article>

        <article className="glass-surface rounded-2xl px-4.5 py-4">
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
            {t('dash.kpiAI')}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-ai-active"
              className="text-2xl font-bold tracking-tight font-mono-tabular text-[var(--text-primary)]"
            >
              {aiCount} / {cameras.length}
            </span>
            <span className="text-xs font-medium text-sky-600 dark:text-sky-400">CV Engine</span>
          </div>
        </article>

        <article className="glass-surface rounded-2xl px-4.5 py-4">
          <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
            {t('dash.kpiWarnings')}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-active-warnings"
              className="text-2xl font-bold tracking-tight font-mono-tabular text-[var(--text-primary)]"
            >
              {warnRooms}
            </span>
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {t('dash.escLabel')}
            </span>
          </div>
        </article>
      </section>

      {/* Compact Control Toolbar */}
      <section className="glass-surface rounded-2xl px-4.5 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-bold text-[var(--text-primary)]">
            {t('dash.liveGridTitle')}
          </span>
          <select
            aria-label="Filter classrooms by warning level"
            value={filterWarn}
            onChange={(e) => setFilterWarn(e.target.value as 'all' | 'flagged' | 'clear')}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
          >
            <option value="all">{t('dash.filterAll')}</option>
            <option value="flagged">{t('dash.filterFlagged')}</option>
            <option value="clear">{t('dash.filterClear')}</option>
          </select>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onResetAllWarnings}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('dash.resetAll')}
          </button>
        </div>
      </section>

      {/* Camera Grid */}
      {filteredCameras.length === 0 ? (
        <div className="glass-surface rounded-2xl p-8 text-center">
          <p className="text-sm text-[var(--text-secondary)] mb-3">{t('dash.emptyFilter')}</p>
          <button
            type="button"
            onClick={() => setFilterWarn('all')}
            className="px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
          >
            {t('dash.filterAll')}
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCameras.map((cam) => {
            const roomViolationCount = reports.filter(
              (r) => r.cameraId === cam.id || r.roomId === cam.roomId,
            ).length;

            return (
              <article
                key={cam.id}
                data-testid={`camera-card-${cam.id}`}
                className={`glass-surface rounded-2xl p-4 flex flex-col gap-3 transition-transform duration-150 hover:-translate-y-0.5 ${
                  cam.warningLevel === 3 ? 'camera-card-critical border-red-500/80' : ''
                }`}
              >
                <header className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenRoomDetail?.(cam.id)}
                    className="min-w-0 text-left group cursor-pointer"
                    title="Bấm để xem chi tiết phòng, cấu hình camera & lịch sử vi phạm"
                  >
                    <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] group-hover:text-sky-400 transition-colors truncate">
                      {cam.roomName}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)] flex-wrap">
                      <span className="font-mono-tabular">{cam.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t('dash.studentsCount', { n: cam.studentCount })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{cam.teacherName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-400 font-medium group-hover:underline">
                        Chi tiết phòng ({roomViolationCount} vi phạm)
                      </span>
                    </div>
                  </button>
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shrink-0 ${
                      warnStyleMap[cam.warningLevel]
                    }`}
                  >
                    {t(`warn.${cam.warningLevel}`)}
                  </span>
                </header>

                <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video border border-[var(--border-glass)]">
                  <CameraFeedCanvas camera={cam} className="w-full h-full block" />
                </div>

                <p
                  className={`text-xs leading-relaxed ${
                    cam.warningLevel > 0
                      ? 'font-semibold text-amber-400'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {cam.anomalyNote}
                </p>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={cam.aiEnabled}
                      onClick={() => {
                        const nextLevel = (
                          cam.warningLevel >= 3 ? 0 : cam.warningLevel + 1
                        ) as 0 | 1 | 2 | 3;

                        onSetWarningLevel(cam.id, nextLevel);

                        if (nextLevel > 0) {
                          void sendTelegramAlert({
                            roomName: cam.roomName,
                            levelLabel: t(`warn.${nextLevel}`),
                            sourceAction: 'Dashboard Escalate',
                            message:
                              cam.anomalyNote ||
                              `Cảnh báo học sinh ra khỏi chỗ tại ${cam.roomName} (Mức ${nextLevel}).`,
                          }).then((res) => {
                            if (!res.ok) {
                              console.warn('[RoomSync Telegram]', res.error);
                            }
                          });
                        }
                      }}
                      title={
                        cam.aiEnabled
                          ? 'AI đang BẬT — hệ thống tự động bắt sự kiện'
                          : undefined
                      }
                      aria-label={`Escalate ${cam.roomName}`}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {t('dash.escalate')}
                    </button>

                    {cam.warningLevel > 0 && !cam.aiEnabled && (
                      <button
                        type="button"
                        onClick={() => onSetWarningLevel(cam.id, 0)}
                        aria-label={`Reset ${cam.roomName} to Level 0`}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t('dash.resetWarn')}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={cam.aiEnabled || !canSendReports}
                      onClick={() => onSendReport(cam.id)}
                      title={
                        cam.aiEnabled
                          ? 'AI đang BẬT — cảnh báo được gửi tự động'
                          : undefined
                      }
                      aria-label={`Send summary for ${cam.roomName}`}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {t('dash.sendReport')}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={!canToggleAI}
                      onClick={() => onToggleAI(cam.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
                        cam.aiEnabled
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-sky-500/40'
                          : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-glass)]'
                      }`}
                    >
                      {t(cam.aiEnabled ? 'dash.aiOn' : 'dash.aiOff')}
                    </button>
                    <button
                      type="button"
                      disabled={!canToggleROI}
                      onClick={() => onToggleROI(cam.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
                        cam.roiEnabled
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-sky-500/40'
                          : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-glass)]'
                      }`}
                    >
                      {t(cam.roiEnabled ? 'dash.roiOn' : 'dash.roiOff')}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};