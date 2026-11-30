import type {
  HardcodedUserRecord,
  PermissionKey,
  ProctorPassEntry,
  SessionUser,
  TeacherPermissions,
  UserRole,
} from '../types/roomsync';

// Pure-JS SHA-256 ensures zero-network verification in every browser & Node test runtime
export function sha256Pure(ascii: string): string {
  function rightRotate(value: number, amount: number): number {
    return (value >>> amount) | (value << (32 - amount));
  }
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  let padded = ascii + '\x80';
  while ((padded.length % 64) - 56) padded += '\x00';
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export async function hashSalted(salt: string, secret: string): Promise<string> {
  const payload = `${salt}:${secret}`;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const bytes = new TextEncoder().encode(payload);
      const buf = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback if SubtleCrypto is restricted
    }
  }
  const utf8 = unescape(encodeURIComponent(payload));
  return sha256Pure(utf8);
}

// Hardcoded Accounts (Zero network requests; salted SHA-256 hashes only)
// Passphrases:
//   devadmin     -> RoomSync#Dev2026
//   proctor.lead -> Proctor!2026
//   teacher.minh -> Teacher@2026
export const HARDCODED_USERS: HardcodedUserRecord[] = [
  {
    username: 'devadmin',
    displayName: 'Quản trị hệ thống gốc',
    role: 'dev_admin',
    roleLabel: 'Quản trị viên hệ thống',
    salt: 'rs-dev-91f',
    hash: 'c112bb51df9c4fec0cca8e474082a72af9b89ad804a77679e3447cd71d74948f',
    policy: 'Quyền gốc cố định',
  },
  {
    username: 'proctor.lead',
    displayName: 'Trần Đức Mạnh (Điều phối viên chính)',
    role: 'operator',
    roleLabel: 'Điều phối viên phòng thi',
    salt: 'rs-ops-44a',
    hash: '01c0569d590a9c74947bb4576699cf2d5623a5c044c0b069871a2dfdc3da5406',
    policy: 'Nhân sự tiêu chuẩn',
  },
  {
    username: 'teacher.minh',
    displayName: 'Cô Phan Chiến Thắng (Giáo viên Giải tích)',
    role: 'teacher',
    roleLabel: 'Giáo viên',
    salt: 'rs-tcÍh-72c',
    hash: '85dc0f29197f1961edf13ecb269823421622898324af9e1f5ac0bf4a16705446',
    policy: 'Nhân sự tiêu chuẩn',
  },
];

export const INITIAL_PROCTOR_PASSES: ProctorPassEntry[] = [
  {
    id: 'PASS-INIT-1',
    codeHint: 'EXAM-ROOM-A1',
    salt: 'rs-tmp-01',
    hash: 'f6b32e455260387577f704bbd1f9118f2456dbacb8d419481618a12a4fca12b4',
    scope: 'Phòng 101 – 102',
    ttlMinutes: 45,
    active: true,
  },
];

export const DEFAULT_TEACHER_PERMISSIONS: TeacherPermissions = {
  toggleAI: true,
  toggleROI: true,
  sendReports: true,
  manageStudents: false,
  manageCameras: false,
  manageAccounts: false,
  osConsole: false,
};

export async function verifyStandardCredentials(
  username: string,
  password: string,
  now = Date.now(),
): Promise<SessionUser | null> {
  const cleanUser = String(username || '').trim().toLowerCase();
  const record = HARDCODED_USERS.find((u) => u.username === cleanUser);
  if (!record) return null;

  const digest = await hashSalted(record.salt, String(password || ''));
  if (digest !== record.hash) return null;

  return {
    token: `RAM-${Math.random().toString(36).slice(2)}-${now}`,
    username: record.username,
    displayName: record.displayName,
    role: record.role,
    roleLabel: record.roleLabel,
    isTemporary: false,
    expiresAt: null,
    scope: 'Tất cả phòng thi',
    issuedAt: now,
  };
}

export async function verifyProctorCode(
  rawCode: string,
  passes: ProctorPassEntry[],
  now = Date.now(),
): Promise<SessionUser | null> {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;

  for (const p of passes) {
    if (!p.active) continue;
    const digest = await hashSalted(p.salt, code);
    if (digest === p.hash) {
      return {
        token: `TMP-${Math.random().toString(36).slice(2)}-${now}`,
        username: 'guest.proctor',
        displayName: `Giám thị khách (${p.scope})`,
        role: 'temp_proctor',
        roleLabel: 'Giám thị tạm thời',
        isTemporary: true,
        expiresAt: now + p.ttlMinutes * 60 * 1000,
        scope: p.scope,
        issuedAt: now,
      };
    }
  }
  return null;
}

export async function createProctorPass(
  scope: string,
  ttlMinutes: number,
  now = Date.now(),
): Promise<{ code: string; entry: ProctorPassEntry }> {
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  const code = `EXAM-${suffix}`;
  const salt = `rs-tmp-${Math.random().toString(36).slice(2, 7)}`;
  const hash = await hashSalted(salt, code);
  const entry: ProctorPassEntry = {
    id: `PASS-${now}`,
    codeHint: `${code.slice(0, 6)}•••`,
    salt,
    hash,
    scope: scope || 'Tất cả phòng thi',
    ttlMinutes: Number(ttlMinutes) || 45,
    active: true,
  };
  return { code, entry };
}

export function checkRolePermission(
  role: UserRole | null | undefined,
  permKey: PermissionKey,
  teacherPermissions: TeacherPermissions,
): boolean {
  if (!role) return false;
  if (role === 'dev_admin') return true;
  if (role === 'operator') return permKey !== 'manageAccounts';
  if (role === 'teacher') return Boolean(teacherPermissions[permKey]);
  if (role === 'temp_proctor') {
    return permKey === 'toggleAI' || permKey === 'toggleROI' || permKey === 'sendReports';
  }
  return false;
}

export function isSessionExpired(session: SessionUser | null, now = Date.now()): boolean {
  if (!session) return true;
  if (session.expiresAt !== null && now >= session.expiresAt) return true;
  return false;
}