describe("Shop", () => {
  describe("SHOP_ITEM_POOL data", () => {
    it("every shop item exists in ITEMS with the same type", () => {
      for (const entry of SHOP_ITEM_POOL) {
        expect(ITEMS[entry.id]).withContext(entry.id).toBeDefined();
        expect(entry.type).withContext(entry.id).toBe(ITEMS[entry.id].type);
      }
    });

    it("has no duplicate ids", () => {
      const ids = SHOP_ITEM_POOL.map(e => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe("random helpers", () => {
    it("shopRandInt stays in [0, max)", () => {
      for (let i = 0; i < 100; i++) {
        const n = shopRandInt(6);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThan(6);
      }
    });

    it("shopRandInt falls back safely if the rng returns something out of range", () => {
      spyOn(window, "shopRandom").and.returnValue(1.5);
      const n = shopRandInt(4);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(4);
    });

    it("shopTakeRandom removes and returns one entry", () => {
      const list = ["a", "b", "c"];
      const taken = shopTakeRandom(list);
      expect(["a", "b", "c"]).toContain(taken);
      expect(list.length).toBe(2);
      expect(list).not.toContain(taken);
    });

    it("shopTakeRandom returns null for an empty list", () => {
      expect(shopTakeRandom([])).toBeNull();
    });
  });

  describe("buildSpellPool", () => {
    it("only offers the current mage's priced spells, sorted by tier", () => {
      PlayerStats.mage = "mind";
      const pool = buildSpellPool();
      const all = pool.weak.concat(pool.strong, pool.rare);
      for (const entry of all) {
        expect(MIND_SPELLS[entry.id]).withContext(entry.id).toBeDefined();
        expect(entry.price).withContext(entry.id).toBe(MIND_SPELLS[entry.id].price);
        expect(entry.type).toBe("spell");
        expect(entry.sold).toBe(false);
      }
      expect(all.map(e => e.id)).not.toContain("MindBlast");   // starting spell, no price
      expect(pool.rare.map(e => e.id)).toEqual(["Mind"]);
      expect(pool.strong.every(e => MIND_SPELLS[e.id].tier === "strong")).toBe(true);
    });

    it("leaves out spells you already know", () => {
      PlayerStats.mage = "mind";
      PlayerSpells.learn("Syphon");
      const ids = buildSpellPool().weak.map(e => e.id);
      expect(ids).not.toContain("Syphon");
      expect(ids).toContain("WeakBlast");
    });
  });

  describe("rollShopStock", () => {
    beforeEach(() => {
      PlayerStats.mage = "fire";
      PlayerSpells.reset("fire");
    });

    it("fills all 6 slots: a weak spell, a strong spell, then items", () => {
      rollShopStock();
      expect(shopStock.length).toBe(SHOP_ITEM_COUNT);
      expect(shopStock[0].type).toBe("spell");
      expect(FIRE_SPELLS[shopStock[0].id].tier).toBe("weak");
      expect(shopStock[1].type).toBe("spell");
      expect(FIRE_SPELLS[shopStock[1].id].tier).toBe("strong");
      for (const entry of shopStock.slice(2)) {
        expect(entry.type).not.toBe("spell");
      }
    });

    it("never lists the same thing twice", () => {
      for (let i = 0; i < 20; i++) {
        rollShopStock();
        const ids = shopStock.map(e => e.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
    });

    it("everything starts unsold", () => {
      rollShopStock();
      expect(shopStock.every(e => e.sold === false)).toBe(true);
    });

    it("doesn't change SHOP_ITEM_POOL itself", () => {
      const before = JSON.stringify(SHOP_ITEM_POOL);
      rollShopStock();
      shopStock.forEach(e => { e.sold = true; });
      expect(JSON.stringify(SHOP_ITEM_POOL)).toBe(before);
    });

    it("never offers an item already bought this run", () => {
      for (const entry of SHOP_ITEM_POOL) shopPurchased[entry.id] = true;
      delete shopPurchased.sword;
      rollShopStock();
      const items = shopStock.filter(e => e.type !== "spell").map(e => e.id);
      expect(items).toEqual(["sword"]);
    });

    it("adds a rare spell when the rare roll hits", () => {
      PlayerStats.mage = "mind";
      PlayerSpells.reset("mind");
      spyOn(window, "shopRandom").and.returnValue(0);
      rollShopStock();
      expect(shopStock.map(e => e.id)).toContain("Mind");
      expect(shopStock.length).toBe(SHOP_ITEM_COUNT);
    });

    it("skips the rare spell when the rare roll misses", () => {
      PlayerStats.mage = "mind";
      PlayerSpells.reset("mind");
      spyOn(window, "shopRandom").and.returnValue(0.99);
      rollShopStock();
      expect(shopStock.map(e => e.id)).not.toContain("Mind");
    });

    it("resets the shop screen to the main menu", () => {
      shopState = { mode: "equipList", equipPage: 3, equipType: "shield" };
      rollShopStock();
      expect(shopState).toEqual({ mode: "menu", equipPage: 0, equipType: "weapon" });
    });
  });

  it("resetShopProgress forgets purchases and the stock", () => {
    shopPurchased.sword = true;
    shopStock = [];
    resetShopProgress();
    expect(shopPurchased).toEqual({});
    expect(shopStock).toBeNull();
  });

  describe("buying", () => {
    beforeEach(() => {
      shopStock = [
        { id: "sword", name: "Sword", price: 50, type: "weapon", sold: false },
        { id: "Burn", name: "Burn", price: 100, type: "spell", sold: false },
        { id: "fakeThing", name: "Fake", price: 10, type: "item", sold: false }
      ];
    });

    function buy(i) {
      shopState.mode = "buy:" + i;
      processShopAction();
    }

    it("buying an item takes the gold and puts it in the inventory", () => {
      Gold.add(80);
      buy(0);
      expect(Gold.get()).toBe(30);
      expect(Inventory.count("sword")).toBe(1);
      expect(shopStock[0].sold).toBe(true);
      expect(shopPurchased.sword).toBe(true);
      expect(shopMessage).toBe("Purchased Sword!");
      expect(shopState.mode).toBe("menu");
    });

    it("can't buy without enough gold", () => {
      Gold.add(10);
      buy(0);
      expect(Gold.get()).toBe(10);
      expect(Inventory.count("sword")).toBe(0);
      expect(shopStock[0].sold).toBe(false);
      expect(shopMessage).toBe("Not enough gold!");
    });

    it("can't buy something twice", () => {
      Gold.add(200);
      buy(0);
      buy(0);
      expect(Gold.get()).toBe(150);
      expect(Inventory.count("sword")).toBe(1);
      expect(shopMessage).toBe("Already sold!");
      expect(shopState.mode).toBe("buying");
    });

    it("buying a spell learns it instead of adding it to the inventory", () => {
      Gold.add(100);
      buy(1);
      expect(PlayerSpells.known).toContain("Burn");
      expect(Inventory.list()).toEqual([]);
      expect(shopMessage).toBe("Learned Burn!");
    });

    it("an id that isn't in ITEMS costs no gold", () => {
      Gold.add(100);
      buy(2);
      expect(Gold.get()).toBe(100);
      expect(shopMessage).toContain("Unknown item id");
    });

    it("an empty slot just goes back to buying", () => {
      buy(9);
      expect(shopState.mode).toBe("buying");
    });
  });

  describe("equipping", () => {
    it("pick: opens the equip list for that type", () => {
      shopState.mode = "pick:shield";
      processShopAction();
      expect(shopState).toEqual(jasmine.objectContaining({ mode: "equipList", equipType: "shield", equipPage: 0 }));
    });

    it("equip: equips the item in that row", () => {
      Inventory.add("hammer");
      shopState.equipType = "weapon";
      shopState.mode = "equip:0";
      processShopAction();
      expect(PlayerStats.equipment.weapon).toBe("hammer");
      expect(shopState.mode).toBe("equipList");
    });

    it("equip: on an empty row shows a message", () => {
      shopState.equipType = "weapon";
      shopState.mode = "equip:0";
      processShopAction();
      expect(shopMessage).toBe("Couldn't equip that!");
    });

    it("equip: on the spell list toggles the spell", () => {
      PlayerSpells.learn("Fireball");
      PlayerSpells.learn("Burn");
      shopState.equipType = "spell";
      shopState.mode = "equip:1";
      processShopAction();
      expect(PlayerSpells.equipped).toEqual(["Fireball"]);
    });

    it("equipNext / equipPrev change the page", () => {
      shopState.mode = "equipNext";
      processShopAction();
      expect(shopState.equipPage).toBe(1);
      shopState.mode = "equipPrev";
      processShopAction();
      expect(shopState.equipPage).toBe(0);
    });
  });

  describe("equip list helpers", () => {
    it("getEquipList lists only owned items of that type", () => {
      Inventory.add("sword");
      Inventory.add("woodenShield");
      Inventory.add("bomb");
      expect(getEquipList("weapon")).toEqual(["sword"]);
      expect(getEquipList("shield")).toEqual(["woodenShield"]);
    });

    it("getEquipList('spell') is a copy of the known spells", () => {
      PlayerSpells.learn("Fireball");
      const list = getEquipList("spell");
      expect(list).toEqual(["Fireball"]);
      list.push("junk");
      expect(PlayerSpells.known).toEqual(["Fireball"]);
    });

    it("equipPageCount is at least 1 and fits EQUIP_PER_PAGE rows per page", () => {
      expect(equipPageCount("weapon")).toBe(1);
      for (const id of Object.keys(ITEMS)) if (ITEMS[id].type === "weapon") Inventory.add(id);
      const weapons = getEquipList("weapon").length;
      expect(equipPageCount("weapon")).toBe(Math.ceil(weapons / EQUIP_PER_PAGE));
    });

    it("equippedName shows the item's name or 'none'", () => {
      expect(equippedName("weapon")).toBe("none");
      Inventory.add("sword");
      PlayerStats.equip("sword");
      expect(equippedName("weapon")).toBe("Sword");
    });

    it("bonusText formats each bonus", () => {
      expect(bonusText("hammer")).toBe("attack +6");
      expect(bonusText("strangeOrb")).toBe("damage +100   heal +200");
      expect(bonusText("healthPotion")).toBe("");
    });

    it("equipEntryDetail shows costs, cooldown and extra turn for spells", () => {
      PlayerStats.mage = "mind";
      expect(equipEntryDetail("spell", "PowerOfTheMind")).toBe("20 MP   0 HP   CD 3   +1 turn");
      expect(equipEntryDetail("spell", "MindBlast")).toBe("5 MP   0 HP");
    });

    it("equipEntryDetail shows bonuses for items", () => {
      expect(equipEntryDetail("weapon", "sword")).toBe("attack +3");
    });

    it("equipEntryName works for spells and items", () => {
      expect(equipEntryName("spell", "Fireball")).toBe("Fireball");
      expect(equipEntryName("shield", "garbageCanLid")).toBe("Garbage Can Lid");
    });

    it("isEntryEquipped checks the right place for spells and items", () => {
      PlayerSpells.learn("Fireball");
      Inventory.add("axe");
      PlayerStats.equip("axe");
      expect(isEntryEquipped("spell", "Fireball")).toBe(true);
      expect(isEntryEquipped("weapon", "axe")).toBe(true);
      expect(isEntryEquipped("weapon", "sword")).toBe(false);
    });
  });

  describe("known bugs", () => {
    xit("BUG: shop prices should match ITEMS (Wooden Shield is 60 in the shop but 30 in Items.js)", () => {
      for (const entry of SHOP_ITEM_POOL) {
        expect(entry.price).withContext(entry.id).toBe(ITEMS[entry.id].price);
      }
    });
  });
});
