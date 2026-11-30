import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Video,
  Wifi,
} from 'lucide-react';
import type { CameraStream, RoiPoint, TeacherReport } from '../types/roomsync';
import { RoomDetailModal, type RoomEventSelection } from './RoomDetailModal';

export interface CameraDetectionConfig {
  leaveSeat: boolean;
  turnHead: boolean;
  raiseHand: boolean;
  sleepOrSlouch: boolean;
  phoneOrCheat: boolean;
}

export interface NewCameraSourceConfig {
  sourceType: 'video' | 'ip';
  sourceUrl?: string;
  fileName?: string;
  studentCount?: number;
  teacherName?: string;
  shiftNote?: string;
  roomNote?: string;
  loopVideo?: boolean;
  detectionConfig?: CameraDetectionConfig;
}

interface ManageCamerasViewProps {
  cameras: (CameraStream & { sourceUrl?: string; loopVideo?: boolean })[];
  selectedCameraId: string;
  reports?: TeacherReport[];
  canToggleAI?: boolean;
  canToggleROI?: boolean;
  canSendReports?: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
  onSelectCamera: (camId: string) => void;
  onAddCamera: (
    roomId: string,
    roomName: string,
    rtspUrl: string,
    sourceConfig?: NewCameraSourceConfig,
  ) => void;
  onDeleteCamera?: (camId: string) => void;
  onUpdateRoi: (camId: string, polygon: RoiPoint[]) => void;
  onSaveRoi: (camId: string, polygon: RoiPoint[]) => void;
  onTestHealth: (camId: string) => void;
  onRestartCamera: (camId: string) => void;
  onToggleAI?: (camId: string) => void;
  onToggleROI?: (camId: string) => void;
  onSetWarningLevel?: (camId: string, level: 0 | 1 | 2 | 3) => void;
  onSendReport?: (camId: string) => void;
  onInspectReport?: (report: TeacherReport) => void;
  onUpdateCameraConfig?: (camId: string, cfg: RoomEventSelection) => void;
  registerVideoElement?: (camId: string, el: HTMLVideoElement | null) => void;
}

const DEFAULT_DETECTION_CONFIG: CameraDetectionConfig = {
  leaveSeat: true,
  turnHead: false,
  raiseHand: false,
  sleepOrSlouch: false,
  phoneOrCheat: false,
};

const SAMPLE_ROI: RoiPoint[] = [
  { x: 0.1, y: 0.18 },
  { x: 0.9, y: 0.18 },
  { x: 0.95, y: 0.9 },
  { x: 0.05, y: 0.9 },
];

const DETECTION_OPTIONS: Array<{
  key: keyof CameraDetectionConfig;
  label: string;
  badge: string;
  active: boolean;
}> = [
  { key: 'leaveSeat', label: 'Bật nhận diện rời khỏi chỗ', badge: 'Hoạt động', active: true },
  { key: 'turnHead', label: 'Nhận diện cử chỉ quay đầu', badge: 'Sắp xử lý', active: false },
  { key: 'raiseHand', label: 'Nhận diện giơ tay bất thường', badge: 'Sắp xử lý', active: false },
  { key: 'sleepOrSlouch', label: 'Nhận diện cúi gằm / ngủ gật', badge: 'Sắp xử lý', active: false },
  { key: 'phoneOrCheat', label: 'Nhận diện thiết bị / gian lận', badge: 'Sắp xử lý', active: false },
];

