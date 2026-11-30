const STORAGE_KEY = 'roomsync_telegram_config_v1';

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  enabled: boolean;
}

export interface TelegramAlertInput {
  roomName: string;
  levelLabel: string;
  message: string;
  sourceAction?: string;
}

export interface TelegramResult {
  ok: boolean;
  error?: string;
}

const DEFAULT_CONFIG: TelegramConfig = {
  botToken: '9216845965:AAEyzB3N2-uwHAIu8UXkzG0DBnEgxcxJoSc',
  chatId: '8946037997',
  enabled: true,
};

export function loadTelegramConfig(): TelegramConfig {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<TelegramConfig>;
    return {
      botToken: typeof parsed.botToken === 'string' ? parsed.botToken : '',
      chatId: typeof parsed.chatId === 'string' ? parsed.chatId : '',
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveTelegramConfig(config: TelegramConfig): void {
  try {
    globalThis.localStorage?.setItem(
      STORAGE_KEY,
      JSON.stringify({
        botToken: config.botToken.trim(),
        chatId: config.chatId.trim(),
        enabled: Boolean(config.enabled),
      }),
    );
  } catch {
    // Bỏ qua nếu môi trường chặn localStorage
  }
}

export function isTelegramConfigured(config: TelegramConfig): boolean {
  return Boolean(config.botToken.trim() && config.chatId.trim());
}

async function postMessage(
  config: TelegramConfig,
  text: string,
): Promise<TelegramResult> {
  const token = config.botToken.trim();
  const chatId = config.chatId.trim();

  if (!token || !chatId) {
    return { ok: false, error: 'Chưa nhập Bot Token hoặc Chat ID' };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.description || `Lỗi HTTP ${res.status}`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không kết nối được tới Telegram',
    };
  }
}

export async function sendTelegramAlert(
  input: TelegramAlertInput,
  overrideConfig?: TelegramConfig,
): Promise<TelegramResult> {
  const config = overrideConfig ?? loadTelegramConfig();
  if (!config.enabled) {
    return { ok: false, error: 'Gửi Telegram đang tắt' };
  }

  const timeStr = new Date().toLocaleTimeString('vi-VN');
  const text = [
    '🚨 CẢNH BÁO ROOMSYNC',
    `• Thời gian: ${timeStr}`,
    `• Phòng: ${input.roomName}`,
    `• Mức độ: ${input.levelLabel}`,
    input.sourceAction ? `• Nguồn: ${input.sourceAction}` : '',
    `• Nội dung: ${input.message}`,
  ]
    .filter(Boolean)
    .join('\n');

  return postMessage(config, text);
}

export async function sendTelegramSummary(
  roomName: string,
  summaryText: string,
  overrideConfig?: TelegramConfig,
): Promise<TelegramResult> {
  const config = overrideConfig ?? loadTelegramConfig();
  if (!config.enabled) {
    return { ok: false, error: 'Gửi Telegram đang tắt' };
  }

  const timeStr = new Date().toLocaleTimeString('vi-VN');
  const text = [
    '📋 BÁO CÁO TÓM TẮT ROOMSYNC',
    `• Thời gian: ${timeStr}`,
    `• Phòng: ${roomName}`,
    `• Chi tiết: ${summaryText}`,
  ].join('\n');

  return postMessage(config, text);
}