import type { Rule } from '../types/rule';
import { child, isRecord, readBoolean, readNumber } from './guards';

type DebugRule = NonNullable<Rule['debug']>;

/** デバッグ設定の既定値（すべて無効） */
export const DEFAULT_DEBUG_RULE: DebugRule = {
  enable: false,
  actions: true,
  reveal: {
    opponent: { deck: false, hand: false, trigger: false, trash: false },
    self: { deck: false },
  },
};

/**
 * 型の分からない値（DB の jsonb など）を Rule に正規化する。
 * 欠けている項目や型の合わない項目は defaults の値で補う。
 * Rule に項目が増えても、保存済みのデータはそのまま読める。
 */
export function normalizeRule(input: unknown, defaults: Rule): Rule {
  const system = child(input, 'system');
  const draw = child(system, 'draw');
  const handicap = child(system, 'handicap');
  const cp = child(system, 'cp');
  const playerMax = child(child(input, 'player'), 'max');
  const misc = child(input, 'misc');
  const joker = child(input, 'joker');

  const d = defaults;
  const debugDefaults = d.debug ?? DEFAULT_DEBUG_RULE;
  const debugInput = child(input, 'debug');
  const revealOpponent = child(child(debugInput, 'reveal'), 'opponent');
  const revealSelf = child(child(debugInput, 'reveal'), 'self');

  return {
    system: {
      round: readNumber(system, 'round', d.system.round),
      turnTime: readNumber(system, 'turnTime', d.system.turnTime),
      draw: {
        top: readNumber(draw, 'top', d.system.draw.top),
        override: readNumber(draw, 'override', d.system.draw.override),
        mulligan: readNumber(draw, 'mulligan', d.system.draw.mulligan),
      },
      handicap: {
        draw: readBoolean(handicap, 'draw', d.system.handicap.draw),
        cp: readBoolean(handicap, 'cp', d.system.handicap.cp),
        attack: readBoolean(handicap, 'attack', d.system.handicap.attack),
      },
      cp: {
        init: readNumber(cp, 'init', d.system.cp.init),
        increase: readNumber(cp, 'increase', d.system.cp.increase),
        max: readNumber(cp, 'max', d.system.cp.max),
        ceil: readNumber(cp, 'ceil', d.system.cp.ceil),
        carryover: readBoolean(cp, 'carryover', d.system.cp.carryover),
      },
    },
    player: {
      max: {
        life: readNumber(playerMax, 'life', d.player.max.life),
        hand: readNumber(playerMax, 'hand', d.player.max.hand),
        trigger: readNumber(playerMax, 'trigger', d.player.max.trigger),
        field: readNumber(playerMax, 'field', d.player.max.field),
      },
    },
    misc: {
      strictOverride: readBoolean(misc, 'strictOverride', d.misc.strictOverride),
      autoEndOnTimeout: readBoolean(misc, 'autoEndOnTimeout', d.misc.autoEndOnTimeout),
      damageAsCost: readBoolean(misc, 'damageAsCost', d.misc.damageAsCost),
    },
    joker: {
      suicide: readBoolean(joker, 'suicide', d.joker.suicide),
      single: readBoolean(joker, 'single', d.joker.single),
      inHand: readBoolean(joker, 'inHand', d.joker.inHand),
      gauge: readNumber(joker, 'gauge', d.joker.gauge),
      lifeDamage: readNumber(joker, 'lifeDamage', d.joker.lifeDamage),
      maxTurnEnd: readNumber(joker, 'maxTurnEnd', d.joker.maxTurnEnd),
      minTurnEnd: readNumber(joker, 'minTurnEnd', d.joker.minTurnEnd),
    },
    debug: {
      enable: readBoolean(debugInput, 'enable', debugDefaults.enable),
      actions: readBoolean(debugInput, 'actions', debugDefaults.actions ?? true),
      reveal: {
        opponent: {
          deck: readBoolean(revealOpponent, 'deck', debugDefaults.reveal.opponent.deck),
          hand: readBoolean(revealOpponent, 'hand', debugDefaults.reveal.opponent.hand),
          trigger: readBoolean(revealOpponent, 'trigger', debugDefaults.reveal.opponent.trigger),
          trash: readBoolean(revealOpponent, 'trash', debugDefaults.reveal.opponent.trash),
        },
        self: {
          deck: readBoolean(revealSelf, 'deck', debugDefaults.reveal.self.deck),
        },
      },
    },
  };
}

/** Rule として最低限の形をしているか（system / player / misc / joker を持つか） */
export function looksLikeRule(input: unknown): boolean {
  return (
    isRecord(input) &&
    isRecord(input.system) &&
    isRecord(input.player) &&
    isRecord(input.misc) &&
    isRecord(input.joker)
  );
}

/**
 * デバッグ操作（DebugDraw / DebugMake / DebugDrive）を受け付けるか。
 * debug.actions を省略した場合は従来どおり debug.enable に従う。
 */
export function isDebugActionAllowed(rule: Pick<Rule, 'debug'>): boolean {
  return !!rule.debug?.enable && rule.debug.actions !== false;
}

/** デバッグによる情報公開が1つでも有効か */
export function isDebugRevealEnabled(rule: Pick<Rule, 'debug'>): boolean {
  const debug = rule.debug;
  if (!debug?.enable) return false;
  const { opponent, self } = debug.reveal;
  return opponent.deck || opponent.hand || opponent.trigger || opponent.trash || self.deck;
}