export const ManageCamerasView: React.FC<ManageCamerasViewProps> = ({
  cameras,
  selectedCameraId,
  reports = [],
  canToggleAI = true,
  canToggleROI = true,
  canSendReports = true,
  t,
  onSelectCamera,
  onAddCamera,
  onDeleteCamera,
  onUpdateRoi,
  onSaveRoi,
  onTestHealth,
  onRestartCamera,
  onToggleAI,
  onToggleROI,
  onSetWarningLevel,
  onSendReport,
  onInspectReport,
  onUpdateCameraConfig,
  registerVideoElement,
}) => {
  const activeCamera = useMemo(
    () => cameras.find((c) => c.id === selectedCameraId) ?? cameras[0] ?? null,
    [cameras, selectedCameraId],
  );

  const [detailModalCamId, setDetailModalCamId] = useState<string | null>(null);
  const detailModalCam = useMemo(
    () => cameras.find((c) => c.id === detailModalCamId) ?? null,
    [cameras, detailModalCamId],
  );

  // Form thêm camera mới — yêu cầu nhập đủ thông tin bắt buộc
  const [sourceMode, setSourceMode] = useState<'video' | 'ip'>('video');
  const [roomId, setRoomId] = useState('');
  const [roomName, setRoomName] = useState('');
  const [studentCount, setStudentCount] = useState<string>('35');
  const [teacherName, setTeacherName] = useState('');
  const [shiftNote, setShiftNote] = useState('');
  const [rtspUrl, setRtspUrl] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [selectedVideoUrl, setSelectedVideoUrl] = useState<string>('');
  const [loopVideo, setLoopVideo] = useState<boolean>(true);
  const [detectionConfig, setDetectionConfig] = useState<CameraDetectionConfig>(
    DEFAULT_DETECTION_CONFIG,
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Vẽ & kéo thả chấm đỉnh ROI
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draftPolygon, setDraftPolygon] = useState<RoiPoint[]>([]);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const wasDraggingRef = useRef<boolean>(false);
  const lastCamIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeCamera) {
      setDraftPolygon([]);
      lastCamIdRef.current = null;
      return;
    }
    if (lastCamIdRef.current !== activeCamera.id) {
      lastCamIdRef.current = activeCamera.id;
      setDraftPolygon(activeCamera.roiPolygon ?? []);
    }
  }, [activeCamera]);

  const activeSourceUrl = useMemo(() => {
    if (!activeCamera) return '';
    return (activeCamera.sourceUrl || activeCamera.rtspUrl || '').trim();
  }, [activeCamera]);

  const isVideoSource = useMemo(() => {
    const lower = activeSourceUrl.toLowerCase();
    return (
      lower.endsWith('.mp4') ||
      lower.endsWith('.webm') ||
      lower.endsWith('.ogg') ||
      lower.startsWith('blob:') ||
      lower.startsWith('/static/video/') ||
      lower.includes('/static/video/')
    );
  }, [activeSourceUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    if (!isVideoSource) {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y <= height; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }

    if (draftPolygon.length >= 3) {
      ctx.save();
      ctx.beginPath();
      draftPolygon.forEach((pt, idx) => {
        const px = pt.x * width;
        const py = pt.y * height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.restore();
    } else if (draftPolygon.length === 2) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(draftPolygon[0].x * width, draftPolygon[0].y * height);
      ctx.lineTo(draftPolygon[1].x * width, draftPolygon[1].y * height);
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.restore();
    }

    draftPolygon.forEach((pt, idx) => {
      const px = pt.x * width;
      const py = pt.y * height;
      const isActiveVertex = draggingIdx === idx;

      ctx.beginPath();
      ctx.arc(px, py, isActiveVertex ? 13 : 10, 0, Math.PI * 2);
      ctx.fillStyle = isActiveVertex
        ? 'rgba(56, 189, 248, 0.35)'
        : 'rgba(56, 189, 248, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, isActiveVertex ? 8 : 6.5, 0, Math.PI * 2);
      ctx.fillStyle = isActiveVertex ? '#facc15' : '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(String(idx + 1), px + 11, py - 6);
    });
  }, [draftPolygon, draggingIdx, isVideoSource, activeCamera?.id]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): RoiPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const nx = Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height));
    return { x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) };
  };

  const findHitVertexIndex = (e: React.PointerEvent<HTMLCanvasElement>): number => {
    const canvas = canvasRef.current;
    if (!canvas) return -1;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;

    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const hitRadiusPx = 16;

    for (let i = draftPolygon.length - 1; i >= 0; i--) {
      const vx = draftPolygon[i].x * rect.width;
      const vy = draftPolygon[i].y * rect.height;
      if (Math.hypot(clickX - vx, clickY - vy) <= hitRadiusPx) {
        return i;
      }
    }
    return -1;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeCamera) return;
    const hitIdx = findHitVertexIndex(e);
    if (hitIdx !== -1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingIdx(hitIdx);
      wasDraggingRef.current = true;
    } else {
      wasDraggingRef.current = false;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdx === null) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    setDraftPolygon((prev) => prev.map((v, i) => (i === draggingIdx ? pt : v)));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdx === null) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const pt = getNormalizedPoint(e);
    const updated = pt
      ? draftPolygon.map((v, i) => (i === draggingIdx ? pt : v))
      : draftPolygon;
    setDraftPolygon(updated);
    setDraggingIdx(null);
    if (activeCamera) {
      onUpdateRoi(activeCamera.id, updated);
    }
    window.setTimeout(() => {
      wasDraggingRef.current = false;
    }, 0);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeCamera || wasDraggingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height));
    const nextPoly = [...draftPolygon, { x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) }];
    setDraftPolygon(nextPoly);
    onUpdateRoi(activeCamera.id, nextPoly);
  };

  const handleClearRoi = () => {
    if (!activeCamera) return;
    setDraggingIdx(null);
    setDraftPolygon([]);
    onUpdateRoi(activeCamera.id, []);
    if (activeCamera.roiEnabled && onToggleROI) {
      onToggleROI(activeCamera.id);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFileName('');
      setSelectedVideoUrl('');
      return;
    }
    setSelectedFileName(file.name);
    const objectUrl = URL.createObjectURL(file);
    setSelectedVideoUrl(objectUrl);
    setFormError(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanRoomId = roomId.trim();
    const cleanRoomName = roomName.trim();
    const cleanTeacher = teacherName.trim();
    const parsedStudents = Number(studentCount);

    if (sourceMode === 'video' && !selectedVideoUrl) {
      setFormError('Vui lòng chọn tệp video từ máy trước khi thêm.');
      return;
    }
    if (sourceMode === 'ip' && !rtspUrl.trim()) {
      setFormError('Vui lòng nhập địa chỉ RTSP / IP camera.');
      return;
    }
    if (!cleanRoomId) {
      setFormError('Vui lòng nhập Mã phòng.');
      return;
    }
    if (!cleanRoomName) {
      setFormError('Vui lòng nhập Tên phòng.');
      return;
    }
    if (!Number.isFinite(parsedStudents) || parsedStudents < 1) {
      setFormError('Vui lòng nhập Số lượng học sinh hợp lệ (>= 1).');
      return;
    }
    if (!cleanTeacher) {
      setFormError('Vui lòng nhập tên GVCN / Giám thị phòng học.');
      return;
    }

    const resolvedUrl = sourceMode === 'video' ? selectedVideoUrl : rtspUrl.trim();

    setFormError(null);
    onAddCamera(cleanRoomId, cleanRoomName, resolvedUrl, {
      sourceType: sourceMode,
      sourceUrl: resolvedUrl,
      fileName: sourceMode === 'video' ? selectedFileName : undefined,
      studentCount: Math.floor(parsedStudents),
      teacherName: cleanTeacher,
      shiftNote: shiftNote.trim() || undefined,
      roomNote: shiftNote.trim() || undefined,
      loopVideo,
      detectionConfig,
    });

    setRoomId('');
    setRoomName('');
    setStudentCount('35');
    setTeacherName('');
    setShiftNote('');
    setRtspUrl('');
    setSelectedFileName('');
    setSelectedVideoUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const confirmDeleteCam = (camId: string, camRoomName: string) => {
    if (!onDeleteCamera) return;
    if (window.confirm(`Bạn có chắc muốn xóa camera ${camId} (${camRoomName}) không?`)) {
      onDeleteCamera(camId);
      if (detailModalCamId === camId) {
        setDetailModalCamId(null);
      }
    }
  };

  const statusBadgeClass = (status: CameraStream['status']) => {
    if (status === 'online') {
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35';
    }
    if (status === 'degraded') {
      return 'bg-amber-500/15 text-amber-400 border-amber-500/35';
    }
    return 'bg-rose-500/15 text-rose-400 border-rose-500/35';
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-4 items-start">
        {/* Cột trái */}
        <div className="flex flex-col gap-4">
          <section className="rounded-2xl p-4 bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Danh sách luồng Camera
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Chọn camera để kiểm tra kết nối hoặc vẽ vùng quan tâm ROI.
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md text-xs font-mono-tabular font-semibold bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-glass)]">
                {cameras.length}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 max-h-[340px] overflow-y-auto pr-0.5">
              {cameras.length === 0 ? (
                <div className="p-5 rounded-xl border border-dashed border-[var(--border-glass)] text-center text-xs text-[var(--text-secondary)]">
                  Chưa có camera nào trong danh sách. Hãy nhập đủ thông tin bên dưới để thêm.
                </div>
              ) : (
                cameras.map((cam) => {
                  const isSelected = activeCamera?.id === cam.id;
                  return (
                    <div
                      key={cam.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectCamera(cam.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectCamera(cam.id);
                        }
                      }}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500/10 border-sky-500/60 shadow-sm'
                          : 'bg-[var(--surface-subtle)] border-[var(--border-glass)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-mono-tabular font-bold text-[var(--text-primary)]">
                              {cam.id}
                            </span>
                            <span className="text-xs text-[var(--text-secondary)]">·</span>
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {cam.roomId}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                            {cam.roomName}
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-bold uppercase border shrink-0 ${statusBadgeClass(
                            cam.status,
                          )}`}
                        >
                          {cam.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[var(--border-glass)]">
                        <span className="text-[11px] text-[var(--text-secondary)] truncate">
                          GVCN: {cam.teacherName}
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailModalCamId(cam.id);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-sky-500/40 bg-sky-500/12 hover:bg-sky-500/22 text-[11px] font-semibold text-sky-300 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Chi tiết</span>
                          </button>

                          {onDeleteCamera && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                confirmDeleteCam(cam.id, cam.roomName);
                              }}
                              title={`Xóa camera ${cam.id}`}
                              aria-label={`Xóa camera ${cam.id}`}
                              className="p-1.5 rounded-md border border-red-500/45 bg-red-500/15 hover:bg-red-500/25 text-red-500 dark:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Form thêm luồng camera mới */}
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-2xl p-4 bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-sm flex flex-col gap-3"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Thêm luồng camera mới
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('video');
                  setFormError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  sourceMode === 'video'
                    ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                    : 'bg-[var(--surface-subtle)] border-[var(--border-glass)] text-[var(--text-secondary)]'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video từ máy</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceMode('ip');
                  setFormError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  sourceMode === 'ip'
                    ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                    : 'bg-[var(--surface-subtle)] border-[var(--border-glass)] text-[var(--text-secondary)]'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>Thêm IP từ Cam</span>
              </button>
            </div>

            {sourceMode === 'video' ? (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Chọn tệp video (.mp4) *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleFileChange}
                  className="text-xs text-[var(--text-secondary)] file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[var(--border-glass)] file:text-xs file:font-semibold file:bg-[var(--surface-subtle)] file:text-[var(--text-primary)] hover:file:bg-[var(--surface-hover)] cursor-pointer"
                />
                <span className="text-[11px] font-mono-tabular text-[var(--text-secondary)] truncate">
                  Tệp đã chọn: {selectedFileName || 'Chưa chọn tệp'}
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Địa chỉ RTSP / HTTP Stream *
                </label>
                <input
                  type="text"
                  value={rtspUrl}
                  onChange={(e) => setRtspUrl(e.target.value)}
                  placeholder="rtsp://192.168.1.50:554/stream1"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs text-[var(--text-primary)]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Mã phòng *
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="Ví dụ: P101"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs text-[var(--text-primary)]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Số lượng học sinh *
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={studentCount}
                  onChange={(e) => setStudentCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs font-mono-tabular text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Tên phòng *
              </label>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Ví dụ: Phòng 101 — Tin học"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                GVCN / Giám thị phòng học *
              </label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="Tên GV chủ nhiệm"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Ghi chú ca / môn giám sát (tùy chọn)
              </label>
              <input
                type="text"
                value={shiftNote}
                onChange={(e) => setShiftNote(e.target.value)}
                placeholder="Ví dụ: Kiểm tra giữa kỳ — theo dõi rời chỗ"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs text-[var(--text-primary)]"
              />
            </div>

            {sourceMode === 'video' && (
              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-xs cursor-pointer select-none">
                <span className="text-[var(--text-secondary)]">Tự động phát lặp lại video</span>
                <input
                  type="checkbox"
                  checked={loopVideo}
                  onChange={(e) => setLoopVideo(e.target.checked)}
                  className="accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                />
              </label>
            )}

            <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                <span>Cấu hình nhận diện camera</span>
              </div>

              {DETECTION_OPTIONS.map((opt) => {
                const checked = detectionConfig[opt.key];
                return (
                  <label
                    key={opt.key}
                    className="flex items-center justify-between gap-2 text-xs cursor-pointer select-none py-0.5"
                  >
                    <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDetectionConfig((prev) => ({
                            ...prev,
                            [opt.key]: e.target.checked,
                          }))
                        }
                        className="accent-sky-500 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>{opt.label}</span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        opt.active
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-slate-500/15 text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  </label>
                );
              })}
            </div>

            {formError && (
              <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              <span>Thêm vào danh sách giám sát</span>
            </button>
          </form>
        </div>

        {/* Cột phải: Khung xem trước & kéo/vẽ đa giác ROI */}
        <section className="rounded-2xl p-4 bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-sm">
          {!activeCamera ? (
            <div className="min-h-[420px] grid place-items-center text-center p-6 rounded-xl border border-dashed border-[var(--border-glass)]">
              <p className="text-sm text-[var(--text-secondary)]">
                Chưa có camera nào được chọn. Hãy nhập đủ thông tin ở cột bên trái để thêm.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              <header className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {activeCamera.roomName}
                  </h3>
                  <p className="font-mono-tabular text-xs text-[var(--text-secondary)] mt-0.5 truncate max-w-xl">
                    {activeSourceUrl}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setDetailModalCamId(activeCamera.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-semibold text-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Cam chi tiết phòng học</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTestHealth(activeCamera.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t('cam.testHealth')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRestartCamera(activeCamera.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
                    <span>{t('cam.restartFeed')}</span>
                  </button>

                  {onDeleteCamera && (
                    <button
                      type="button"
                      onClick={() => confirmDeleteCam(activeCamera.id, activeCamera.roomName)}
                      title={`Xóa camera ${activeCamera.id}`}
                      aria-label={`Xóa camera ${activeCamera.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/45 bg-red-500/15 hover:bg-red-500/25 text-xs font-semibold text-red-500 dark:text-red-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa cam</span>
                    </button>
                  )}
                </div>
              </header>

              <div className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2 font-mono-tabular">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-bold text-emerald-400 uppercase">
                    {activeCamera.status}
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    · {activeCamera.latencyMs} ms
                  </span>
                </div>

                <div className="text-[var(--text-secondary)] font-mono-tabular">
                  GVCN:{' '}
                  <strong className="text-[var(--text-primary)]">{activeCamera.teacherName}</strong>{' '}
                  · Sĩ số:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {activeCamera.studentCount} HS
                  </strong>{' '}
                  · {activeCamera.fps}fps
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Chế độ vẽ đa giác ROI</strong> ·{' '}
                  <span className="font-mono-tabular">{draftPolygon.length} đỉnh</span> (nhấp để
                  thêm đỉnh, giữ kéo chấm để mở rộng)
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPolygon(SAMPLE_ROI);
                      onUpdateRoi(activeCamera.id, SAMPLE_ROI);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                  >
                    Thêm ROI mẫu
                  </button>

                  <button
                    type="button"
                    onClick={handleClearRoi}
                    className="px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-red-400 cursor-pointer"
                  >
                    Xóa vùng ROI
                  </button>

                  <button
                    type="button"
                    onClick={() => onSaveRoi(activeCamera.id, draftPolygon)}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Lưu vùng ROI
                  </button>
                </div>
              </div>

              <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video border border-[var(--border-glass)] select-none">
                {isVideoSource && (
                  <video
                    ref={(el) => registerVideoElement?.(activeCamera.id, el)}
                    key={activeSourceUrl}
                    src={activeSourceUrl}
                    autoPlay
                    muted
                    loop={activeCamera.loopVideo ?? true}
                    playsInline
                    crossOrigin="anonymous"
                    className="w-full h-full object-cover block pointer-events-none"
                  />
                )}
                <canvas
                  ref={canvasRef}
                  width={960}
                  height={540}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  onClick={handleCanvasClick}
                  className={`absolute inset-0 w-full h-full touch-none block ${
                    draggingIdx !== null ? 'cursor-grabbing' : 'cursor-crosshair'
                  }`}
                />
              </div>
            </div>
          )}
        </section>
      </div>

      <RoomDetailModal
        camera={detailModalCam}
        reports={reports}
        canToggleAI={canToggleAI}
        canToggleROI={canToggleROI}
        canSendReports={canSendReports}
        t={t}
        onClose={() => setDetailModalCamId(null)}
        onToggleAI={(camId) => onToggleAI?.(camId)}
        onToggleROI={(camId) => onToggleROI?.(camId)}
        onSetWarningLevel={(camId, lvl) => onSetWarningLevel?.(camId, lvl)}
        onRestartCamera={onRestartCamera}
        onSendReport={(camId) => onSendReport?.(camId)}
        onInspectReport={(rep) => onInspectReport?.(rep)}
        onUpdateCameraConfig={onUpdateCameraConfig}
        onDeleteCamera={(camId) => {
          onDeleteCamera?.(camId);
          setDetailModalCamId(null);
        }}
      />
    </div>
  );
};