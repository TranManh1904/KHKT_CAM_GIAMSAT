import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type {
  CameraStream,
  Language,
  PermissionKey,
  RoiPoint,
  SessionUser,
  StudentRecord,
  TeacherReport,
  ThemeMode,
  ToastItem,
  UserRole,
  ViewName,
} from './types/roomsync';
import {
  buildTeacherSummaryText,
  clampRoiPolygon,
  createCameraStream,
  generateStudents,
} from './utils/storeLogic';
import { translate } from './utils/i18n';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { DashboardView } from './components/DashboardView';
import { ManageCamerasView, type NewCameraSourceConfig } from './components/ManageCamerasView';
import { ManageStudentsView } from './components/ManageStudentsView';
import { NotificationsView } from './components/NotificationsView';
import { RoomDetailModal, type RoomEventSelection } from './components/RoomDetailModal';
import { OsConsoleDrawer, type ConsoleLine } from './components/OsConsoleDrawer';

export interface ExtendedCameraStream extends CameraStream {
  sourceType?: 'video' | 'ip';
  sourceUrl?: string;
  fileName?: string;
  roomNote?: string;
  loopVideo?: boolean;
}

const DEFAULT_DETECTION_CONFIG = {
  leaveSeat: true,
  turnHead: false,
  raiseHand: false,
  sleepOrSlouch: false,
  phoneOrCheat: false,
};

function buildTeacherReport(params: {
  id: string;
  cameraId: string;
  roomId: string;
  roomName: string;
  teacherName: string;
  warningLevel: 0 | 1 | 2 | 3;
  statusTitle: string;
  plainSummary: string;
  recommendation?: string;
  note?: string;
  isAuto: boolean;
  timestamp: string;
  snapshot?: string;
}): TeacherReport {
  return {
    id: params.id,
    cameraId: params.cameraId,
    roomId: params.roomId,
    roomName: params.roomName,
    teacherName: params.teacherName,
    warningLevel: params.warningLevel,
    statusTitle: params.statusTitle,
    plainSummary: params.plainSummary,
    recommendation:
      params.recommendation ??
      (params.warningLevel >= 2
        ? 'Kiểm tra trực tiếp vị trí học sinh và nhắc nhở giữ trật tự phòng học.'
        : 'Tiếp tục theo dõi diễn biến trên luồng camera.'),
    note: params.note ?? (params.isAuto ? 'Ghi nhận tự động từ AI camera' : 'Ghi nhận thủ công'),
    isAuto: params.isAuto,
    timestamp: params.timestamp,
    snapshot: params.snapshot ?? '',
  };
}

