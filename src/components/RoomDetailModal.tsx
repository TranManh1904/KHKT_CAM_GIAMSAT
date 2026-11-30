import React, { useEffect, useState } from 'react';
import { Camera, CheckSquare, Clock, ShieldAlert, Square, Video, X } from 'lucide-react';
import type { CameraStream, TeacherReport } from '../types/roomsync';
import type { CameraDetectionConfig } from './ManageCamerasView';
import type { ExtendedCameraStream } from '../App';
import { CameraFeedCanvas } from './CameraFeedCanvas';

export type RoomEventSelection = CameraDetectionConfig & {
  outOfRoi: boolean;
  holdSec: number;
  loopVideo: boolean;
};

interface RoomDetailModalProps {
  camera: CameraStream | null;
  reports: TeacherReport[];
  canToggleAI: boolean;
  canToggleROI: boolean;
  canSendReports: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onClose: () => void;
  onToggleAI: (camId: string) => void;
  onToggleROI: (camId: string) => void;
  onSetWarningLevel: (camId: string, level: 0 | 1 | 2 | 3) => void;
  onRestartCamera: (camId: string) => void;
  onSendReport: (camId: string) => void;
  onInspectReport: (report: TeacherReport) => void;
  onUpdateCameraConfig?: (camId: string, config: RoomEventSelection) => void;
  onDeleteCamera?: (camId: string) => void;
  registerVideoElement?: (camId: string, el: HTMLVideoElement | null) => void;
}

const DEFAULT_ROOM_EVENTS: RoomEventSelection = {
  leaveSeat: true,
  outOfRoi: true,
  turnHead: false,
  raiseHand: false,
  sleepOrSlouch: false,
  phoneOrCheat: false,
  holdSec: 1.5,
  loopVideo: true,
};

const EVENT_ITEMS: Array<{
  key: keyof CameraDetectionConfig | 'outOfRoi';
  label: string;
  hint: string;
  aiSupported?: boolean;
}> = [
  {
    key: 'leaveSeat',
    label: 'Học sinh đứng dậy / rời khỏi chỗ',
    hint: 'Bắt tỷ lệ khung người & vị trí đứng (STUDENT_STAND_UP)',
    aiSupported: true,
  },
  {
    key: 'outOfRoi',
    label: 'Ra khỏi vùng quan sát ROI',
    hint: 'Kiểm tra điểm chân qua cv2.pointPolygonTest (OUT_OF_ROI)',
    aiSupported: true,
  },
  {
    key: 'turnHead',
    label: 'Quay đầu / nhìn sang bài bên cạnh',
    hint: 'Cấu hình sự kiện hành vi quan sát trong phòng',
  },
  {
    key: 'raiseHand',
    label: 'Giơ tay / trao đổi bất thường',
    hint: 'Ghi nhận tín hiệu trao đổi hoặc gọi giám thị',
  },
  {
    key: 'sleepOrSlouch',
    label: 'Gục bàn / mất tập trung',
    hint: 'Theo dõi tư thế ngồi kéo dài',
  },
  {
    key: 'phoneOrCheat',
    label: 'Dấu hiệu sử dụng thiết bị / tài liệu',
    hint: 'Cảnh báo kiểm tra trực quan khu vực bàn học',
  },
];

