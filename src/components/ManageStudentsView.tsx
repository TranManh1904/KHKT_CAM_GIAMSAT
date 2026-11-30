import React, { useMemo, useRef, useState } from 'react';
import type { StudentRecord } from '../types/roomsync';
import { filterStudentsList } from '../utils/storeLogic';

interface ManageStudentsViewProps {
  students: StudentRecord[];
  t: (key: string, params?: Record<string, string | number>) => string;
}

const ROW_HEIGHT = 46;
const VIEWPORT_HEIGHT = 460;
const BUFFER = 5;

export const ManageStudentsView: React.FC<ManageStudentsViewProps> = ({ students, t }) => {
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scrollTop, setScrollTop] = useState(0);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    students[0]?.id ?? null,
  );
  const [seatMapRoom, setSeatMapRoom] = useState('R101');
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const rooms = useMemo(
    () => Array.from(new Set(students.map((s) => s.roomId))),
    [students],
  );

  const filtered = useMemo(
    () => filterStudentsList(students, search, roomFilter, statusFilter),
    [students, search, roomFilter, statusFilter],
  );

  const totalHeight = filtered.length * ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER);
  const visibleCount = Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + BUFFER * 2;
  const endIdx = Math.min(filtered.length, startIdx + visibleCount);
  const visibleSlice = filtered.slice(startIdx, endIdx);

  const roomStudents = useMemo(
    () => students.filter((s) => s.roomId === seatMapRoom),
    [students, seatMapRoom],
  );

  const inspectedStudent = useMemo(
    () =>
      roomStudents.find((s) => s.id === selectedStudentId) ?? roomStudents[0] ?? null,
    [roomStudents, selectedStudentId],
  );

  const handleSelectStudent = (stu: StudentRecord) => {
    setSelectedStudentId(stu.id);
    setSeatMapRoom(stu.roomId);
  };

  const resetScroll = () => {
    setScrollTop(0);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-4">
      {/* Left: 60fps Virtualized 560+ Student Table */}
      <section className="glass-surface rounded-2xl p-5 flex flex-col">
        <header className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">{t('stu.title')}</h3>
            <p
              data-testid="student-count-label"
              className="text-xs text-[var(--text-secondary)] mt-0.5 font-mono-tabular"
            >
              {filtered.length} / {students.length} students
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
            DOM Virtualized
          </span>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-[1.6fr_1fr_1fr] gap-2.5 mb-3.5">
          <input
            type="search"
            aria-label={t('stu.searchPlaceholder')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetScroll();
            }}
            placeholder={t('stu.searchPlaceholder')}
            className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
          />
          <select
            aria-label="Filter students by room"
            value={roomFilter}
            onChange={(e) => {
              setRoomFilter(e.target.value);
              resetScroll();
            }}
            className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
          >
            <option value="all">{t('stu.allRooms')}</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter students by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetScroll();
            }}
            className="w-full px-3 py-2 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
          >
            <option value="all">{t('stu.allStatuses')}</option>
            <option value="present">{t('stu.statusPresent')}</option>
            <option value="flagged">{t('stu.statusFlagged')}</option>
            <option value="absent">{t('stu.statusAbsent')}</option>
          </select>
        </div>

        <div className="grid grid-cols-[120px_1.4fr_72px_68px_90px] gap-2 px-3 py-2.5 text-xs font-semibold text-[var(--text-secondary)] border-b border-[var(--border-glass)]">
          <span>ID</span>
          <span>{t('stu.colName')}</span>
          <span>{t('stu.colRoom')}</span>
          <span>{t('stu.colSeat')}</span>
          <span>{t('stu.colStatus')}</span>
        </div>

        {filtered.length === 0 ? (
          <div className="h-[460px] grid place-items-center text-center p-6">
            <div>
              <p className="text-sm text-[var(--text-secondary)] mb-3">{t('stu.emptyRoster')}</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setRoomFilter('all');
                  setStatusFilter('all');
                  resetScroll();
                }}
                className="px-3.5 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t('stu.allStatuses')}
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={viewportRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            role="region"
            aria-label="Virtualized Student List"
            style={{ height: `${VIEWPORT_HEIGHT}px` }}
            className="overflow-y-auto relative"
          >
            <div style={{ height: `${totalHeight}px`, position: 'relative' }}>
              <div
                style={{
                  transform: `translateY(${startIdx * ROW_HEIGHT}px)`,
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                }}
              >
                {visibleSlice.map((s) => {
                  const statusClass =
                    s.status === 'flagged'
                      ? 'text-red-600 dark:text-red-400 bg-red-500/12'
                      : s.status === 'absent'
                      ? 'text-amber-600 dark:text-amber-400 bg-amber-500/12'
                      : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12';

                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectStudent(s)}
                      style={{ height: `${ROW_HEIGHT}px` }}
                      className={`w-full text-left grid grid-cols-[120px_1.4fr_72px_68px_90px] gap-2 items-center px-3 text-xs sm:text-sm border-b border-[var(--border-glass)] transition-colors cursor-pointer ${
                        s.id === selectedStudentId
                          ? 'bg-[var(--accent-soft)]'
                          : 'hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {s.id}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] truncate">
                        {s.name}
                      </span>
                      <span className="text-[var(--text-secondary)]">{s.roomId}</span>
                      <span className="font-mono-tabular text-[var(--text-primary)]">{s.seat}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold text-center whitespace-nowrap ${statusClass}`}
                      >
                        {s.status.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Right: Classroom Seat Mapping */}
      <section className="glass-surface rounded-2xl p-5 flex flex-col">
        <header className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('stu.seatMapTitle')}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('stu.seatMapSub')}</p>
          </div>
          <select
            aria-label="Select room for seat map"
            value={seatMapRoom}
            onChange={(e) => setSeatMapRoom(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-glass)] bg-[var(--input-bg)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-sky-500"
          >
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </header>

        <div className="text-center py-2 px-3 rounded-xl text-xs font-semibold tracking-wide bg-[var(--surface-subtle)] border border-dashed border-[var(--border-strong)] text-[var(--text-secondary)] mb-3">
          {t('stu.lectern')}
        </div>

        <div className="grid grid-cols-8 gap-1.5">
          {roomStudents.map((s) => {
            const isSelected = s.id === selectedStudentId;
            const seatTone =
              s.status === 'flagged'
                ? 'bg-red-500/18 border-red-500 text-red-600 dark:text-red-300'
                : s.status === 'absent'
                ? 'bg-[var(--surface-subtle)] border-[var(--border-glass)] opacity-45 text-[var(--text-muted)]'
                : 'bg-[var(--surface-subtle)] border-emerald-500/35 text-[var(--text-primary)]';

            return (
              <button
                key={s.id}
                type="button"
                title={`${s.name} (${s.id})`}
                aria-label={`Seat ${s.seat} ${s.name}`}
                onClick={() => handleSelectStudent(s)}
                className={`aspect-square rounded-lg border font-mono-tabular text-xs font-bold grid place-items-center transition-transform cursor-pointer ${seatTone} ${
                  isSelected ? 'ring-2 ring-sky-500 bg-[var(--accent-soft)] scale-105' : ''
                }`}
              >
                {s.seat}
              </button>
            );
          })}
        </div>

        <div
          data-testid="seat-map-detail"
          className="mt-4 px-3.5 py-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-xs sm:text-sm"
        >
          {inspectedStudent ? (
            <>
              <div className="font-semibold text-[var(--text-primary)]">
                {inspectedStudent.name}{' '}
                <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                  ({inspectedStudent.id})
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)] flex-wrap">
                <span>
                  Room: <strong className="text-[var(--text-primary)]">{inspectedStudent.roomId}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Seat:{' '}
                  <strong className="font-mono-tabular text-[var(--text-primary)]">
                    {inspectedStudent.seat}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Status:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {inspectedStudent.status.toUpperCase()}
                  </strong>
                </span>
              </div>
            </>
          ) : (
            <span className="text-[var(--text-secondary)]">No students assigned to this room.</span>
          )}
        </div>
      </section>
    </div>
  );
};