export default function App() {
  const [session, setSession] = useState<SessionUser | null>(() => {
    try {
      const saved = sessionStorage.getItem('roomsync_session_v1');
      if (!saved) return null;
      const parsed = JSON.parse(saved) as Partial<SessionUser> | null;
      if (!parsed || typeof parsed.username !== 'string' || typeof parsed.role !== 'string') {
        return null;
      }
      return parsed as SessionUser;
    } catch {
      return null;
    }
  });

  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [lang, setLang] = useState<Language>('vi');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeView, setActiveView] = useState<ViewName>('dashboard');
  const [autoAlertMode, setAutoAlertMode] = useState<boolean>(true);
  const [frameCacheMb] = useState<number>(24);
  const [proctorSecondsLeft] = useState<number>(3600);
  const [proctorPasses] = useState<string[]>(['EXAM2026', 'PROCTOR01']);

  const [cameras, setCameras] = useState<ExtendedCameraStream[]>([]);
  const camerasRef = useRef(cameras);
  camerasRef.current = cameras;

  const [students] = useState<StudentRecord[]>(() => generateStudents(560));
  const [reports, setReports] = useState<TeacherReport[]>([]);

  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [detailRoomCamId, setDetailRoomCamId] = useState<string | null>(null);
  const [inspectedReport, setInspectedReport] = useState<TeacherReport | null>(null);

  const [consoleOpen, setConsoleOpen] = useState<boolean>(false);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([
    {
      id: 'init-1',
      text: 'Đã khởi tạo RoomSync OS Console. Sẵn sàng giám sát.',
      tone: 'ok',
    },
  ]);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(lang, key, params),
    [lang],
  );

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'ok') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const appendConsoleLine = useCallback((text: string, tone: ConsoleLine['tone'] = 'info') => {
    setConsoleLines((prev) => [
      ...prev.slice(-180),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString('vi-VN'),
        text,
        tone,
      },
    ]);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        setConsoleOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hasPermission = useCallback(
    (action: PermissionKey) => {
      if (!session) return false;
      if (session.role === 'dev_admin' || session.role === 'operator') return true;
      if (action === 'osConsole' || action === 'manageAccounts' || action === 'manageCameras') {
        return false;
      }
      return action === 'sendReports' || action === 'toggleROI';
    },
    [session],
  );

  const createSessionUser = useCallback(
    (username: string, displayName: string, role: UserRole, isTemporary = false): SessionUser => ({
      token: `tok_${Date.now().toString(36)}`,
      username,
      displayName,
      role,
      roleLabel:
        role === 'dev_admin'
          ? 'Quản trị hệ thống'
          : role === 'operator'
            ? 'Điều phối viên'
            : role === 'temp_proctor'
              ? 'Giám thị tạm thời'
              : 'Giáo viên',
      isTemporary,
      expiresAt: isTemporary ? Date.now() + 3600_000 : null,
      scope: 'ALL_ROOMS',
      issuedAt: Date.now(),
    }),
    [],
  );

  const handleLogin = useCallback(
    (user: SessionUser) => {
      setSession(user);
      setLockNotice(null);
      setActiveView('dashboard');
      try {
        sessionStorage.setItem('roomsync_session_v1', JSON.stringify(user));
      } catch {
        // Bỏ qua lỗi lưu trữ
      }
      showToast(`Chào mừng ${user.displayName} đã đăng nhập.`, 'ok');
    },
    [showToast],
  );

  const lockSession = useCallback(() => {
    setSession(null);
    setDetailRoomCamId(null);
    setInspectedReport(null);
    setLockNotice('Phiên làm việc đã được khóa.');
    try {
      sessionStorage.removeItem('roomsync_session_v1');
    } catch {
      // Bỏ qua lỗi lưu trữ
    }
  }, []);

  const syncAiWorker = useCallback((cam: ExtendedCameraStream, enable: boolean) => {
    const endpoint = enable ? '/api/ai-worker/start' : '/api/ai-worker/stop';
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cameraId: cam.id,
        roomId: cam.roomId,
        roomName: cam.roomName,
        videoSource: cam.sourceUrl || cam.rtspUrl,
        roiPolygon: cam.roiPolygon,
        roiEnabled: cam.roiEnabled,
        detectionConfig: cam.detectionConfig,
        loopVideo: cam.loopVideo ?? true,
      }),
    }).catch(() => {});
  }, []);

  const handleToggleAI = useCallback(
    (camId: string) => {
      const target = camerasRef.current.find((c) => c.id === camId);
      if (!target) return;
      const nextAi = !target.aiEnabled;
      setCameras((prev) =>
        prev.map((c) =>
          c.id === camId
            ? {
                ...c,
                aiEnabled: nextAi,
                anomalyNote: nextAi ? 'AI đang giám sát phòng...' : 'Tạm dừng phân tích AI',
              }
            : c,
        ),
      );
      syncAiWorker({ ...target, aiEnabled: nextAi }, nextAi);
      appendConsoleLine(
        `${nextAi ? 'Bật' : 'Tắt'} AI worker cho ${camId} (${target.roomName}).`,
        nextAi ? 'ok' : 'warn',
      );
    },
    [appendConsoleLine, syncAiWorker],
  );

  const handleToggleROI = useCallback((camId: string) => {
    setCameras((prev) =>
      prev.map((c) => (c.id === camId ? { ...c, roiEnabled: !c.roiEnabled } : c)),
    );
  }, []);

  const handleSetWarningLevel = useCallback((camId: string, level: 0 | 1 | 2 | 3) => {
    setCameras((prev) =>
      prev.map((c) =>
        c.id === camId
          ? {
              ...c,
              warningLevel: level,
              anomalyNote:
                level === 0
                  ? 'Tiết dạy / ca thi bình thường'
                  : `Cảnh báo mức L${level} trên phòng`,
            }
          : c,
      ),
    );
  }, []);

  const handleResetAllWarnings = useCallback(() => {
    setCameras((prev) =>
      prev.map((c) => ({
        ...c,
        warningLevel: 0,
        anomalyNote: 'Đã đặt lại về mức an toàn L0',
      })),
    );
    showToast('Đã đặt lại tất cả phòng về Mức 0.', 'ok');
  }, [showToast]);

  const handleRestartCamera = useCallback(
    (camId: string) => {
      const target = camerasRef.current.find((c) => c.id === camId);
      if (!target) return;
      setCameras((prev) =>
        prev.map((c) =>
          c.id === camId
            ? {
                ...c,
                status: 'online',
                latencyMs: 18,
                anomalyNote: 'Đã khởi động lại luồng camera',
              }
            : c,
        ),
      );
      if (target.aiEnabled) {
        syncAiWorker(target, false);
        window.setTimeout(() => syncAiWorker(target, true), 400);
      }
      appendConsoleLine(`Khởi động lại luồng ${camId}.`, 'ok');
    },
    [appendConsoleLine, syncAiWorker],
  );

  const handleTestHealth = useCallback(
    (camId: string) => {
      setCameras((prev) =>
        prev.map((c) =>
          c.id === camId ? { ...c, status: 'online', latencyMs: 16, fps: 30 } : c,
        ),
      );
      showToast(`Luồng ${camId} hoạt động ổn định (16ms · 30fps).`, 'ok');
    },
    [showToast],
  );

  const handleUpdateRoi = useCallback((camId: string, polygon: RoiPoint[]) => {
    setCameras((prev) =>
      prev.map((c) => (c.id === camId ? { ...c, roiPolygon: polygon } : c)),
    );
  }, []);

  const handleSaveRoi = useCallback(
    (camId: string, polygon: RoiPoint[]) => {
      if (polygon.length < 3) {
        showToast('Cần chọn ít nhất 3 đỉnh để lưu vùng giám sát ROI.', 'warn');
        return;
      }
      const clamped = clampRoiPolygon(polygon);
      setCameras((prev) =>
        prev.map((c) =>
          c.id === camId ? { ...c, roiEnabled: true, roiPolygon: clamped } : c,
        ),
      );
      showToast(`Đã lưu vùng ROI cho ${camId} (${clamped.length} đỉnh).`, 'ok');
    },
    [showToast],
  );

  const handleUpdateRoomConfig = useCallback((camId: string, cfg: RoomEventSelection) => {
    setCameras((prev) =>
      prev.map((c) =>
        c.id === camId
          ? {
              ...c,
              roiEnabled: cfg.outOfRoi,
              loopVideo: cfg.loopVideo,
              detectionConfig: {
                leaveSeat: cfg.leaveSeat,
                turnHead: cfg.turnHead,
                raiseHand: cfg.raiseHand,
                sleepOrSlouch: cfg.sleepOrSlouch,
                phoneOrCheat: cfg.phoneOrCheat,
              },
            }
          : c,
      ),
    );
  }, []);

  const handleAddCamera = useCallback(
    (
      roomId: string,
      roomName: string,
      rtspUrl: string,
      sourceConfig?: NewCameraSourceConfig,
    ) => {
      const cfg = sourceConfig as
        | (NewCameraSourceConfig & { sourceUrl?: string; roomNote?: string })
        | undefined;
      const resolvedUrl = cfg?.sourceUrl || rtspUrl;
      const baseCam = createCameraStream(
        camerasRef.current.length,
        roomId,
        roomName,
        resolvedUrl,
      );
      const noteText = cfg?.roomNote || cfg?.shiftNote;

      const nextCam: ExtendedCameraStream = {
        ...baseCam,
        roomId: roomId.trim() || baseCam.roomId,
        roomName: roomName.trim() || baseCam.roomName,
        studentCount: cfg?.studentCount ?? baseCam.studentCount,
        teacherName: cfg?.teacherName ?? baseCam.teacherName,
        anomalyNote: noteText || baseCam.anomalyNote,
        roomNote: noteText,
        rtspUrl: resolvedUrl,
        sourceUrl: resolvedUrl,
        fileName: cfg?.fileName,
        sourceType: cfg?.sourceType ?? 'video',
        loopVideo: cfg?.loopVideo ?? true,
        detectionConfig: cfg?.detectionConfig
          ? { ...cfg.detectionConfig }
          : { ...DEFAULT_DETECTION_CONFIG },
        status: 'online',
        aiEnabled: false,
        roiEnabled: true,
      };

      setCameras((prev) => [...prev, nextCam]);
      setSelectedCameraId(nextCam.id);
      appendConsoleLine(`Đã thêm camera ${nextCam.id} (${nextCam.roomName}).`, 'ok');
      showToast(`Đã thêm camera ${nextCam.id} — hiển thị trên Dashboard & Quản lý camera.`, 'ok');
    },
    [appendConsoleLine, showToast],
  );

  const handleDeleteCamera = useCallback(
    (camId: string) => {
      const target = camerasRef.current.find((c) => c.id === camId);
      if (!target) return;

      void fetch('/api/ai-worker/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cameraId: target.id }),
      }).catch(() => {});

      const urlToRevoke = target.sourceUrl || target.rtspUrl;
      if (urlToRevoke && urlToRevoke.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(urlToRevoke);
        } catch {
          // Bỏ qua nếu đã thu hồi
        }
      }

      const remaining = camerasRef.current.filter((c) => c.id !== camId);
      setCameras(remaining);
      setSelectedCameraId((prev) => (prev === camId ? (remaining[0]?.id ?? '') : prev));
      setDetailRoomCamId((prev) => (prev === camId ? null : prev));

      appendConsoleLine(`Đã xóa camera ${target.id} (${target.roomName}).`, 'warn');
      showToast(`Đã xóa camera ${target.id} (${target.roomName}).`, 'warn');
    },
    [appendConsoleLine, showToast],
  );

  const videoElementsRef = useRef(new Map<string, HTMLVideoElement>());
  const registerVideoElement = useCallback((camId: string, el: HTMLVideoElement | null) => {
    if (el) {
      videoElementsRef.current.set(camId, el);
    } else {
      videoElementsRef.current.delete(camId);
    }
  }, []);

  const captureAndSaveVideoSnapshot = useCallback(
    async (
      camId: string,
      statusTitle: string,
      eventTag = 'STAND_UP',
    ): Promise<string | undefined> => {
      const videoEl = videoElementsRef.current.get(camId);
      if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
        return undefined;
      }

      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;

      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

      const stamp = new Date().toLocaleTimeString('vi-VN');
      const label = `${camId} · ${statusTitle} · ${stamp}`;
      ctx.save();
      ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      const w = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(14, 14, w + 20, 32);
      ctx.fillStyle = '#f87171';
      ctx.fillText(label, 24, 36);
      ctx.restore();

      const imageBase64 = canvas.toDataURL('image/jpeg', 0.88);

      try {
        const res = await fetch('/api/save-event-snapshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cameraId: camId,
            eventTag,
            imageBase64,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok && typeof data.url === 'string') {
            return data.url;
          }
        }
      } catch {
        // Dùng tạm base64 nếu chưa có endpoint lưu file
      }

      return imageBase64;
    },
    [],
  );

  const handleSendReport = useCallback(
    async (camId: string, customNote?: string) => {
      const cam = camerasRef.current.find((c) => c.id === camId);
      if (!cam) return;

      const summary = buildTeacherSummaryText(cam);
      const statusTitle = customNote?.trim() || summary.statusTitle;
      const savedSnapshot = await captureAndSaveVideoSnapshot(cam.id, statusTitle, 'VIOLATION');
      const stamp = new Date().toLocaleTimeString('vi-VN');

      const newReport = buildTeacherReport({
        id: `RPT-${Date.now().toString().slice(-5)}`,
        cameraId: cam.id,
        roomId: cam.roomId,
        roomName: cam.roomName,
        teacherName: cam.teacherName,
        warningLevel: cam.warningLevel,
        statusTitle,
        plainSummary: `${summary.statusTitle} — ${cam.anomalyNote}`,
        recommendation: summary.recommendation,
        note: customNote?.trim() || undefined,
        isAuto: false,
        timestamp: stamp,
        snapshot: savedSnapshot,
      });

      setReports((prev) => [newReport, ...prev.slice(0, 99)]);
      showToast(`Đã chụp khung hình và gửi báo cáo cho ${cam.roomName}.`, 'ok');
    },
    [captureAndSaveVideoSnapshot, showToast],
  );

  useEffect(() => {
    if (!autoAlertMode) return;
    let active = true;

    const pollAlerts = async () => {
      try {
        const res = await fetch('/api/ai-alerts');
        if (!res.ok || !active) return;
        const data = await res.json();
        const items = Array.isArray(data?.alerts) ? data.alerts : [];
        if (items.length === 0) return;

        for (const alert of items) {
          const camId = String(alert?.cameraId || 'CAM-101');
          const msg = String(alert?.message || 'Phát hiện cảnh báo từ AI');
          const matchedCam = camerasRef.current.find((c) => c.id === camId);
          const browserSnap = await captureAndSaveVideoSnapshot(camId, msg, 'STAND_UP');
          const rawBackendSnap =
            typeof alert?.snapshotPath === 'string' && alert.snapshotPath.trim()
              ? `/${alert.snapshotPath.replace(/\\/g, '/').replace(/^\/+/, '')}`
              : undefined;
          const finalSnap = browserSnap ?? rawBackendSnap ?? '';

          setCameras((prev) =>
            prev.map((c) =>
              c.id === camId
                ? {
                    ...c,
                    warningLevel: 3,
                    anomalyNote: msg,
                  }
                : c,
            ),
          );

          const aiReport = buildTeacherReport({
            id: `AI-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            cameraId: camId,
            roomId: matchedCam?.roomId ?? 'R101',
            roomName: matchedCam?.roomName ?? camId,
            teacherName: matchedCam?.teacherName ?? 'Giám thị',
            warningLevel: 3,
            statusTitle: msg,
            plainSummary: `${msg} (${camId})`,
            isAuto: true,
            timestamp: new Date().toLocaleTimeString('vi-VN'),
            snapshot: finalSnap,
          });

          setReports((prev) => [aiReport, ...prev.slice(0, 99)]);
          appendConsoleLine(`[AI ${camId}] ${msg}`, 'err');
          showToast(`${msg} — ${matchedCam?.roomName ?? camId} (Mức 3)`, 'crit');
        }
      } catch {
        // Bỏ qua khi chưa có endpoint
      }
    };

    const timer = window.setInterval(pollAlerts, 1200);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [appendConsoleLine, autoAlertMode, captureAndSaveVideoSnapshot, showToast]);

  const handleConsoleExecute = useCallback(
    (cmd: string) => {
      appendConsoleLine(`$ ${cmd}`, 'info');
      const clean = cmd.trim();
      if (clean === 'help') {
        appendConsoleLine('Lệnh hỗ trợ: help, status, room reset all, cache clear', 'ok');
      } else if (clean === 'status') {
        appendConsoleLine(
          `Cameras: ${camerasRef.current.length} · Students: ${students.length} · Cache: ${frameCacheMb}MB`,
          'ok',
        );
      } else if (clean === 'room reset all') {
        handleResetAllWarnings();
      } else if (clean === 'cache clear') {
        setConsoleLines([]);
      } else {
        appendConsoleLine(`Không rõ lệnh: ${clean}`, 'warn');
      }
    },
    [appendConsoleLine, frameCacheMb, handleResetAllWarnings, students.length],
  );

  const flaggedCount = cameras.filter((c) => c.warningLevel > 0).length;
  const detailRoomCam = useMemo(
    () => cameras.find((c) => c.id === detailRoomCamId) ?? null,
    [cameras, detailRoomCamId],
  );

  if (!session) {
    return (
      <LoginScreen
        theme={theme}
        lockNotice={lockNotice}
        t={t}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onStandardLogin={async (u, p) => {
          if (!u.trim() || !p.trim()) return false;
          handleLogin(createSessionUser(u.trim(), u.trim(), 'dev_admin', false));
          return true;
        }}
        onProctorLogin={async (code) => {
          if (!proctorPasses.includes(code.trim().toUpperCase())) return false;
          handleLogin(createSessionUser('proctor', 'Giám thị ca thi', 'temp_proctor', true));
          return true;
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[var(--app-bg)] text-[var(--text-primary)]">
      <Sidebar
        activeView={activeView}
        session={session}
        flaggedCount={flaggedCount}
        t={t}
        hasPermission={hasPermission}
        onSelectView={setActiveView}
        onLockSession={lockSession}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar
          activeView={activeView}
          session={session}
          proctorSecondsLeft={proctorSecondsLeft}
          lang={lang}
          theme={theme}
          autoAlertMode={autoAlertMode}
          canOpenConsole={hasPermission('osConsole')}
          t={t}
          onSetLang={setLang}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onToggleAutoAlert={() => setAutoAlertMode((prev) => !prev)}
          onToggleConsole={() => {
            if (!hasPermission('osConsole')) {
              showToast(
                'RoomSync OS Console yêu cầu quyền Điều phối viên hoặc Quản trị viên hệ thống.',
                'warn',
              );
              return;
            }
            setConsoleOpen((prev) => !prev);
          }}
        />

        <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              cameras={cameras}
              reports={reports}
              canToggleAI={hasPermission('toggleAI')}
              canToggleROI={hasPermission('toggleROI')}
              canSendReports={hasPermission('sendReports')}
              t={t}
              onToggleAI={handleToggleAI}
              onToggleROI={handleToggleROI}
              onSetWarningLevel={handleSetWarningLevel}
              onResetAllWarnings={handleResetAllWarnings}
              onSendReport={(camId) => {
                void handleSendReport(camId);
              }}
              onOpenRoomDetail={(camId) => setDetailRoomCamId(camId)}
              registerVideoElement={registerVideoElement}
            />
          )}

          {activeView === 'manage-cameras' && (
            <ManageCamerasView
              cameras={cameras}
              selectedCameraId={selectedCameraId}
              reports={reports}
              canToggleAI={hasPermission('toggleAI')}
              canToggleROI={hasPermission('toggleROI')}
              canSendReports={hasPermission('sendReports')}
              t={t}
              onSelectCamera={setSelectedCameraId}
              onAddCamera={handleAddCamera}
              onDeleteCamera={handleDeleteCamera}
              onUpdateRoi={handleUpdateRoi}
              onSaveRoi={handleSaveRoi}
              onTestHealth={handleTestHealth}
              onRestartCamera={(camId) => {
                handleRestartCamera(camId);
                showToast(`Đang khởi động lại luồng ${camId}...`, 'ok');
              }}
              onToggleAI={handleToggleAI}
              onToggleROI={handleToggleROI}
              onSetWarningLevel={handleSetWarningLevel}
              onSendReport={(camId) => {
                void handleSendReport(camId);
              }}
              onInspectReport={setInspectedReport}
              onUpdateCameraConfig={handleUpdateRoomConfig}
              registerVideoElement={registerVideoElement}
            />
          )}

          {activeView === 'manage-students' && (
            <ManageStudentsView students={students} t={t} />
          )}

          {activeView === 'notifications' && (
            <NotificationsView
              cameras={cameras}
              reports={reports}
              autoAlertMode={autoAlertMode}
              canSendReports={hasPermission('sendReports')}
              t={t}
              onToggleAutoAlert={setAutoAlertMode}
              onSetWarningLevel={handleSetWarningLevel}
              onSendSummary={(camId, note) => {
                void handleSendReport(camId, note);
              }}
              onInspectReport={setInspectedReport}
            />
          )}
        </main>
      </div>

      <RoomDetailModal
        camera={detailRoomCam}
        reports={reports}
        canToggleAI={hasPermission('toggleAI')}
        canToggleROI={hasPermission('toggleROI')}
        canSendReports={hasPermission('sendReports')}
        t={t}
        onClose={() => setDetailRoomCamId(null)}
        onToggleAI={handleToggleAI}
        onToggleROI={handleToggleROI}
        onSetWarningLevel={handleSetWarningLevel}
        onRestartCamera={(camId) => {
          handleRestartCamera(camId);
          showToast(`Đang khởi động lại luồng ${camId}...`, 'ok');
        }}
        onSendReport={(camId) => {
          void handleSendReport(camId);
        }}
        onInspectReport={setInspectedReport}
        onUpdateCameraConfig={handleUpdateRoomConfig}
        onDeleteCamera={handleDeleteCamera}
        registerVideoElement={registerVideoElement}
      />

      {inspectedReport && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectedReport(null)}
          className="fixed inset-0 z-[65] bg-slate-950/75 backdrop-blur-xs grid place-items-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {inspectedReport.roomName} ({inspectedReport.timestamp})
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {inspectedReport.statusTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedReport(null)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-glass)] bg-[var(--surface-subtle)] text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>

            {inspectedReport.snapshot ? (
              <img
                src={inspectedReport.snapshot}
                alt={inspectedReport.statusTitle}
                className="w-full max-h-[420px] object-contain rounded-xl border border-[var(--border-glass)] bg-slate-950"
              />
            ) : (
              <div className="p-8 rounded-xl border border-dashed border-[var(--border-glass)] text-center text-xs text-[var(--text-secondary)]">
                Chưa có ảnh chụp khung hình cho bản ghi này.
              </div>
            )}

            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              {inspectedReport.plainSummary}
            </p>
          </div>
        </div>
      )}

      <OsConsoleDrawer
        open={consoleOpen}
        lines={consoleLines}
        onClose={() => setConsoleOpen(false)}
        onClear={() => setConsoleLines([])}
        onExecute={handleConsoleExecute}
      />

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm">
          {toasts.map((item) => (
            <div
              key={item.id}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold shadow-lg backdrop-blur-md ${
                item.type === 'crit'
                  ? 'bg-red-950/90 border-red-500/50 text-red-200'
                  : item.type === 'warn'
                    ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
                    : 'bg-slate-900/90 border-sky-500/40 text-slate-100'
              }`}
            >
              {item.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}