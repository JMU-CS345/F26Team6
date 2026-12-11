describe("Bosses", () => {
  describe("Slime Mound", () => {
    it("the fight object has the boss type and gold", () => {
      expect(generateSlimeMoundFight()).toEqual({ fightType: "slimeMound", enemies: [], gold: SLIME_MOUND_GOLD });
    });

    it("starts as one Slime Mound with no letter", () => {
      const enemies = createSlimeMoundEnemies();
      expect(enemies.length).toBe(1);
      expect(enemies[0].name).toBe("Slime Mound");
      expect(enemies[0].hp).toBe(SLIME_BOSS_TIERS.mound.maxHp);
      expect(enemies[0].slimeTier).toBe("mound");
    });

    it("createSlimeBossUnit letters copies A, B, C...", () => {
      const names = [createSlimeBossUnit("medium"), createSlimeBossUnit("medium"), createSlimeBossUnit("medium")].map(u => u.name);
      expect(names).toEqual(["Slime Blob A", "Slime Blob B", "Slime Blob C"]);
    });

    it("createSlimeMoundEnemies resets the letters for a new fight", () => {
      createSlimeBossUnit("small");
      createSlimeMoundEnemies();
      expect(createSlimeBossUnit("small").name).toBe("Slimelet A");
    });

    it("only Slimelets count as small", () => {
      expect(createSlimeBossUnit("mound").size).toBe("big");
      expect(createSlimeBossUnit("medium").size).toBe("big");
      expect(createSlimeBossUnit("small").size).toBe("small");
    });

    it("getActionsPerRound: the Mound acts twice, everything else once", () => {
      expect(getActionsPerRound(createSlimeBossUnit("mound"))).toBe(2);
      expect(getActionsPerRound(createSlimeBossUnit("small"))).toBe(1);
      expect(getActionsPerRound(createEnemy("rat"))).toBe(1);
    });

    describe("Mound move pattern", () => {
      let mound;

      beforeEach(() => {
        mound = createSlimeMoundEnemies()[0];
        battle.enemies = [mound];
        battle.round = 1;
      });

      it("Goops once per round, then Swells", () => {
        expect(slimeBossChooseAction(mound)).toBe("goop");
        expect(slimeBossChooseAction(mound)).toBe("swell");
      });

      it("Body Slams right after swelling", () => {
        mound.swollen = true;
        expect(slimeBossChooseAction(mound)).toBe("slam");
      });

      it("uses Regrowth when hurt below the threshold, but not twice in a row", () => {
        mound.hp = mound.maxHp * 0.6;
        expect(slimeBossChooseAction(mound)).toBe("regrowth");
        expect(slimeBossChooseAction(mound)).toBe("goop");
      });

      it("doesn't regrow above the threshold", () => {
        mound.hp = mound.maxHp * 0.8;
        expect(slimeBossChooseAction(mound)).toBe("goop");
      });
    });

    it("Slimelets always use Machine Gun", () => {
      const s = createSlimeBossUnit("small");
      expect(slimeBossChooseAction(s)).toBe("machinegun");
    });

    it("Blobs never use the same move twice in a row", () => {
      const blob = createSlimeBossUnit("medium");
      let last = slimeBossChooseAction(blob);
      for (let i = 0; i < 20; i++) {
        const next = slimeBossChooseAction(blob);
        expect(next).not.toBe(last);
        expect(["betrayal", "slash"]).toContain(next);
        last = next;
      }
    });

    describe("moves", () => {
      let mound;

      beforeEach(() => {
        mound = createSlimeMoundEnemies()[0];
        battle.enemies = [mound];
        battleEnemies = battle.enemies;
      });

      it("Swell deals no damage but sets up the slam", () => {
        slimeBossDoAction(mound, "swell");
        expect(mound.swollen).toBe(true);
        expect(player.hp).toBe(200);
      });

      it("Body Slam deals slamDamage and un-swells", () => {
        mound.swollen = true;
        slimeBossDoAction(mound, "slam");
        expect(player.hp).toBe(200 - SLIME_BOSS_TIERS.mound.slamDamage);
        expect(mound.swollen).toBe(false);
      });

      it("Goop hurts and poisons the player", () => {
        const msg = slimeBossDoAction(mound, "goop");
        expect(player.hp).toBe(200 - SLIME_BOSS_TIERS.mound.goopDamage);
        expect(hasStatus(player, "poison")).toBe(true);
        expect(msg).toContain("You are poisoned!");
      });

      it("Block halves Goop", () => {
        player.isBlocking = true;
        slimeBossDoAction(mound, "goop");
        expect(player.hp).toBe(200 - Math.floor(SLIME_BOSS_TIERS.mound.goopDamage / 2));
      });

      it("Slimelet Goop doesn't poison", () => {
        const s = createSlimeBossUnit("small");
        slimeGoop(s, SLIME_BOSS_TIERS.small);
        expect(hasStatus(player, "poison")).toBe(false);
      });

      it("Regrowth heals living enemies, capped at max", () => {
        mound.hp = 100;
        slimeBossDoAction(mound, "regrowth");
        expect(mound.hp).toBe(100 + SLIME_BOSS_TIERS.mound.regrowAmount);
        mound.hp = mound.maxHp - 1;
        slimeBossDoAction(mound, "regrowth");
        expect(mound.hp).toBe(mound.maxHp);
      });

      it("Betrayal and Slash deal the Blob's damage", () => {
        const blob = createSlimeBossUnit("medium");
        slimeBossDoAction(blob, "betrayal");
        expect(player.hp).toBe(200 - SLIME_BOSS_TIERS.medium.betrayalDamage);
        slimeBossDoAction(blob, "slash");
        expect(player.hp).toBe(200 - SLIME_BOSS_TIERS.medium.betrayalDamage - SLIME_BOSS_TIERS.medium.slashDamage);
      });

      it("Machine Gun's message deals no damage, each pellet does", () => {
        const s = createSlimeBossUnit("small");
        slimeBossDoAction(s, "machinegun");
        expect(player.hp).toBe(200);
        slimeMachineGunPellet(s);
        expect(player.hp).toBe(200 - SLIME_BOSS_TIERS.small.machineGunDamage);
      });
    });

    describe("splitting", () => {
      it("nothing splits above half hp", () => {
        battle.enemies = createSlimeMoundEnemies();
        expect(slimeBossCheckAllSplits()).toBe("");
        expect(battle.enemies.length).toBe(1);
      });

      it("the Mound at half hp splits into 2 full-hp Blobs in its place", () => {
        const mound = createSlimeMoundEnemies()[0];
        mound.hp = mound.maxHp / 2;
        battle.enemies = [mound];
        const msg = slimeBossCheckAllSplits();
        expect(msg).toBe("Slime Mound splits into 2 Slime Blobs!");
        expect(mound.hasSplit).toBe(true);
        expect(battle.enemies.map(e => e.name)).toEqual(["Slime Blob A", "Slime Blob B"]);
        expect(battle.enemies.every(e => e.hp === SLIME_BOSS_TIERS.medium.maxHp)).toBe(true);
      });

      it("a Mound knocked to 0 still splits", () => {
        const mound = createSlimeMoundEnemies()[0];
        mound.hp = 0;
        battle.enemies = [mound];
        slimeBossCheckAllSplits();
        expect(battle.enemies.length).toBe(2);
      });

      it("several Blobs can split at once", () => {
        createSlimeMoundEnemies();
        const a = createSlimeBossUnit("medium");
        const b = createSlimeBossUnit("medium");
        a.hp = 1;
        b.hp = 1;
        battle.enemies = [a, b];
        slimeBossCheckAllSplits();
        expect(battle.enemies.length).toBe(4);
        expect(battle.enemies.every(e => e.slimeTier === "small")).toBe(true);
      });

      it("Slimelets never split", () => {
        const s = createSlimeBossUnit("small");
        s.hp = 1;
        battle.enemies = [s];
        expect(slimeBossCheckAllSplits()).toBe("");
      });

      it("slimeBossHasPendingSplit agrees with the split rule", () => {
        const mound = createSlimeMoundEnemies()[0];
        battle.enemies = [mound];
        expect(slimeBossHasPendingSplit()).toBe(false);
        mound.hp = 120;
        expect(slimeBossHasPendingSplit()).toBe(true);
      });
    });
  });

  describe("Death", () => {
    let death;

    beforeEach(() => {
      death = createDeathEnemies()[0];
      battle.enemies = [death];
      battleEnemies = battle.enemies;
    });

    it("the fight object has the boss type and gold", () => {
      expect(generateDeathFight()).toEqual({ fightType: "death", enemies: [], gold: DEATH_GOLD });
    });

    it("starts at full hp with all his scythes home", () => {
      expect(death.hp).toBe(DEATH_STATS.maxHp);
      expect(death.type).toBe("death-boss");
      expect(death.scytheAway).toEqual([false, false, false, false]);
    });

    describe("deathIsEnraged", () => {
      it("is false above half hp", () => {
        death.hp = DEATH_STATS.maxHp / 2 + 1;
        expect(deathIsEnraged(death)).toBe(false);
      });

      it("is true at or below half hp", () => {
        death.hp = DEATH_STATS.maxHp / 2;
        expect(deathIsEnraged(death)).toBe(true);
      });

      it("is false once he's dead", () => {
        death.hp = 0;
        expect(deathIsEnraged(death)).toBe(false);
      });

      it("is false for anything that isn't Death", () => {
        expect(deathIsEnraged(makeUnit({ hp: 1, maxHp: 100 }))).toBe(false);
      });
    });

    describe("deathChooseAction", () => {
      it("never uses the same move twice in a row", () => {
        let last = deathChooseAction(death);
        for (let i = 0; i < 20; i++) {
          const next = deathChooseAction(death);
          expect(next).not.toBe(last);
          last = next;
        }
      });

      it("only uses Reap and Blast before he's enraged", () => {
        for (let i = 0; i < 20; i++) {
          expect(["reap", "blast"]).toContain(deathChooseAction(death));
        }
      });

      it("can wind up Lights Out once enraged", () => {
        death.hp = 100;
        const seen = {};
        for (let i = 0; i < 50; i++) seen[deathChooseAction(death)] = true;
        expect(seen.windup).toBe(true);
      });

      it("always follows a windup with Lights Out", () => {
        death.charging = true;
        expect(deathChooseAction(death)).toBe("lightsout");
      });
    });

    describe("moves", () => {
      it("each scythe of Soul Reap hits, then the finish bleeds the player", () => {
        deathResetTally(death);
        for (let i = 0; i < DEATH_STATS.scytheCount; i++) deathReapHit(death);
        const msg = deathDoAction(death, "reap");
        const total = DEATH_STATS.scytheCount * DEATH_STATS.reapDamagePerScythe;
        expect(player.hp).toBe(200 - total);
        expect(hasStatus(player, "bleed")).toBe(true);
        expect(msg).toContain(total + " damage");
      });

      it("Block halves each scythe", () => {
        player.isBlocking = true;
        deathReapHit(death);
        expect(player.hp).toBe(200 - Math.floor(DEATH_STATS.reapDamagePerScythe / 2));
      });

      it("Soul Blast: every ghost hits, and Block stops every other one", () => {
        deathResetTally(death);
        for (let i = 0; i < 10; i++) deathGhostHit(death);
        expect(player.hp).toBe(200 - 10 * DEATH_STATS.ghostDamage);

        player.hp = 200;
        player.isBlocking = true;
        deathResetTally(death);
        for (let i = 0; i < 10; i++) deathGhostHit(death);
        expect(player.hp).toBe(200 - 5 * DEATH_STATS.ghostDamage);
      });

      it("the windup deals no damage and sets charging", () => {
        deathDoAction(death, "windup");
        expect(death.charging).toBe(true);
        expect(player.hp).toBe(200);
      });

      it("Lights Out deals its damage, bleeds, and stops charging", () => {
        death.charging = true;
        const msg = deathDoAction(death, "lightsout");
        expect(player.hp).toBe(200 - DEATH_STATS.lightsOutDamage);
        expect(hasStatus(player, "bleed")).toBe(true);
        expect(death.charging).toBe(false);
        expect(msg).toContain(DEATH_STATS.lightsOutDamage + " damage");
      });

      it("Block halves Lights Out", () => {
        player.isBlocking = true;
        deathDoAction(death, "lightsout");
        expect(player.hp).toBe(200 - Math.floor(DEATH_STATS.lightsOutDamage / 2));
      });

      it("the damage tally only counts hp actually lost", () => {
        player.hp = 3;
        deathResetTally(death);
        deathReapHit(death);
        expect(death.damageDealt).toBe(3);
      });
    });

    it("deathBossHasPendingTransform / Burst follow his hp", () => {
      expect(deathBossHasPendingTransform()).toBe(false);
      expect(deathBossHasPendingBurst()).toBe(false);
      death.hp = 100;
      expect(deathBossHasPendingTransform()).toBe(true);
      death.hp = 0;
      expect(deathBossHasPendingBurst()).toBe(true);
    });
  });

  describe("known bugs", () => {
    xit("BUG: knocking the last slime to 0 in one hit should split it, not end the battle (damage() calls endBattle right away)", () => {
      const mound = createSlimeMoundEnemies()[0];
      battleEnemies = [mound];
      damage(mound, mound.maxHp);
      expect(endBattle).not.toHaveBeenCalled();
    });

    xit("BUG: killing Death should play his burst before the battle ends (damage() calls endBattle right away)", () => {
      const death = createDeathEnemies()[0];
      battleEnemies = [death];
      damage(death, death.maxHp);
      expect(endBattle).not.toHaveBeenCalled();
    });
  });
});
