describe("rng", () => {
  describe("mulberry32", () => {
    it("gives the same sequence for the same seed", () => {
      const a = mulberry32(42);
      const b = mulberry32(42);
      for (let i = 0; i < 20; i++) {
        expect(a()).toBe(b());
      }
    });

    it("gives different sequences for different seeds", () => {
      const a = mulberry32(1);
      const b = mulberry32(2);
      expect(a()).not.toBe(b());
    });

    it("always returns numbers in [0, 1)", () => {
      const next = mulberry32(7);
      for (let i = 0; i < 1000; i++) {
        const n = next();
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThan(1);
      }
    });
  });

  describe("hashString", () => {
    it("is the same every time for the same string", () => {
      expect(hashString("enemies")).toBe(hashString("enemies"));
    });

    it("is different for different strings", () => {
      expect(hashString("enemies")).not.toBe(hashString("rewards"));
    });

    it("returns a non-negative whole number", () => {
      const h = hashString("combat");
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
    });
  });

  describe("RNGStream", () => {
    it("int() stays inside the inclusive range and hits both ends", () => {
      const s = new RNGStream(99);
      const seen = {};
      for (let i = 0; i < 500; i++) {
        const n = s.int(1, 3);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(3);
        seen[n] = true;
      }
      expect(seen[1]).toBe(true);
      expect(seen[3]).toBe(true);
    });

    it("int(n, n) always returns n", () => {
      const s = new RNGStream(5);
      for (let i = 0; i < 20; i++) {
        expect(s.int(4, 4)).toBe(4);
      }
    });

    it("range() stays inside [min, max)", () => {
      const s = new RNGStream(3);
      for (let i = 0; i < 200; i++) {
        const n = s.range(10, 20);
        expect(n).toBeGreaterThanOrEqual(10);
        expect(n).toBeLessThan(20);
      }
    });

    it("chance(0) is never true and chance(1) is always true", () => {
      const s = new RNGStream(8);
      for (let i = 0; i < 100; i++) {
        expect(s.chance(0)).toBe(false);
        expect(s.chance(1)).toBe(true);
      }
    });

    it("pick() only returns items from the array", () => {
      const s = new RNGStream(11);
      const arr = ["a", "b", "c"];
      for (let i = 0; i < 100; i++) {
        expect(arr).toContain(s.pick(arr));
      }
    });

    it("pick() on a one-item array returns that item", () => {
      const s = new RNGStream(11);
      expect(s.pick(["only"])).toBe("only");
    });

    describe("weighted", () => {
      const table = [{ item: "common", weight: 3 }, { item: "rare", weight: 1 }];

      it("picks the first item when the roll is at the bottom", () => {
        expect(fixedStream(0).weighted(table)).toBe("common");
      });

      it("picks the last item when the roll is at the top", () => {
        expect(fixedStream(0.99).weighted(table)).toBe("rare");
      });

      it("splits rolls by weight (3:1 means the cutoff is at 0.75)", () => {
        expect(fixedStream(0.74).weighted(table)).toBe("common");
        expect(fixedStream(0.76).weighted(table)).toBe("rare");
      });

      it("never picks an item with weight 0", () => {
        const s = new RNGStream(21);
        const t = [{ item: "never", weight: 0 }, { item: "always", weight: 5 }];
        for (let i = 0; i < 100; i++) {
          expect(s.weighted(t)).toBe("always");
        }
      });

      it("roughly follows the weights over many rolls", () => {
        const s = new RNGStream(1234);
        let common = 0;
        for (let i = 0; i < 4000; i++) {
          if (s.weighted(table) === "common") common++;
        }
        expect(common / 4000).toBeGreaterThan(0.70);
        expect(common / 4000).toBeLessThan(0.80);
      });
    });
  });

  describe("GameRNG", () => {
    it("same master seed gives the same rolls", () => {
      const a = new GameRNG(500);
      const b = new GameRNG(500);
      expect(a.enemies.float()).toBe(b.enemies.float());
      expect(a.rewards.float()).toBe(b.rewards.float());
    });

    it("get() reuses the same stream object", () => {
      const g = new GameRNG(1);
      expect(g.get("combat")).toBe(g.get("combat"));
      expect(g.enemies).toBe(g.get("enemies"));
      expect(g.rewards).toBe(g.get("rewards"));
    });

    it("streams are independent: using one doesn't change another", () => {
      const a = new GameRNG(77);
      const b = new GameRNG(77);
      for (let i = 0; i < 10; i++) a.rewards.float();   // burn some rewards rolls on a only
      expect(a.enemies.float()).toBe(b.enemies.float());
    });

    it("uses the given master seed", () => {
      expect(new GameRNG(9).masterSeed).toBe(9);
    });
  });
});
