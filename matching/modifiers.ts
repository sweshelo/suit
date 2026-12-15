import type {
  RuleModifierConfig,
  RuleModifierDefinition,
  RuleModifierParamValue,
} from '../types/matching';
import { isRecord } from './guards';

/**
 * 特殊ルールの一覧
 *
 * ここにあるのは定義（ID・表示名・パラメータ）だけで、処理は the-fool 側に実装する。
 * 新しい特殊ルールを追加するときは、ここに定義を足し、the-fool の
 * src/package/server/matching/rule-modifiers に同じ ID の実装を登録する。
 */
export const RULE_MODIFIER_DEFINITIONS: RuleModifierDefinition[] = [
  {
    id: 'extraDrawOnTurnStart',
    label: 'ターン開始時の追加ドロー',
    description:
      '条件に合うターンの開始時、通常のドローの後にターンプレイヤーが追加でカードを引く（手札上限を超える分は引かない）。ターン数はゲーム開始からの通算。',
    params: {
      count: { type: 'number', label: '追加で引く枚数', min: 1, max: 5, integer: true, default: 1 },
      turns: {
        type: 'select',
        label: '対象のターン',
        options: [
          { value: 'all', label: 'すべてのターン' },
          { value: 'even', label: '偶数ターン' },
          { value: 'odd', label: '奇数ターン' },
        ],
        default: 'even',
      },
    },
  },
];

export function getRuleModifierDefinition(id: string): RuleModifierDefinition | undefined {
  return RULE_MODIFIER_DEFINITIONS.find(def => def.id === id);
}

/**
 * 特殊ルールのパラメータを定義に合わせて検証・正規化する
 * 定義にないパラメータは捨て、欠けているパラメータは既定値で補う
 */
export function normalizeRuleModifierParams(
  definition: RuleModifierDefinition,
  input: unknown
): { ok: true; params: Record<string, RuleModifierParamValue> } | { ok: false; error: string } {
  const source = isRecord(input) ? input : {};
  const params: Record<string, RuleModifierParamValue> = {};

  for (const [key, schema] of Object.entries(definition.params)) {
    const raw = source[key];
    if (raw === undefined) {
      params[key] = schema.default;
      continue;
    }
    switch (schema.type) {
      case 'number': {
        if (typeof raw !== 'number' || !Number.isFinite(raw)) {
          return { ok: false, error: `「${schema.label}」は数値で指定してください` };
        }
        if (schema.integer && !Number.isInteger(raw)) {
          return { ok: false, error: `「${schema.label}」は整数で指定してください` };
        }
        if (raw < schema.min || raw > schema.max) {
          return {
            ok: false,
            error: `「${schema.label}」は${schema.min}〜${schema.max}の範囲で指定してください`,
          };
        }
        params[key] = raw;
        break;
      }
      case 'boolean': {
        if (typeof raw !== 'boolean') {
          return { ok: false, error: `「${schema.label}」は真偽値で指定してください` };
        }
        params[key] = raw;
        break;
      }
      case 'select': {
        if (typeof raw !== 'string' || !schema.options.some(opt => opt.value === raw)) {
          return { ok: false, error: `「${schema.label}」の値が選択肢にありません` };
        }
        params[key] = raw;
        break;
      }
    }
  }

  return { ok: true, params };
}

/** 特殊ルール設定の一覧を検証・正規化する */
export function parseRuleModifiers(
  input: unknown
): { ok: true; value: RuleModifierConfig[] } | { ok: false; error: string } {
  if (input === null || input === undefined) return { ok: true, value: [] };
  if (!Array.isArray(input)) return { ok: false, error: '特殊ルールは配列で指定してください' };

  const value: RuleModifierConfig[] = [];
  for (const item of input) {
    if (!isRecord(item) || typeof item.id !== 'string') {
      return { ok: false, error: '特殊ルールには id が必要です' };
    }
    const definition = getRuleModifierDefinition(item.id);
    if (!definition) return { ok: false, error: `未登録の特殊ルールです: ${item.id}` };
    const params = normalizeRuleModifierParams(definition, item.params);
    if (!params.ok) return { ok: false, error: `${definition.label}: ${params.error}` };
    value.push({ id: item.id, params: params.params });
  }
  return { ok: true, value };
}
