describe("ManaSystem", () => {
  describe("hasMana", () => {
    it("is true when mana is exactly the cost", () => {
      playerMana.mp = 10;
      expect(hasMana(10)).toBe(true);
    });

    it("is false when mana is below the cost", () => {
      playerMana.mp = 9;
      expect(hasMana(10)).toBe(false);
    });

    it("is true for a free spell even at 0 mana", () => {
      playerMana.mp = 0;
      expect(hasMana(0)).toBe(true);
    });
  });

  describe("spendMana", () => {
    it("takes the cost and returns true when there's enough", () => {
      playerMana.mp = 50;
      expect(spendMana(20)).toBe(true);
      expect(playerMana.mp).toBe(30);
    });

    it("returns false and leaves mana alone when there isn't enough", () => {
      playerMana.mp = 5;
      expect(spendMana(20)).toBe(false);
      expect(playerMana.mp).toBe(5);
    });

    it("can spend mana all the way down to 0", () => {
      playerMana.mp = 20;
      expect(spendMana(20)).toBe(true);
      expect(playerMana.mp).toBe(0);
    });
  });

  describe("restoreMana", () => {
    it("adds mana", () => {
      playerMana.mp = 50;
      restoreMana(30);
      expect(playerMana.mp).toBe(80);
    });

    it("never goes above maxMp", () => {
      playerMana.mp = 190;
      restoreMana(50);
      expect(playerMana.mp).toBe(200);
    });
  });

  describe("resetBattleMana", () => {
    it("refills mana to max", () => {
      playerMana.mp = 3;
      resetBattleMana();
      expect(playerMana.mp).toBe(playerMana.maxMp);
    });
  });
});
