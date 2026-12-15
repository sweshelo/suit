export interface Rule {
  system: {
    round: number;
    turnTime: number; // ターン時間（秒）
    draw: {
      top: number;
      override: number;
      mulligan: number;
    };
    handicap: {
      draw: boolean;
      cp: boolean;
      attack: boolean;
    };
    cp: {
      init: number;
      increase: number;
      max: number;
      ceil: number;
      carryover: boolean;
    };
  };
  player: {
    max: {
      life: number;
      hand: number;
      trigger: number;
      field: number;
    };
  };
  misc: {
    strictOverride: boolean;
    autoEndOnTimeout: boolean;
    damageAsCost: boolean;
  };
  joker: {
    suicide: boolean;
    single: boolean;
    inHand: boolean;
    gauge: number;
    lifeDamage: number;
    maxTurnEnd: number;
    minTurnEnd: number;
  }
  debug?: {
    enable: boolean;
    /**
     * デバッグ操作（DebugDraw / DebugMake / DebugDrive）を受け付けるか。
     * enable が true のときだけ意味を持つ。省略時は true（従来の挙動）。
     * false にすると reveal による情報公開だけが有効になる。
     */
    actions?: boolean;
    reveal: {
      opponent: {
        deck: boolean;
        hand: boolean;
        trigger: boolean;
        trash: boolean;
      };
      self: {
        deck: boolean;
      };
    };
  };
}
