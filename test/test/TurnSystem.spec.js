describe("TurnSystem", () => {
  // Moves the fake clock forward and runs whatever action is now due
  function runPending(ms) {
    advanceTime(ms);
    updateBattle();
  }

  // A real, slow enemy (Block Slime, speed 2) so the player always goes first
  function slowEnemy() {
    const e = createEnemy("block-slime");
    battleEnemies.push(e);
    return e;
  }

  beforeEach(() => {
    // Skip enemy attack animations: land the hit and finish right away
    spyOn(window, "playEnemyAnimation").and.callFake((index, anim, onImpact, onDone) => {
      onImpact();
      onDone();
    });
  });

  describe("scheduleAction / updateBattle", () => {
    it("doesn't run the action before its delay", () => {
      const fn = jasmine.createSpy("fn");
      scheduleAction(fn, 1000);
      runPending(999);
      expect(fn).not.toHaveBeenCalled();
    });

    it("runs the action once after its delay", () => {
      const fn = jasmine.createSpy("fn");
      scheduleAction(fn, 1000);
      runPending(1000);
      runPending(1000);
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe("banner", () => {
    it("shows text for its duration and sets the latest message", () => {
      showBanner("Hello", 500);
      expect(battle.message).toBe("Hello");
      expect(isBannerShowing()).toBe(true);
      advanceTime(500);
      expect(isBannerShowing()).toBe(false);
    });

    it("isn't showing when there is no banner", () => {
      expect(isBannerShowing()).toBe(false);
    });
  });

  describe("getPlayerSpeed", () => {
    it("is the mage's speed from PlayerStats", () => {
      PlayerStats.mage = "mind";
      expect(getPlayerSpeed()).toBe(MAGE_BASE_STATS.mind.speed);
    });
  });

  describe("startBattleRounds", () => {
    it("resets the battle and the player for a new fight", () => {
      battle.over = true;
      battle.spellCooldowns = { Fireball: { readyTurn: 99, turns: 3 } };
      player.isBlocking = true;
      player.statuses = [{ id: "burn", turnsLeft: 2 }];

      startBattleRounds([makeUnit({ speed: 1 })], rng);

      expect(battle.over).toBe(false);
      expect(battle.active).toBe(true);
      expect(battle.round).toBe(1);
      expect(battle.spellCooldowns).toEqual({});
      expect(player.isBlocking).toBe(false);
      expect(player.statuses).toEqual([]);
      expect(player.isPlayer).toBe(true);
      expect(player.speed).toBe(getPlayerSpeed());
    });

    it("orders turns by speed, fastest first", () => {
      const fast = makeUnit({ name: "Fast", speed: 14 });
      const slow = makeUnit({ name: "Slow", speed: 1 });
      startBattleRounds([slow, fast], rng);   // player (fire) has speed 5
      expect(battle.turnOrder.map(u => u.name)).toEqual(["Fast", "You", "Slow"]);
    });

    it("the player wins speed ties", () => {
      const tied = makeUnit({ name: "Tied", speed: getPlayerSpeed() });
      startBattleRounds([tied], rng);
      expect(battle.turnOrder[0]).toBe(player);
    });

    it("units with actionsPerRound 2 appear twice in the order", () => {
      const boss = makeUnit({ name: "Boss", speed: 1, actionsPerRound: 2 });
      startBattleRounds([boss], rng);
      expect(battle.turnOrder.filter(u => u === boss).length).toBe(2);
    });

    it("dead units are left out of the order", () => {
      const dead = makeUnit({ name: "Dead", hp: 0 });
      const alive = makeUnit({ name: "Alive", speed: 1 });
      startBattleRounds([dead, alive], rng);
      expect(battle.turnOrder).not.toContain(dead);
    });
  });

  describe("a full turn cycle", () => {
    it("player first: banner, then the menu unlocks", () => {
      startBattleRounds([makeUnit({ speed: 1 })], rng);
      expect(battle.message).toBe("Your turn!");
      expect(isPlayerTurn()).toBe(false);
      runPending(TURN_BANNER_TIME);
      expect(isPlayerTurn()).toBe(true);
    });

    it("an enemy's turn: banner, then it attacks the player", () => {
      const rat = createEnemy("rat");   // speed 14, faster than every mage
      battleEnemies = [rat];

      startBattleRounds([rat], rng);
      expect(battle.message).toBe("Rat's turn!");

      runPending(TURN_BANNER_TIME);
      expect(playEnemyAnimation).toHaveBeenCalled();
      expect(player.hp).toBeLessThan(200);
      expect(battle.message).toContain("Rat used");
    });

    it("after every unit has gone, a new round starts", () => {
      startBattleRounds([slowEnemy()], rng);
      runPending(TURN_BANNER_TIME);   // player can act
      playerBlock();                  // player acts
      runPending(ACTION_BANNER_TIME); // -> enemy's turn
      expect(battle.message).toBe("Block Slime's turn!");
      runPending(TURN_BANNER_TIME);   // enemy attacks
      runPending(ACTION_BANNER_TIME); // -> round 2
      expect(battle.round).toBe(2);
    });
  });

  describe("statuses during turns", () => {
    it("a frozen unit loses its turn", () => {
      const enemy = makeUnit({ name: "Ice Target", speed: 50 });
      enemy.statuses = [];
      applyStatus(enemy, "freeze", 1);
      startBattleRounds([enemy, makeUnit({ speed: 1 })], rng);
      expect(battle.message).toBe("Ice Target is frozen and can't move!");
    });

    it("the frozen player gets the 'are' wording", () => {
      startBattleRounds([slowEnemy()], rng);
      // freeze the player for next round, then play out this round
      applyStatus(player, "freeze", 1);
      runPending(TURN_BANNER_TIME);
      playerBlock();
      runPending(ACTION_BANNER_TIME);
      runPending(TURN_BANNER_TIME);
      runPending(ACTION_BANNER_TIME);
      expect(battle.message).toBe("You are frozen and can't move!");
    });

    it("a boss with 2 turns per round only takes status damage once per round", () => {
      const boss = makeUnit({ name: "Boss", hp: 100, maxHp: 100, speed: 50, actionsPerRound: 2 });
      applyStatus(boss, "burn", 5);
      battle.round = 1;
      beginTurn(boss);
      beginTurn(boss);
      expect(boss.hp).toBe(100 - STATUS_EFFECTS.burn.damagePerTurn);
    });

    it("a unit killed by status damage succumbs instead of acting", () => {
      const weak = makeUnit({ name: "Weak", hp: 1, speed: 50 });
      const other = makeUnit({ name: "Other", speed: 1 });
      battleEnemies = [weak, other];
      applyStatus(weak, "burn", 3);
      startBattleRounds([weak, other], rng);
      expect(battle.message).toBe("Weak succumbs to status damage!");
    });
  });

  describe("player actions", () => {
    beforeEach(() => {
      slowEnemy();
      battleEnemies[0].hp = 100;
      startBattleRounds(battleEnemies, rng);
      runPending(TURN_BANNER_TIME);
    });

    it("playerBlock sets blocking and ends the turn", () => {
      playerBlock();
      expect(player.isBlocking).toBe(true);
      expect(isPlayerTurn()).toBe(false);
      expect(battle.message).toBe("You brace yourself!");
    });

    it("blocking wears off at the start of the player's next turn", () => {
      playerBlock();
      runPending(ACTION_BANNER_TIME);
      runPending(TURN_BANNER_TIME);
      runPending(ACTION_BANNER_TIME);   // round 2, player's turn begins
      expect(player.isBlocking).toBe(false);
    });

    it("playerUseBasicAttack hits the target and reports the damage dealt", () => {
      rng.streams.combat = fixedStream(0);   // always hit, min damage
      playerUseBasicAttack(getBasicAttack("jab"));
      expect(battleEnemies[0].hp).toBe(100 - getBasicAttack("jab").minDmg);
      expect(battle.message).toContain("for " + getBasicAttack("jab").minDmg + " damage!");
    });

    it("playerUseBasicAttack does nothing when it's not the player's turn", () => {
      battle.waitingForPlayer = false;
      playerUseBasicAttack(getBasicAttack("jab"));
      expect(battleEnemies[0].hp).toBe(100);
    });

    it("endPlayerTurn puts the battle menu back to main", () => {
      gameState.battleMenu = "magic";
      endPlayerTurn("done");
      expect(gameState.battleMenu).toBe("main");
    });
  });

  describe("extra turns (chaining)", () => {
    it("an extra turn schedules startExtraTurn instead of advancing", () => {
      endPlayerTurn("chain!", true);
      expect(battle.chain).toBe(1);
      expect(battle.pendingAction).toBe(startExtraTurn);
    });

    it("stops chaining after MAX_CHAIN_TURNS in a row", () => {
      battle.chain = MAX_CHAIN_TURNS;
      endPlayerTurn("too many", true);
      expect(battle.pendingAction).toBe(advanceTurn);
    });

    it("startExtraTurn counts as a player action and unlocks the menu", () => {
      battle.enemies = [makeUnit()];
      const before = battle.playerTurn;
      startExtraTurn();
      expect(battle.playerTurn).toBe(before + 1);
      expect(battle.message).toBe("Extra turn!");
      runPending(EXTRA_TURN_BANNER_TIME);
      expect(isPlayerTurn()).toBe(true);
    });

    it("startExtraTurn ends the battle instead if every enemy is dead", () => {
      battle.enemies = [makeUnit({ hp: 0 })];
      startExtraTurn();
      expect(battle.over).toBe(true);
      expect(battle.message).toBe("Victory!");
    });
  });

  describe("spell cooldowns", () => {
    it("a spell with no cooldown is always ready", () => {
      expect(getSpellCooldownLeft("Fireball")).toBe(0);
      expect(isSpellOnCooldown("Fireball")).toBe(false);
    });

    it("shows the full cooldown on the next turn and counts down to 0", () => {
      battle.playerTurn = 1;
      startSpellCooldown("Disrupt", 3);
      const left = [];
      for (let t = 2; t <= 5; t++) {
        battle.playerTurn = t;
        left.push(getSpellCooldownLeft("Disrupt"));
      }
      expect(left).toEqual([3, 2, 1, 0]);
    });

    it("a new battle clears cooldowns", () => {
      startSpellCooldown("Disrupt", 3);
      startBattleRounds([makeUnit({ speed: 1 })], rng);
      expect(isSpellOnCooldown("Disrupt")).toBe(false);
    });
  });

  describe("checkBattleOver", () => {
    it("is false while both sides are alive", () => {
      battle.enemies = [makeUnit()];
      expect(checkBattleOver()).toBe(false);
    });

    it("declares victory and calls endBattle after the banner", () => {
      battle.enemies = [makeUnit({ hp: 0 })];
      expect(checkBattleOver()).toBe(true);
      expect(battle.message).toBe("Victory!");
      expect(endBattle).not.toHaveBeenCalled();
      runPending(ACTION_BANNER_TIME);
      expect(endBattle).toHaveBeenCalled();
      expect(battle.active).toBe(false);
    });

    it("declares defeat when the player is dead", () => {
      battle.enemies = [makeUnit()];
      player.hp = 0;
      expect(checkBattleOver()).toBe(true);
      expect(battle.message).toBe("You were defeated...");
    });

    it("stays over once over", () => {
      battle.over = true;
      battle.enemies = [makeUnit()];
      expect(checkBattleOver()).toBe(true);
    });
  });

  describe("confusion", () => {
    it("never self-hits without confusion", () => {
      const unit = makeUnit({ confuseChance: 0 });
      expect(rollConfusedSelfHit(unit, fixedStream(0))).toBe(false);
      expect(rollConfusedSelfHit(makeUnit(), fixedStream(0))).toBe(false);
    });

    it("always self-hits at confuseChance 1", () => {
      const unit = makeUnit({ confuseChance: 1 });
      expect(rollConfusedSelfHit(unit, fixedStream(0.99))).toBe(true);
    });

    it("rolls against a partial chance", () => {
      const unit = makeUnit({ confuseChance: 0.5 });
      expect(rollConfusedSelfHit(unit, fixedStream(0.2))).toBe(true);    // rolls 21
      expect(rollConfusedSelfHit(unit, fixedStream(0.8))).toBe(false);   // rolls 81
    });
  });

  describe("known bugs", () => {
    xit("BUG: a confused enemy should hurt itself (attack.damage is a [min, max] array, so it always does 0)", () => {
      const rat = createEnemy("rat");
      battleEnemies = [rat, createEnemy("pig")];
      enemyHurtsItself(rat, ENEMY_ATTACKS.bite);
      expect(rat.hp).toBeLessThan(rat.maxHp);
    });

    xit("BUG: losing a battle should go back to the title (resetBattleHealth() doesn't exist, so it crashes)", () => {
      battle.enemies = [makeUnit()];
      player.hp = 0;
      checkBattleOver();
      expect(() => runPending(ACTION_BANNER_TIME)).not.toThrow();
      expect(gameState.screen).toBe("title");
    });
  });
});
