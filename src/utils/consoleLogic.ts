export const CONSOLE_COMMANDS = [
  'help',
  'status',
  'cam list',
  'cam restart ',
  'room reset ',
  'room warn ',
  'ai ',
  'roi ',
  'cache clear',
  'lang ',
  'theme ',
  'sys reboot',
];

export type ConsoleCommandAction =
  | { type: 'help' }
  | { type: 'clear' }
  | { type: 'status' }
  | { type: 'cam_list' }
  | { type: 'cam_restart'; target: string }
  | { type: 'room_reset'; target: string }
  | { type: 'room_warn'; target: string; level: number }
  | { type: 'toggle_feature'; feature: 'ai' | 'roi'; enabled: boolean; target: string }
  | { type: 'cache_clear' }
  | { type: 'lang'; lang: 'en' | 'vi' }
  | { type: 'theme'; theme: 'light' | 'dark' }
  | { type: 'sys_reboot' }
  | { type: 'error'; message: string };

export function parseConsoleCommand(raw: string): ConsoleCommandAction {
  const cmdLine = String(raw || '').trim();
  const parts = cmdLine.split(/\s+/);
  const root = (parts[0] || '').toLowerCase();
  const arg1 = (parts[1] || '').toLowerCase();
  const arg2 = parts[2] || '';
  const arg3 = parts[3] || '';

  if (root === 'help') return { type: 'help' };
  if (root === 'clear') return { type: 'clear' };
  if (root === 'status') return { type: 'status' };
  if (root === 'cam' && arg1 === 'list') return { type: 'cam_list' };
  if (root === 'cam' && arg1 === 'restart') return { type: 'cam_restart', target: arg2 || 'all' };
  if (root === 'room' && arg1 === 'reset') return { type: 'room_reset', target: arg2 || 'all' };
  if (root === 'room' && arg1 === 'warn') {
    if (!arg2 || arg3 === '' || Number.isNaN(Number(arg3))) {
      return { type: 'error', message: '[ERR] Usage: room warn <R101|CAM-101> <0..3>' };
    }
    return { type: 'room_warn', target: arg2, level: Number(arg3) };
  }
  if (root === 'ai' || root === 'roi') {
    if (arg1 !== 'on' && arg1 !== 'off') {
      return { type: 'error', message: `[ERR] Usage: ${root} <on|off> <CAM-101|all>` };
    }
    return {
      type: 'toggle_feature',
      feature: root,
      enabled: arg1 === 'on',
      target: arg2 || 'all',
    };
  }
  if (root === 'cache' && arg1 === 'clear') return { type: 'cache_clear' };
  if (root === 'lang' && (arg1 === 'en' || arg1 === 'vi')) return { type: 'lang', lang: arg1 };
  if (root === 'theme' && (arg1 === 'light' || arg1 === 'dark')) return { type: 'theme', theme: arg1 };
  if (root === 'sys' && arg1 === 'reboot') return { type: 'sys_reboot' };

  return {
    type: 'error',
    message: `[ERR] Unknown command "${cmdLine}". Type "help" for available commands.`,
  };
}
