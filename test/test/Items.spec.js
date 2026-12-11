describe("Items, Inventory and PlayerStats", () => {
  describe("ITEMS data", () => {
    const ids = Object.keys(ITEMS);

    it("every item has a name, a valid type, a positive price and a bonuses object", () => {
      for (const id of ids) {
        const item = ITEMS[id];
        expect(typeof item.name).withContext(id).toBe("string");
        expect(["weapon", "shield", "item"]).withContext(id).toContain(item.type);
        expect(item.price).withContext(id).toBeGreaterThan(0);
        expect(typeof item.bonuses).withContext(id).toBe("object");
      }
    });

    it("weapons give attack and shields give defense", () => {
      for (const id of ids) {
        const item = ITEMS[id];
        if (item.type === "weapon") expect(item.bonuses.attack).withContext(id).toBeGreaterThan(0);
        if (item.type === "shield") expect(item.bonuses.defense).withContext(id).toBeGreaterThan(0);
      }
    });
  });

  describe("isEquippable", () => {
    it("is true for weapons and shields", () => {
      expect(isEquippable("sword")).toBe(true);
      expect(isEquippable("woodenShield")).toBe(true);
    });

    it("is false for consumable items", () => {
      expect(isEquippable("healthPotion")).toBe(false);
      expect(isEquippable("bomb")).toBe(false);
    });
  });

  describe("Inventory", () => {
    it("starts empty", () => {
      expect(Inventory.count("sword")).toBe(0);
      expect(Inventory.list()).toEqual([]);
    });

    it("add() adds one by default", () => {
      Inventory.add("sword");
      expect(Inventory.count("sword")).toBe(1);
    });

    it("add() stacks counts", () => {
      Inventory.add("healthPotion", 2);
      Inventory.add("healthPotion", 3);
      expect(Inventory.count("healthPotion")).toBe(5);
    });

    it("add() throws on an unknown item id", () => {
      expect(() => Inventory.add("notARealItem")).toThrowError(/unknown item id/);
    });

    it("remove() takes items away and returns true", () => {
      Inventory.add("bomb", 3);
      expect(Inventory.remove("bomb", 2)).toBe(true);
      expect(Inventory.count("bomb")).toBe(1);
    });

    it("remove() returns false and changes nothing if there aren't enough", () => {
      Inventory.add("bomb", 1);
      expect(Inventory.remove("bomb", 2)).toBe(false);
      expect(Inventory.count("bomb")).toBe(1);
    });

    it("remove() of an item you don't own returns false", () => {
      expect(Inventory.remove("sword")).toBe(false);
    });

    it("removing the last one deletes the entry, so it no longer lists", () => {
      Inventory.add("sword");
      Inventory.remove("sword");
      expect(Inventory.list()).toEqual([]);
      expect("sword" in Inventory.contents).toBe(false);
    });

    it("list() with no type returns every owned id", () => {
      Inventory.add("sword");
      Inventory.add("woodenShield");
      Inventory.add("bomb");
      expect(Inventory.list().sort()).toEqual(["bomb", "sword", "woodenShield"]);
    });

    it("list(type) filters by type", () => {
      Inventory.add("sword");
      Inventory.add("axe");
      Inventory.add("woodenShield");
      expect(Inventory.list("weapon").sort()).toEqual(["axe", "sword"]);
      expect(Inventory.list("shield")).toEqual(["woodenShield"]);
      expect(Inventory.list("item")).toEqual([]);
    });
  });

  describe("MAGE_BASE_STATS", () => {
    it("has every stat for every mage", () => {
      for (const mage of ["fire", "ice", "mind"]) {
        for (const stat of ["maxHp", "maxMana", "attack", "defense", "speed"]) {
          expect(MAGE_BASE_STATS[mage][stat]).withContext(mage + "." + stat).toBeGreaterThan(0);
        }
      }
    });
  });

  describe("PlayerStats", () => {
    it("get() returns the mage's base stat with nothing equipped", () => {
      PlayerStats.mage = "ice";
      expect(PlayerStats.get("attack")).toBe(MAGE_BASE_STATS.ice.attack);
      expect(PlayerStats.get("speed")).toBe(MAGE_BASE_STATS.ice.speed);
    });

    it("get() returns 0 for a stat nobody has", () => {
      expect(PlayerStats.get("luck")).toBe(0);
    });

    it("equip() refuses an item you don't own", () => {
      expect(PlayerStats.equip("sword")).toBe(false);
      expect(PlayerStats.equipment.weapon).toBeNull();
    });

    it("equip() refuses consumables", () => {
      Inventory.add("healthPotion");
      expect(PlayerStats.equip("healthPotion")).toBe(false);
    });

    it("equip() refuses unknown ids", () => {
      expect(PlayerStats.equip("laserSword")).toBe(false);
    });

    it("equip() puts an owned weapon in the weapon slot", () => {
      Inventory.add("hammer");
      expect(PlayerStats.equip("hammer")).toBe(true);
      expect(PlayerStats.equipment.weapon).toBe("hammer");
    });

    it("equip() puts an owned shield in the shield slot", () => {
      Inventory.add("frozenShield");
      expect(PlayerStats.equip("frozenShield")).toBe(true);
      expect(PlayerStats.equipment.shield).toBe("frozenShield");
    });

    it("equipping a new weapon replaces the old one", () => {
      Inventory.add("sword");
      Inventory.add("dagger");
      PlayerStats.equip("sword");
      PlayerStats.equip("dagger");
      expect(PlayerStats.equipment.weapon).toBe("dagger");
    });

    it("get() adds weapon and shield bonuses to the base stat", () => {
      PlayerStats.mage = "fire";
      Inventory.add("hammer");        // attack +6
      Inventory.add("frozenShield");  // defense +5
      PlayerStats.equip("hammer");
      PlayerStats.equip("frozenShield");
      expect(PlayerStats.get("attack")).toBe(MAGE_BASE_STATS.fire.attack + 6);
      expect(PlayerStats.get("defense")).toBe(MAGE_BASE_STATS.fire.defense + 5);
    });

    it("unequip() removes the bonus", () => {
      Inventory.add("hammer");
      PlayerStats.equip("hammer");
      PlayerStats.unequip("weapon");
      expect(PlayerStats.equipment.weapon).toBeNull();
      expect(PlayerStats.get("attack")).toBe(MAGE_BASE_STATS.fire.attack);
    });
  });
});
