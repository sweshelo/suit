/**
 * DB の jsonb や管理画面の入力など、型の分からない値を安全に読むための小さなヘルパー
 */

export type UnknownRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** オブジェクトの子オブジェクトを取り出す（なければ空オブジェクト） */
export function child(value: unknown, key: string): UnknownRecord {
  if (!isRecord(value)) return {};
  const v = value[key];
  return isRecord(v) ? v : {};
}

export function readNumber(value: unknown, key: string, fallback: number): number {
  if (!isRecord(value)) return fallback;
  const v = value[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function readBoolean(value: unknown, key: string, fallback: boolean): boolean {
  if (!isRecord(value)) return fallback;
  const v = value[key];
  return typeof v === 'boolean' ? v : fallback;
}

export function readString(value: unknown, key: string, fallback: string): string {
  if (!isRecord(value)) return fallback;
  const v = value[key];
  return typeof v === 'string' ? v : fallback;
}
