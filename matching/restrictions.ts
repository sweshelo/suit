import type { Catalog } from '../types/game/card';
import type { PlayerDeck } from '../types/game/deck';
import type {
  CardRestriction,
  DeckRestriction,
  DeckValidationError,
  DeckValidationResult,
  MatchingModeDefinition,
} from '../types/matching';

/** マッチング対戦のデッキ枚数 */
export const MATCHING_DECK_SIZE = 40;

/** カード ID からカタログ情報を引く関数 */
export type CatalogLookup = (cardId: string) => Catalog | undefined;

/**
 * カード単体の制限条件を評価する
 */
export function evaluateCardRestriction(card: Catalog, restriction: CardRestriction): boolean {
  switch (restriction.type) {
    case 'version': {
      const version = card.info.version;
      switch (restriction.operator) {
        case '<=':
          return version <= restriction.value;
        case '>=':
          return version >= restriction.value;
        case '==':
          return version === restriction.value;
        case '<':
          return version < restriction.value;
        case '>':
          return version > restriction.value;
      }
      return false;
    }
    case 'and':
      return restriction.conditions.every(cond => evaluateCardRestriction(card, cond));
    case 'or':
      return restriction.conditions.some(cond => evaluateCardRestriction(card, cond));
    case 'not':
      return !evaluateCardRestriction(card, restriction.condition);
  }
}

/**
 * デッキ全体の制限条件を評価する
 */
export function evaluateDeckRestriction(
  deck: Catalog[],
  restriction: DeckRestriction
): { valid: true } | { valid: false; message: string } {
  switch (restriction.type) {
    case 'sameNameLimit': {
      const nameCounts = new Map<string, number>();
      for (const card of deck) {
        nameCounts.set(card.name, (nameCounts.get(card.name) ?? 0) + 1);
      }
      for (const [name, count] of nameCounts) {
        if (count > restriction.max) {
          return {
            valid: false,
            message: `カード「${name}」が${restriction.max}枚を超えています（${count}枚）`,
          };
        }
      }
      return { valid: true };
    }
  }
}

/**
 * デッキがモードの条件を満たすか検証する
 * サーバ（the-fool）とクライアント（the-magician）で同じ判定を使う
 */
export function validateDeckForMode(
  mode: Pick<MatchingModeDefinition, 'displayName' | 'cardRestriction' | 'deckRestrictions'>,
  playerDeck: Pick<PlayerDeck, 'cards'>,
  lookup: CatalogLookup
): DeckValidationResult {
  const deckIds = playerDeck.cards;
  const errors: DeckValidationError[] = [];

  // 1. デッキ枚数
  if (deckIds.length !== MATCHING_DECK_SIZE) {
    errors.push({
      type: 'deck_size',
      message: `デッキは${MATCHING_DECK_SIZE}枚である必要があります（現在${deckIds.length}枚）`,
    });
  }

  // 2. カードの存在
  const deck: Catalog[] = [];
  const notFoundCards: string[] = [];
  for (const cardId of deckIds) {
    const card = lookup(cardId);
    if (card) deck.push(card);
    else notFoundCards.push(cardId);
  }
  if (notFoundCards.length > 0) {
    errors.push({
      type: 'card_not_found',
      message: '存在しないカードが含まれています',
      cardIds: notFoundCards,
    });
    return { valid: false, errors };
  }

  // 3. カード単体の制限
  const cardRestriction = mode.cardRestriction;
  if (cardRestriction) {
    const violatingCards = deck
      .filter(card => !evaluateCardRestriction(card, cardRestriction))
      .map(card => card.id);
    if (violatingCards.length > 0) {
      errors.push({
        type: 'card_restriction',
        message: `モード「${mode.displayName}」で使用できないカードが含まれています`,
        cardIds: violatingCards,
      });
    }
  }

  // 4. デッキ全体の制限
  for (const restriction of mode.deckRestrictions) {
    const result = evaluateDeckRestriction(deck, restriction);
    if (!result.valid) {
      errors.push({ type: 'deck_restriction', message: result.message });
    }
  }

  return { valid: errors.length === 0, errors };
}
