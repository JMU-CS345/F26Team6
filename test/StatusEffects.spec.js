describe("StatusEffects", () => {
  let unit;

  beforeEach(() => {
    unit = makeUnit({ hp: 100, maxHp: 100 });
    battleEnemies = [unit];   // so damage() doesn't think the battle is over
  });

  describe("STATUS_EFFECTS data", () => {
    it("every status lists every required field", () => {
      for (const id of Object.keys(STATUS_EFFECTS)) {
        const s = STATUS_EFFECTS[id];
        expect(typeof s.name).withContext(id).toBe("string");
        expect(typeof s.damagePerTurn).withContext(id).toBe("number");
        expect(typeof s.skipsTurn).withContext(id).toBe("boolean");
        expect(typeof s.healMultiplier).withContext(id).toBe("number");
        expect(typeof s.damageTakenMultiplier).withContext(id).toBe("number");
        expect(s.defaultTurns.length).withContext(id).toBe(2);
        expect(s.defaultTurns[0]).withContext(id).toBeLessThanOrEqual(s.defaultTurns[1]);
      }
    });

    it("every status that skips a turn has skipText", () => {
      for (const id of Object.keys(STATUS_EFFECTS)) {
        if (STATUS_EFFECTS[id].skipsTurn) {
          expect(typeof STATUS_EFFECTS[id].skipText).withContext(id).toBe("string");
        }
      }
    });
  });

  describe("applyStatus", () => {
    it("adds a status with the given turns", () => {
      applyStatus(unit, "burn", 3);
      expect(unit.statuses).toEqual([{ id: "burn", turnsLeft: 3 }]);
    });

    it("reapplying refreshes the duration instead of stacking", () => {
      applyStatus(unit, "poison", 2);
      applyStatus(unit, "poison", 3);
      expect(unit.statuses.length).toBe(1);
      expect(unit.statuses[0].turnsLeft).toBe(3);
    });

    it("reapplying a shorter duration doesn't cut the old one short", () => {
      applyStatus(unit, "poison", 3);
      applyStatus(unit, "poison", 1);
      expect(unit.statuses[0].turnsLeft).toBe(3);
    });

    it("different statuses stack side by side", () => {
      applyStatus(unit, "burn", 2);
      applyStatus(unit, "freeze", 1);
      expect(unit.statuses.length).toBe(2);
    });

    it("Daze is capped at 1 turn no matter what's asked", () => {
      applyStatus(unit, "daze", 5);
      expect(unit.statuses[0].turnsLeft).toBe(1);
    });

    it("rolls defaultTurns when no turn count is given", () => {
      const range = STATUS_EFFECTS.burn.defaultTurns;
      applyStatus(unit, "burn", undefined, new RNGStream(3));
      expect(unit.statuses[0].turnsLeft).toBeGreaterThanOrEqual(range[0]);
      expect(unit.statuses[0].turnsLeft).toBeLessThanOrEqual(range[1]);
    });
  });

  describe("hasStatus", () => {
    it("is true only for statuses the unit has", () => {
      applyStatus(unit, "bleed", 2);
      expect(hasStatus(unit, "bleed")).toBe(true);
      expect(hasStatus(unit, "burn")).toBe(false);
    });
  });

  describe("processStatusesAtTurnStart", () => {
    it("deals damage-over-time", () => {
      applyStatus(unit, "burn", 3);
      processStatusesAtTurnStart(unit);
      expect(unit.hp).toBe(100 - STATUS_EFFECTS.burn.damagePerTurn);
    });

    it("stacks damage from several DoTs", () => {
      applyStatus(unit, "burn", 3);
      applyStatus(unit, "bleed", 3);
      processStatusesAtTurnStart(unit);
      expect(unit.hp).toBe(100 - STATUS_EFFECTS.burn.damagePerTurn - STATUS_EFFECTS.bleed.damagePerTurn);
    });

    it("counts durations down by 1", () => {
      applyStatus(unit, "burn", 3);
      processStatusesAtTurnStart(unit);
      expect(unit.statuses[0].turnsLeft).toBe(2);
    });

    it("removes a status when it runs out", () => {
      applyStatus(unit, "poison", 1);
      processStatusesAtTurnStart(unit);
      expect(unit.statuses).toEqual([]);
    });

    it("returns false when nothing stops the unit", () => {
      applyStatus(unit, "burn", 2);
      expect(processStatusesAtTurnStart(unit)).toBe(false);
    });

    it("returns true and sets skipText when frozen", () => {
      applyStatus(unit, "freeze", 1);
      expect(processStatusesAtTurnStart(unit)).toBe(true);
      expect(unit.skipText).toBe("frozen");
    });

    it("a 1-turn freeze still skips the turn even though it's removed", () => {
      applyStatus(unit, "freeze", 1);
      const skipped = processStatusesAtTurnStart(unit);
      expect(skipped).toBe(true);
      expect(hasStatus(unit, "freeze")).toBe(false);
    });

    it("Frost both skips the turn and deals heavy damage", () => {
      applyStatus(unit, "frost", 2);
      expect(processStatusesAtTurnStart(unit)).toBe(true);
      expect(unit.skipText).toBe("frostbitten");
      expect(unit.hp).toBe(100 - STATUS_EFFECTS.frost.damagePerTurn);
    });

    it("records confuseChance for Confusion and resets it to 0 otherwise", () => {
      applyStatus(unit, "confusion", 1);
      processStatusesAtTurnStart(unit);
      expect(unit.confuseChance).toBe(1);
      processStatusesAtTurnStart(unit);   // confusion expired last turn
      expect(unit.confuseChance).toBe(0);
    });

    it("does nothing to a unit with no statuses", () => {
      expect(processStatusesAtTurnStart(unit)).toBe(false);
      expect(unit.hp).toBe(100);
    });

    it("DoT can't take hp below 0", () => {
      unit.hp = 3;
      applyStatus(unit, "bleed", 1);
      processStatusesAtTurnStart(unit);
      expect(unit.hp).toBe(0);
    });
  });

  describe("multipliers", () => {
    it("heal multiplier is 1 with no statuses", () => {
      expect(getHealMultiplier(unit)).toBe(1);
    });

    it("Poison halves healing", () => {
      applyStatus(unit, "poison", 2);
      expect(getHealMultiplier(unit)).toBe(0.5);
    });

    it("damage taken multiplier is 1 with no statuses", () => {
      expect(getDamageTakenMultiplier(unit)).toBe(1);
    });

    it("Bruise makes damage taken x1.5", () => {
      applyStatus(unit, "bruise", 2);
      expect(getDamageTakenMultiplier(unit)).toBe(1.5);
    });
  });

  describe("clearStatuses", () => {
    it("removes every status", () => {
      applyStatus(unit, "burn", 2);
      applyStatus(unit, "freeze", 1);
      clearStatuses(unit);
      expect(unit.statuses).toEqual([]);
    });

    it("keeps the same array (other code may hold a reference to it)", () => {
      const ref = unit.statuses;
      applyStatus(unit, "burn", 2);
      clearStatuses(unit);
      expect(unit.statuses).toBe(ref);
    });
  });

  describe("getStatusText", () => {
    it("is empty with no statuses", () => {
      expect(getStatusText(unit)).toBe("");
    });

    it("lists each status with its turns left", () => {
      applyStatus(unit, "poison", 2);
      applyStatus(unit, "freeze", 1);
      expect(getStatusText(unit)).toBe(" [Poison 2, Freeze 1]");
    });
  });

  // ---- Known bugs: un-x these once they're fixed ----
  describe("known bugs", () => {
    xit("BUG: Bruise should increase damage taken (getDamageTakenMultiplier is never used by damage())", () => {
      applyStatus(unit, "bruise", 2);
      damage(unit, 10);
      expect(unit.hp).toBe(85);
    });

    xit("BUG: Poison should halve healing (getHealMultiplier is never used by heal())", () => {
      unit.hp = 50;
      applyStatus(unit, "poison", 2);
      heal(unit, 20);
      expect(unit.hp).toBe(60);
    });
  });
});
