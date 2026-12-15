import type { Rule } from '../rule';

/**
 * マッチングモードの ID
 * モードは DB（matching_modes テーブル）で管理され、管理画面から追加・削除できる。
 * ID は作成時に決めて以後変更しない（キュー・対戦ログ・統計で参照される）。
 */
export type MatchingMode = string;

/** バージョン比較演算子 */
export type VersionOperator = '<=' | '>=' | '==' | '<' | '>';

/**
 * カード単体の制限条件
 * デッキ内のすべてのカードがこの条件を満たす必要がある
 */
export type CardRestriction =
  | { type: 'version'; operator: VersionOperator; value: number }
  | { type: 'and'; conditions: CardRestriction[] }
  | { type: 'or'; conditions: CardRestriction[] }
  | { type: 'not'; condition: CardRestriction };

/**
 * デッキ全体の制限条件
 */
export type DeckRestriction = { type: 'sameNameLimit'; max: number };

/** モード選択画面に表示するバッジの色 */
export type MatchingModeTagColor = 'blue' | 'green' | 'red' | 'yellow' | 'purple' | 'gray';

/** モード選択画面に表示するバッジ */
export interface MatchingModeTag {
  text: string;
  color: MatchingModeTagColor;
}

/** 特殊ルールのパラメータ値 */
export type RuleModifierParamValue = number | boolean | string;

/**
 * モードで有効にする特殊ルール
 * id は the-fool に実装・登録された特殊ルールの ID
 */
export interface RuleModifierConfig {
  id: string;
  params: Record<string, RuleModifierParamValue>;
}

/** 特殊ルールのパラメータ定義（管理画面のフォーム生成と入力チェックに使う） */
export type RuleModifierParamSchema =
  | {
      type: 'number';
      label: string;
      min: number;
      max: number;
      integer: boolean;
      default: number;
    }
  | { type: 'boolean'; label: string; default: boolean }
  | {
      type: 'select';
      label: string;
      options: { value: string; label: string }[];
      default: string;
    };

/** 特殊ルールの定義（メタデータ） */
export interface RuleModifierDefinition {
  id: string;
  label: string;
  description: string;
  params: Record<string, RuleModifierParamSchema>;
}

/**
 * マッチングモードの定義
 */
export interface MatchingModeDefinition {
  id: MatchingMode;
  /** 画面に表示する名前 */
  displayName: string;
  description: string;
  tags: MatchingModeTag[];
  sortOrder: number;
  /** false のときマッチングを受け付けない */
  enabled: boolean;
  /** 対戦時にプレイ回数（無料枠・クレジット）を消費するか */
  consumesCredit: boolean;
  /** 対戦に適用するルール（全項目） */
  rule: Rule;
  cardRestriction: CardRestriction | null;
  deckRestrictions: DeckRestriction[];
  ruleModifiers: RuleModifierConfig[];
}

/** デッキ検証エラー */
export interface DeckValidationError {
  type: 'deck_size' | 'card_not_found' | 'card_restriction' | 'deck_restriction';
  message: string;
  cardIds?: string[];
}

/** デッキ検証結果 */
export interface DeckValidationResult {
  valid: boolean;
  errors: DeckValidationError[];
}
