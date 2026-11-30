import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TEACHER_PERMISSIONS,
  INITIAL_PROCTOR_PASSES,
  checkRolePermission,
  createProctorPass,
  isSessionExpired,
  sha256Pure,
  verifyProctorCode,
  verifyStandardCredentials,
} from './auth';
import {
  INITIAL_CAMERAS,
  buildTeacherSummaryText,
  clampRoiPolygon,
  clampWarningLevel,
  createCameraStream,
  filterStudentsList,
  findCameraByIdOrRoom,
  generateStudents,
} from './storeLogic';
import { parseConsoleCommand } from './consoleLogic';

test('pure SHA-256 produces expected standard digest', () => {
  assert.equal(
    sha256Pure('rs-dev-91f:RoomSync#Dev2026'),
    'c112bb51df9c4fec0cca8e474082a72af9b89ad804a77679e3447cd71d74948f',
  );
});

test('standard login verifies hardcoded credentials and rejects bad passwords', async () => {
  const dev = await verifyStandardCredentials('devadmin', 'RoomSync#Dev2026', 1000);
  assert.ok(dev);
  assert.equal(dev.role, 'dev_admin');
  assert.equal(dev.isTemporary, false);

  const op = await verifyStandardCredentials('proctor.lead', 'Proctor!2026', 1000);
  assert.ok(op);
  assert.equal(op.role, 'operator');

  const teacher = await verifyStandardCredentials('teacher.minh', 'Teacher@2026', 1000);
  assert.ok(teacher);
  assert.equal(teacher.role, 'teacher');

  const invalid = await verifyStandardCredentials('devadmin', 'wrong-pass', 1000);
  assert.equal(invalid, null);
});

test('temporary proctor pass login, creation, revocation, and expiration', async () => {
  const passes = INITIAL_PROCTOR_PASSES.map((p) => ({ ...p }));
  const guest = await verifyProctorCode('EXAM-ROOM-A1', passes, 1000);
  assert.ok(guest);
  assert.equal(guest.role, 'temp_proctor');
  assert.equal(guest.isTemporary, true);
  assert.equal(isSessionExpired(guest, 1000 + 44 * 60 * 1000), false);
  assert.equal(isSessionExpired(guest, 1000 + 45 * 60 * 1000), true);

  const created = await createProctorPass('Room 103-104', 1, 2000);
  const nextPasses = [created.entry, ...passes];
  const loggedIn = await verifyProctorCode(created.code, nextPasses, 2000);
  assert.ok(loggedIn);
  assert.equal(loggedIn.scope, 'Room 103-104');

  created.entry.active = false;
  const revokedAttempt = await verifyProctorCode(created.code, nextPasses, 2000);
  assert.equal(revokedAttempt, null);
});

test('role permission matrix enforces access boundaries', () => {
  assert.equal(checkRolePermission('dev_admin', 'manageAccounts', DEFAULT_TEACHER_PERMISSIONS), true);
  assert.equal(checkRolePermission('operator', 'manageAccounts', DEFAULT_TEACHER_PERMISSIONS), false);
  assert.equal(checkRolePermission('operator', 'manageCameras', DEFAULT_TEACHER_PERMISSIONS), true);
  assert.equal(checkRolePermission('teacher', 'toggleAI', DEFAULT_TEACHER_PERMISSIONS), true);
  assert.equal(checkRolePermission('teacher', 'manageStudents', DEFAULT_TEACHER_PERMISSIONS), false);
  assert.equal(checkRolePermission('temp_proctor', 'osConsole', DEFAULT_TEACHER_PERMISSIONS), false);
});

test('student generator, filtering, camera lookup, ROI clamping, and warning clamping', () => {
  const students = generateStudents(560);
  assert.equal(students.length, 560);
  assert.equal(students[0].id, 'STU-2026001');

  const r101 = filterStudentsList(students, '', 'R101', 'all');
  assert.equal(r101.length, 40);

  const cam = findCameraByIdOrRoom(INITIAL_CAMERAS, 'r102');
  assert.equal(cam?.id, 'CAM-102');

  const clamped = clampRoiPolygon([
    { x: -0.5, y: 1.5 },
    { x: 0.5, y: 0.5 },
  ]);
  assert.deepEqual(clamped, [
    { x: 0.02, y: 0.98 },
    { x: 0.5, y: 0.5 },
  ]);

  assert.equal(clampWarningLevel(9), 3);
  assert.equal(clampWarningLevel(-2), 0);

  const newCam = createCameraStream(4, 'R105', 'Room 105 — Physics Lab', 'rtsp://10.24.105.14:554/main');
  assert.equal(newCam.id, 'CAM-105');

  const summary = buildTeacherSummaryText({ ...INITIAL_CAMERAS[0], warningLevel: 3 });
  assert.match(summary.statusTitle, /Urgent Proctor Review/);
});

test('OS console command parser parses core commands and reports invalid usage', () => {
  assert.deepEqual(parseConsoleCommand('cam restart CAM-101'), {
    type: 'cam_restart',
    target: 'CAM-101',
  });
  assert.deepEqual(parseConsoleCommand('room warn R101 3'), {
    type: 'room_warn',
    target: 'R101',
    level: 3,
  });
  assert.deepEqual(parseConsoleCommand('ai off all'), {
    type: 'toggle_feature',
    feature: 'ai',
    enabled: false,
    target: 'all',
  });
  assert.equal(parseConsoleCommand('unknowncmd').type, 'error');
});
