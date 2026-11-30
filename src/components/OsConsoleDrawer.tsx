import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CONSOLE_COMMANDS } from '../utils/consoleLogic';

export interface ConsoleLine {
  id: string;
  text: string;
  tone: 'cmd' | 'ok' | 'warn' | 'err' | 'info';
}

interface OsConsoleDrawerProps {
  open: boolean;
  lines: ConsoleLine[];
  t: (key: string, params?: Record<string, string | number>) => string;
  onExecute: (cmd: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export const OsConsoleDrawer: React.FC<OsConsoleDrawerProps> = ({
  open,
  lines,
  t,
  onExecute,
  onClear,
  onClose,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [lines]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputVal.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev]);
    setHistoryIdx(-1);
    onExecute(trimmed);
    setInputVal('');
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(history.length - 1, historyIdx + 1);
      setHistoryIdx(nextIdx);
      setInputVal(history[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx > 0) {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInputVal(history[nextIdx]);
      } else {
        setHistoryIdx(-1);
        setInputVal('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const lower = inputVal.toLowerCase();
      const match = CONSOLE_COMMANDS.find((c) => c.startsWith(lower));
      if (match) setInputVal(match);
    }
  };

  const toneClass: Record<ConsoleLine['tone'], string> = {
    cmd: 'text-sky-300',
    ok: 'text-emerald-400',
    warn: 'text-amber-300',
    err: 'text-red-400',
    info: 'text-slate-300',
  };

  const quickChips = ['help', 'status', 'cam restart all', 'room reset all', 'cache clear'];

  return (
    <section
      aria-label="RoomSync OS Console"
      className="fixed left-3.5 md:left-[322px] right-3.5 bottom-3.5 h-[310px] z-50 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-sky-500/35 shadow-2xl flex flex-col overflow-hidden text-slate-200"
    >
      <div className="px-3.5 py-2.5 bg-slate-900/90 border-b border-slate-700/40 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-bold font-mono-tabular">
            RoomSync OS
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">{t('console.hint')}</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {quickChips.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => onExecute(cmd)}
              className="px-2 py-1 rounded-md border border-slate-700 bg-slate-800/80 hover:border-sky-400 text-slate-300 hover:text-white font-mono-tabular text-xs cursor-pointer"
            >
              {cmd}
            </button>
          ))}
          <button
            type="button"
            onClick={onClear}
            className="px-2 py-1 rounded-md border border-slate-700 bg-slate-800/80 hover:border-sky-400 text-slate-300 hover:text-white font-mono-tabular text-xs cursor-pointer"
          >
            {t('console.clear')}
          </button>
          <button
            type="button"
            aria-label="Close Console"
            onClick={onClose}
            className="p-1 rounded-md border border-slate-700 bg-slate-800/80 hover:border-sky-400 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={outputRef}
        role="log"
        aria-live="polite"
        className="flex-1 p-3.5 overflow-y-auto font-mono-tabular text-xs leading-relaxed space-y-1"
      >
        {lines.map((l) => (
          <div key={l.id} className={`whitespace-pre-wrap break-words ${toneClass[l.tone]}`}>
            {l.text}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="flex items-center gap-2 px-3.5 py-2.5 border-t border-slate-700/40 bg-slate-950"
      >
        <span className="font-mono-tabular text-xs font-bold text-emerald-400 shrink-0">
          roomsync@os:~$
        </span>
        <input
          ref={inputRef}
          type="text"
          spellCheck={false}
          autoComplete="off"
          aria-label="OS Console command input"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('console.placeholder')}
          className="flex-1 bg-transparent border-0 outline-0 text-slate-100 font-mono-tabular text-xs"
        />
      </form>
    </section>
  );
};
