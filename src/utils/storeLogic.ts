import type { CameraStream, RoiPoint, StudentRecord } from '../types/roomsync';

const LAST_NAMES = [
  'Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh',
  'Phan', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ',
];
const FIRST_NAMES = [
  'Minh', 'Anh', 'Linh', 'Khang', 'Vy', 'Huy', 'Trang',
  'Đức', 'Nhi', 'Quang', 'Thảo', 'Tuấn', 'Phúc', 'Chi',
];

const DEFAULT_DETECTION_CONFIG = {
  leaveSeat: true,
  turnHead: false,
  raiseHand: false,
  sleepOrSlouch: false,
  phoneOrCheat: false,
};

export function generateStudents(count = 560): StudentRecord[] {
  const rooms = [
    'R101', 'R102', 'R103', 'R104', 'R105', 'R106', 'R107',
    'R108', 'R109', 'R110', 'R111', 'R112', 'R113', 'R114',
  ];
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const list: StudentRecord[] = [];
  for (let i = 0; i < count; i++) {
    const room = rooms[Math.floor(i / 40) % rooms.length];
    const idxInRoom = i % 40;
    const row = Math.floor(idxInRoom / 8) + 1;
    const col = cols[idxInRoom % 8];
    const ln = LAST_NAMES[(i * 3) % LAST_NAMES.length];
    const mn = FIRST_NAMES[(i * 5 + 2) % FIRST_NAMES.length];
    const fn = FIRST_NAMES[(i * 7 + 1) % FIRST_NAMES.length];
    const mod = i % 37;
    const status: StudentRecord['status'] =
      mod === 11 ? 'flagged' : mod === 29 ? 'absent' : 'present';

    list.push({
      id: `STU-${2026001 + i}`,
      name: `${ln} ${mn} ${fn}`,
      roomId: room,
      seat: `${col}${row}`,
      seatIndex: idxInRoom,
      status,
    });
  }
  return list;
}

export function findCameraByIdOrRoom(
  cameras: CameraStream[],
  key: string,
): CameraStream | undefined {
  const clean = String(key || '').trim().toUpperCase();
  return cameras.find(
    (c) => c.id.toUpperCase() === clean || c.roomId.toUpperCase() === clean,
  );
}

export function clampRoiPolygon(polygon: RoiPoint[]): RoiPoint[] {
  return polygon.map((pt) => ({
    x: Math.max(0.02, Math.min(0.98, Number(pt.x))),
    y: Math.max(0.02, Math.min(0.98, Number(pt.y))),
  }));
}

export function getWarningNote(level: 0 | 1 | 2 | 3): string {
  if (level === 0) return 'Các bàn thi ngay ngắn, ổn định, tư thế thí sinh bình thường.';
  if (level === 1) return 'Ghi nhận cử động lạ nhẹ gần dãy giữa phòng.';
  if (level === 2) return 'Phát hiện đảo mắt khỏi bài và cử chỉ tay lặp lại.';
  return 'NGHIÊM TRỌNG: Dấu hiệu thiết bị trái phép hoặc trao đổi kéo dài trong vùng ROI.';
}

export function clampWarningLevel(level: number): 0 | 1 | 2 | 3 {
  const num = Math.max(0, Math.min(3, Math.round(Number(level) || 0)));
  return num as 0 | 1 | 2 | 3;
}

export function createCameraStream(
  existingCount: number,
  roomId: string,
  roomName: string,
  rtspUrl: string,
): CameraStream {
  const cleanRoom = String(roomId || '').trim().toUpperCase() || `R${105 + existingCount}`;
  const num = cleanRoom.replace(/\D/g, '') || String(100 + existingCount + 1);
  return {
    id: `CAM-${num}`,
    roomId: cleanRoom,
    roomName: String(roomName || '').trim() || `Phòng ${num}`,
    teacherName: 'Giáo viên phụ trách',
    rtspUrl: String(rtspUrl || '').trim() || 'rtsp://10.24.0.10:554/stream1',
    status: 'online',
    aiEnabled: true,
    roiEnabled: true,
    warningLevel: 0,
    studentCount: 30,
    anomalyNote: 'Luồng camera vừa kết nối, chưa có cảnh báo.',
    latencyMs: 19,
    fps: 30,
    bitrateKbps: 4100,
    detectionConfig: { ...DEFAULT_DETECTION_CONFIG },
    roiPolygon: [
      { x: 0.12, y: 0.24 },
      { x: 0.88, y: 0.24 },
      { x: 0.92, y: 0.86 },
      { x: 0.08, y: 0.86 },
    ],
  };
}

export function filterStudentsList(
  students: StudentRecord[],
  query: string,
  room: string,
  status: string,
): StudentRecord[] {
  const q = query.trim().toLowerCase();
  return students.filter((s) => {
    if (room !== 'all' && s.roomId !== room) return false;
    if (status !== 'all' && s.status !== status) return false;
    if (q) {
      const hay = `${s.id} ${s.name} ${s.roomId} ${s.seat}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function buildTeacherSummaryText(cam: CameraStream): {
  statusTitle: string;
  recommendation: string;
} {
  const levelNames: Record<0 | 1 | 2 | 3, string> = {
    0: 'An toàn (Hoạt động thi bình thường)',
    1: 'Cần lưu ý nhẹ (Có cử động nhỏ)',
    2: 'Cảnh báo mất tập trung lặp lại',
    3: 'Cần giám thị kiểm tra khẩn cấp',
  };
  const recommendation =
    cam.warningLevel === 3
      ? `Vui lòng kiểm tra ảnh chụp đính kèm ngay và trao đổi nhẹ nhàng với giám thị tại phòng ${cam.roomId}.`
      : cam.warningLevel >= 1
      ? 'Chưa cần can thiệp ngay trừ khi tái diễn; hệ thống đang tiếp tục theo dõi.'
      : 'Tình hình phòng thi ổn định và trật tự.';
  return {
    statusTitle: levelNames[cam.warningLevel],
    recommendation,
  };
}