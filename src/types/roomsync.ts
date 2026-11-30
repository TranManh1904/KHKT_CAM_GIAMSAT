export type Language = 'vi';
export type ThemeMode = 'dark' | 'light';
export type ViewName =
  | 'dashboard'
  | 'manage-accounts'
  | 'manage-students'
  | 'manage-cameras'
  | 'notifications';

export type UserRole = 'dev_admin' | 'operator' | 'teacher' | 'temp_proctor';

export type PermissionKey =
  | 'toggleAI'
  | 'toggleROI'
  | 'sendReports'
  | 'manageStudents'
  | 'manageCameras'
  | 'manageAccounts'
  | 'osConsole';

export type TeacherPermissions = Record<Exclude<PermissionKey, 'manageAccounts'>, boolean> & {
  manageAccounts: boolean;
};

export interface SessionUser {
  token: string;
  username: string;
  displayName: string;
  role: UserRole;
  roleLabel: string;
  isTemporary: boolean;
  expiresAt: number | null;
  scope: string;
  issuedAt: number;
}

export interface HardcodedUserRecord {
  username: string;
  displayName: string;
  role: UserRole;
  roleLabel: string;
  salt: string;
  hash: string;
  policy: string;
}

export interface ProctorPassEntry {
  id: string;
  codeHint: string;
  salt: string;
  hash: string;
  scope: string;
  ttlMinutes: number;
  active: boolean;
}

export interface RoiPoint {
  x: number;
  y: number;
}

export interface CameraStream {
  detectionConfig: any;
  id: string;
  roomId: string;
  roomName: string;
  teacherName: string;
  rtspUrl: string;
  status: 'online' | 'restarting';
  aiEnabled: boolean;
  roiEnabled: boolean;
  warningLevel: 0 | 1 | 2 | 3;
  studentCount: number;
  anomalyNote: string;
  latencyMs: number;
  fps: number;
  bitrateKbps: number;
  roiPolygon: RoiPoint[];
}

export interface StudentRecord {
  id: string;
  name: string;
  roomId: string;
  seat: string;
  seatIndex: number;
  status: 'present' | 'flagged' | 'absent';
}

export interface TeacherReport {
  id: string;
  cameraId: string;
  roomId: string;
  roomName: string;
  teacherName: string;
  warningLevel: 0 | 1 | 2 | 3;
  statusTitle: string;
  plainSummary: string;
  recommendation: string;
  note: string;
  isAuto: boolean;
  timestamp: string;
  snapshot: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'ok' | 'warn' | 'crit';
}
