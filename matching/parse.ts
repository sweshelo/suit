import type { Rule } from '../types/rule';
import type {
  CardRestriction,
  DeckRestriction,
  MatchingModeDefinition,
  MatchingModeTag,
  MatchingModeTagColor,
  VersionOperator,
} from '../types/matching';
import { isRecord, readBoolean, readNumber, readString } from './guards';
import { parseRuleModifiers } from './modifiers';
import { looksLikeRule, normalizeRule } from './rule';

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** モード ID の形式（英小文字で始まる英小文字・数字・ハイフン・アンダースコア、32文字以内） */
export const MATCHING_MODE_ID_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;

export function isValidMatchingModeId(id: string): boolean {
  return MATCHING_MODE_ID_PATTERN.test(id);
}

const VERSION_OPERATORS: VersionOperator[] = ['<=', '>=', '==', '<', '>'];
export const MATCHING_MODE_TAG_COLORS: MatchingModeTagColor[] = [
  'blue',
  'green',
  'red',
  'yellow',
  'purple',
  'gray',
];

function isVersionOperator(value: unknown): value is VersionOperator {
  return VERSION_OPERATORS.some(op => op === value);
}

function isTagColor(value: unknown): value is MatchingModeTagColor {
  return MATCHING_MODE_TAG_COLORS.some(color => color === value);
}

/** カード制限を検証する（null はカード制限なし） */
export function parseCardRestriction(input: unknown, depth = 0): ParseResult<CardRestriction | null> {
  if (input === null || input === undefined) return { ok: true, value: null };
  if (depth > 16) return { ok: false, error: 'カード制限の入れ子が深すぎます' };
  if (!isRecord(input)) return { ok: false, error: 'カード制限はオブジェクトで指定してください' };

  switch (input.type) {
    case 'version': {
      if (!isVersionOperator(input.operator)) {
        return { ok: false, error: `version の operator は ${VERSION_OPERATORS.join(' ')} のいずれかです` };
      }
      if (typeof input.value !== 'number' || !Number.isFinite(input.value)) {
        return { ok: false, error: 'version の value は数値で指定してください' };
      }
      return { ok: true, value: { type: 'version', operator: input.operator, value: input.value } };
    }
    case 'and':
    case 'or': {
      if (!Array.isArray(input.conditions) || input.conditions.length === 0) {
        return { ok: false, error: `${input.type} の conditions は1つ以上の配列で指定してください` };
      }
      const conditions: CardRestriction[] = [];
      for (const cond of input.conditions) {
        const parsed = parseCardRestriction(cond, depth + 1);
        if (!parsed.ok) return parsed;
        if (parsed.value === null) return { ok: false, error: `${input.type} の条件に null は使えません` };
        conditions.push(parsed.value);
      }
      return { ok: true, value: { type: input.type, conditions } };
    }
    case 'not': {
      const parsed = parseCardRestriction(input.condition, depth + 1);
      if (!parsed.ok) return parsed;
      if (parsed.value === null) return { ok: false, error: 'not の condition が必要です' };
      return { ok: true, value: { type: 'not', condition: parsed.value } };
    }
    default:
      return { ok: false, error: `未対応のカード制限です: ${String(input.type)}` };
  }
}

/** デッキ制限の一覧を検証する */
export function parseDeckRestrictions(input: unknown): ParseResult<DeckRestriction[]> {
  if (input === null || input === undefined) return { ok: true, value: [] };
  if (!Array.isArray(input)) return { ok: false, error: 'デッキ制限は配列で指定してください' };

  const value: DeckRestriction[] = [];
  for (const item of input) {
    if (!isRecord(item)) return { ok: false, error: 'デッキ制限はオブジェクトで指定してください' };
    switch (item.type) {
      case 'sameNameLimit': {
        if (typeof item.max !== 'number' || !Number.isInteger(item.max) || item.max < 1) {
          return { ok: false, error: 'sameNameLimit の max は1以上の整数で指定してください' };
        }
        value.push({ type: 'sameNameLimit', max: item.max });
        break;
      }
      default:
        return { ok: false, error: `未対応のデッキ制限です: ${String(item.type)}` };
    }
  }
  return { ok: true, value };
}

/** バッジの一覧を検証する */
export function parseTags(input: unknown): ParseResult<MatchingModeTag[]> {
  if (input === null || input === undefined) return { ok: true, value: [] };
  if (!Array.isArray(input)) return { ok: false, error: 'バッジは配列で指定してください' };

  const value: MatchingModeTag[] = [];
  for (const item of input) {
    if (!isRecord(item) || typeof item.text !== 'string' || item.text.trim() === '') {
      return { ok: false, error: 'バッジには文字列の text が必要です' };
    }
    if (!isTagColor(item.color)) {
      return { ok: false, error: `バッジの色は ${MATCHING_MODE_TAG_COLORS.join(' ')} のいずれかです` };
    }
    value.push({ text: item.text.trim(), color: item.color });
  }
  return { ok: true, value };
}

/**
 * matching_modes テーブルの行（snake_case）
 */
export interface MatchingModeRow {
  id: string;
  display_name: string;
  description: string;
  tags: unknown;
  sort_order: number;
  enabled: boolean;
  consumes_credit: boolean;
  rule: unknown;
  card_restriction: unknown;
  deck_restrictions: unknown;
  rule_modifiers: unknown;
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

/**
 * matching_modes テーブルの行を MatchingModeDefinition に変換する
 * rule の欠けた項目は defaultRule で補う。
 * 制限や特殊ルールが壊れている場合はエラーを返す（そのモードは使わない）。
 */
export function parseMatchingModeRow(
  row: unknown,
  defaultRule: Rule
): ParseResult<MatchingModeDefinition> {
  if (!isRecord(row)) return { ok: false, error: '行がオブジェクトではありません' };

  const id = readString(row, 'id', '');
  if (!isValidMatchingModeId(id)) return { ok: false, error: `不正なモード ID です: ${id}` };

  if (!looksLikeRule(row.rule)) return { ok: false, error: `${id}: rule が不正です` };

  const tags = parseTags(row.tags);
  if (!tags.ok) return { ok: false, error: `${id}: ${tags.error}` };
  const cardRestriction = parseCardRestriction(row.card_restriction);
  if (!cardRestriction.ok) return { ok: false, error: `${id}: ${cardRestriction.error}` };
  const deckRestrictions = parseDeckRestrictions(row.deck_restrictions);
  if (!deckRestrictions.ok) return { ok: false, error: `${id}: ${deckRestrictions.error}` };
  const ruleModifiers = parseRuleModifiers(row.rule_modifiers);
  if (!ruleModifiers.ok) return { ok: false, error: `${id}: ${ruleModifiers.error}` };

  return {
    ok: true,
    value: {
      id,
      displayName: readString(row, 'display_name', id),
      description: readString(row, 'description', ''),
      tags: tags.value,
      sortOrder: readNumber(row, 'sort_order', 0),
      enabled: readBoolean(row, 'enabled', true),
      consumesCredit: readBoolean(row, 'consumes_credit', true),
      rule: normalizeRule(row.rule, defaultRule),
      cardRestriction: cardRestriction.value,
      deckRestrictions: deckRestrictions.value,
      ruleModifiers: ruleModifiers.value,
    },
  };
}