export const RoomDetailModal: React.FC<RoomDetailModalProps> = ({
  camera,
  reports,
  canToggleAI,
  canToggleROI,
  canSendReports,
  t,
  onClose,
  onToggleAI,
  onToggleROI,
  onSetWarningLevel,
  onRestartCamera,
  onSendReport,
  onInspectReport,
  onUpdateCameraConfig,
}) => {
  const [eventCfg, setEventCfg] = useState<RoomEventSelection>(DEFAULT_ROOM_EVENTS);

  useEffect(() => {
    if (!camera) return;
    const ext = camera as ExtendedCameraStream;
    setEventCfg({
      leaveSeat: ext.detectionConfig?.leaveSeat ?? true,
      outOfRoi: ext.roiEnabled ?? true,
      turnHead: ext.detectionConfig?.turnHead ?? false,
      raiseHand: ext.detectionConfig?.raiseHand ?? false,
      sleepOrSlouch: ext.detectionConfig?.sleepOrSlouch ?? false,
      phoneOrCheat: ext.detectionConfig?.phoneOrCheat ?? false,
      holdSec: 1.5,
      loopVideo: ext.loopVideo ?? true,
    });
  }, [camera]);

  if (!camera) return null;

  const extCam = camera as ExtendedCameraStream;
  const roomReports = reports.filter(
    (r) => r.cameraId === camera.id || r.roomId === camera.roomId,
  );

  const warnStyleMap: Record<0 | 1 | 2 | 3, string> = {
    0: 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-400',
    1: 'bg-amber-500/16 text-amber-700 dark:text-amber-400',
    2: 'bg-orange-500/18 text-orange-700 dark:text-orange-400',
    3: 'bg-red-500/18 text-red-700 dark:text-red-400',
  };

  const commitConfig = (next: RoomEventSelection) => {
    setEventCfg(next);
    if (next.outOfRoi !== camera.roiEnabled && canToggleROI) {
      onToggleROI(camera.id);
    }
    onUpdateCameraConfig?.(camera.id, next);
  };

  const toggleEventKey = (key: keyof CameraDetectionConfig | 'outOfRoi') => {
    const next: RoomEventSelection = {
      ...eventCfg,
      [key]: !eventCfg[key],
    };
    commitConfig(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết ${camera.roomName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl rounded-2xl p-5 bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-2xl my-auto max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-[var(--border-glass)]">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">{camera.roomName}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                  warnStyleMap[camera.warningLevel]
                }`}
              >
                {t(`warn.${camera.warningLevel}`)}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Mã cam: <span className="font-mono-tabular">{camera.id}</span> · Phòng:{' '}
              <span className="font-mono-tabular">{camera.roomId}</span> · GVCN:{' '}
              {camera.teacherName} · Sĩ số: {camera.studentCount}
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng chi tiết phòng"
            onClick={onClose}
            className="p-2 rounded-xl border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body 2 columns */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4 mt-4">
          {/* Left column: Stream + Controls + Warning Levels + Camera & Event Config */}
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] flex-wrap">
              <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-sky-400" />
                Luồng camera & cấu hình phòng
              </span>
              <span className="font-mono-tabular uppercase">
                {camera.status} · {camera.latencyMs}ms · {camera.fps}fps
              </span>
            </div>

            <div className="rounded-xl overflow-hidden bg-slate-950 aspect-video border border-[var(--border-glass)]">
              <CameraFeedCanvas camera={camera} className="w-full h-full block" />
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-xs text-[var(--text-primary)]">
              Trạng thái hiện tại: <strong>{camera.anomalyNote}</strong>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={!canToggleAI}
                onClick={() => onToggleAI(camera.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45 ${
                  camera.aiEnabled
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-sky-500/40'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-glass)]'
                }`}
              >
                {t(camera.aiEnabled ? 'dash.aiOn' : 'dash.aiOff')}
              </button>

              <button
                type="button"
                disabled={!canToggleROI}
                onClick={() => onToggleROI(camera.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45 ${
                  camera.roiEnabled
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-sky-500/40'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-glass)]'
                }`}
              >
                {t(camera.roiEnabled ? 'dash.roiOn' : 'dash.roiOff')}
              </button>

              <button
                type="button"
                onClick={() => onRestartCamera(camera.id)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Khởi động lại cam
              </button>

              <button
                type="button"
                disabled={camera.aiEnabled || !canSendReports}
                onClick={() => onSendReport(camera.id)}
                className="ml-auto px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Gửi báo cáo
              </button>
            </div>

            {/* Warning levels */}
            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                Cấu hình mức cảnh báo phòng:
              </span>
              <div className="flex items-center gap-1.5">
                {([0, 1, 2, 3] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    disabled={camera.aiEnabled}
                    onClick={() => onSetWarningLevel(camera.id, lvl)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      camera.warningLevel === lvl
                        ? 'border-sky-500 bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-glass)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)]'
                    }`}
                  >
                    L{lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Cấu hình cam & tick chọn loại sự kiện */}
            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-sky-400" />
                  Cấu hình cam & loại sự kiện giám sát
                </span>
                <span className="text-[11px] text-[var(--text-secondary)] font-mono-tabular">
                  {extCam.sourceType === 'ip' ? 'IP / RTSP' : extCam.fileName || 'Video nguồn'}
                </span>
              </div>

              {/* Tham số cam */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-glass)] text-xs">
                  <span className="text-[var(--text-secondary)] inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-sky-400" />
                    Ngưỡng giữ (giây)
                  </span>
                  <input
                    type="number"
                    min={0.5}
                    max={15}
                    step={0.5}
                    value={eventCfg.holdSec}
                    onChange={(e) => {
                      const val = Math.max(0.5, Number(e.target.value) || 1.0);
                      commitConfig({ ...eventCfg, holdSec: val });
                    }}
                    className="w-16 px-2 py-0.5 rounded border border-[var(--border-glass)] bg-[var(--input-bg)] text-right font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-glass)] text-xs cursor-pointer select-none">
                  <span className="text-[var(--text-secondary)]">Lặp lại video liên tục</span>
                  <input
                    type="checkbox"
                    checked={eventCfg.loopVideo}
                    onChange={(e) => commitConfig({ ...eventCfg, loopVideo: e.target.checked })}
                    className="accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                  />
                </label>
              </div>

              {/* Tick chọn loại sự kiện */}
              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Tick chọn loại sự kiện cảnh báo:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EVENT_ITEMS.map((item) => {
                    const checked = Boolean(eventCfg[item.key]);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleEventKey(item.key)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-start gap-2 ${
                          checked
                            ? 'bg-sky-500/12 border-sky-500/50 text-[var(--text-primary)]'
                            : 'bg-[var(--surface-elevated)] border-[var(--border-glass)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold leading-snug">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] leading-tight mt-0.5">
                            {item.hint}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Violation history */}
          <div className="flex flex-col rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Lịch sử vi phạm & ghi nhận phòng
              </h3>
              <span className="text-xs text-[var(--text-secondary)] font-mono-tabular">
                {roomReports.length} bản ghi
              </span>
            </div>

            {roomReports.length === 0 ? (
              <div className="flex-1 min-h-[260px] grid place-items-center text-center p-6 rounded-xl border border-dashed border-[var(--border-glass)]">
                <p className="text-xs text-[var(--text-secondary)]">
                  Chưa có lịch sử vi phạm hoặc báo cáo nào được ghi nhận cho phòng này.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-[540px] overflow-y-auto pr-1">
                {roomReports.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-glass)] flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs font-bold text-[var(--text-primary)]">
                        {r.statusTitle}
                      </strong>
                      <span className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                        {r.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{r.plainSummary}</p>
                    {r.snapshot && (
                      <button
                        type="button"
                        onClick={() => onInspectReport(r)}
                        className="mt-1 rounded-lg overflow-hidden border border-[var(--border-glass)] cursor-pointer"
                      >
                        <img
                          src={r.snapshot}
                          alt={`Minh chứng ${r.roomName}`}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-28 object-cover block"
                        />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};