describe("Gold", () => {
  it("starts at 0", () => {
    expect(Gold.get()).toBe(0);
  });

  describe("add", () => {
    it("adds gold", () => {
      Gold.add(25);
      Gold.add(5);
      expect(Gold.get()).toBe(30);
    });

    it("throws on 0, negatives and decimals", () => {
      expect(() => Gold.add(0)).toThrow();
      expect(() => Gold.add(-5)).toThrow();
      expect(() => Gold.add(2.5)).toThrow();
      expect(Gold.get()).toBe(0);
    });

    it("tells listeners the new amount", () => {
      const listener = jasmine.createSpy("listener");
      Gold.onChange(listener);
      Gold.add(10);
      expect(listener).toHaveBeenCalledWith(10);
    });
  });

  describe("subtract", () => {
    it("spends gold and returns true when you can afford it", () => {
      Gold.add(50);
      expect(Gold.subtract(20)).toBe(true);
      expect(Gold.get()).toBe(30);
    });

    it("can spend down to exactly 0", () => {
      Gold.add(20);
      expect(Gold.subtract(20)).toBe(true);
      expect(Gold.get()).toBe(0);
    });

    it("returns false and keeps the gold when you can't afford it", () => {
      Gold.add(10);
      expect(Gold.subtract(20)).toBe(false);
      expect(Gold.get()).toBe(10);
    });

    it("doesn't notify listeners when the purchase fails", () => {
      const listener = jasmine.createSpy("listener");
      Gold.onChange(listener);
      expect(Gold.subtract(5)).toBe(false);
      expect(listener).not.toHaveBeenCalled();
    });

    it("throws on 0, negatives and decimals", () => {
      Gold.add(100);
      expect(() => Gold.subtract(0)).toThrow();
      expect(() => Gold.subtract(-5)).toThrow();
      expect(() => Gold.subtract(1.5)).toThrow();
    });
  });

  describe("canAfford", () => {
    it("is true at or above the price and false below it", () => {
      Gold.add(30);
      expect(Gold.canAfford(29)).toBe(true);
      expect(Gold.canAfford(30)).toBe(true);
      expect(Gold.canAfford(31)).toBe(false);
    });
  });

  describe("fightTypeFromLabel", () => {
    it("matches the exact key", () => {
      expect(fightTypeFromLabel("mediumHard")).toBe("mediumHard");
    });

    it("ignores case, spaces, dashes and underscores", () => {
      expect(fightTypeFromLabel("Medium Hard")).toBe("mediumHard");
      expect(fightTypeFromLabel("medium-hard")).toBe("mediumHard");
      expect(fightTypeFromLabel("MEDIUM_HARD")).toBe("mediumHard");
      expect(fightTypeFromLabel("Super Easy")).toBe("superEasy");
    });

    it("returns null for unknown labels", () => {
      expect(fightTypeFromLabel("impossible")).toBeNull();
      expect(fightTypeFromLabel(undefined)).toBeNull();
    });
  });

  describe("awardFightGold", () => {
    it("adds and returns gold inside the fight type's range", () => {
      for (let i = 0; i < 30; i++) {
        Gold.amount = 0;
        const reward = awardFightGold(rng, "hard");
        expect(reward).toBeGreaterThanOrEqual(FIGHT_TYPES.hard.gold[0]);
        expect(reward).toBeLessThanOrEqual(FIGHT_TYPES.hard.gold[1]);
        expect(Gold.get()).toBe(reward);
      }
    });

    it("accepts a fight object from generateFight()", () => {
      const reward = awardFightGold(rng, { fightType: "brutal" });
      expect(reward).toBe(50);   // brutal is always exactly 50
    });

    it("gives 0 (and doesn't crash) for an unknown label", () => {
      spyOn(console, "warn");
      expect(awardFightGold(rng, "nonsense")).toBe(0);
      expect(Gold.get()).toBe(0);
    });
  });

  describe("createGoldDisplay", () => {
    afterEach(() => {
      const el = document.getElementById("gold-display");
      if (el) el.remove();
    });

    it("shows the current gold and updates when it changes", () => {
      Gold.add(12);
      const el = createGoldDisplay();
      expect(el.textContent).toBe("Gold: 12");
      Gold.add(8);
      expect(el.textContent).toBe("Gold: 20");
    });
  });
});
