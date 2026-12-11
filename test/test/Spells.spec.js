describe("Spells", () => {
  const BOOKS = { fire: FIRE_SPELLS, ice: ICE_SPELLS, mind: MIND_SPELLS };

  describe("spellbook data", () => {
    for (const mage of Object.keys(BOOKS)) {
      const book = BOOKS[mage];

      it(mage + ": every spell has every required field", () => {
        for (const id of Object.keys(book)) {
          const s = book[id];
          expect(typeof s.name).withContext(id).toBe("string");
          expect(s.mana_cost).withContext(id).toBeGreaterThanOrEqual(0);
          expect(s.hp_cost).withContext(id).toBeGreaterThanOrEqual(0);
          expect(s.damage).withContext(id).toBeGreaterThanOrEqual(0);
          expect(["one", "all", "none"]).withContext(id).toContain(s.targets);
          expect(Array.isArray(s.enemyStatuses)).withContext(id).toBe(true);
          expect(Array.isArray(s.selfStatuses)).withContext(id).toBe(true);
          expect(s.heal).withContext(id).toBeGreaterThanOrEqual(0);
          expect(typeof s.cleanse).withContext(id).toBe("boolean");
        }
      });

      it(mage + ": every status a spell applies exists", () => {
        for (const id of Object.keys(book)) {
          for (const st of book[id].enemyStatuses.concat(book[id].selfStatuses)) {
            expect(STATUS_EFFECTS[st.type]).withContext(id + " -> " + st.type).toBeDefined();
            expect(st.amount).withContext(id + " -> " + st.type).toBeGreaterThan(0);
          }
        }
      });

      it(mage + ": every spell's animation exists in SPELL_ANIMS", () => {
        for (const id of Object.keys(book)) {
          if (book[id].animation === undefined) continue;
          expect(SPELL_ANIMS[book[id].animation]).withContext(id + " -> " + book[id].animation).toBeDefined();
        }
      });

      it(mage + ": every spell for sale has a tier of weak, strong or rare", () => {
        for (const id of Object.keys(book)) {
          if (book[id].price === undefined) continue;
          expect(["weak", "strong", "rare"]).withContext(id).toContain(book[id].tier);
        }
      });

      it(mage + ": its starting spells exist in its spellbook", () => {
        for (const id of STARTING_SPELLS[mage]) {
          expect(book[id]).withContext(id).toBeDefined();
        }
      });
    }

    it("no mage starts with more spells than fit in the Magic box", () => {
      for (const mage of Object.keys(STARTING_SPELLS)) {
        expect(STARTING_SPELLS[mage].length).withContext(mage).toBeLessThanOrEqual(MAX_EQUIPPED_SPELLS);
      }
    });
  });

  describe("getSpellbook / getSpell", () => {
    it("returns each mage's book", () => {
      expect(getSpellbook("fire")).toBe(FIRE_SPELLS);
      expect(getSpellbook("ice")).toBe(ICE_SPELLS);
      expect(getSpellbook("mind")).toBe(MIND_SPELLS);
      expect(getSpellbook("earth")).toEqual({});
    });

    it("getSpell looks in the current mage's book only", () => {
      PlayerStats.mage = "ice";
      expect(getSpell("IceShard")).toBe(ICE_SPELLS.IceShard);
      expect(getSpell("Fireball")).toBeNull();
    });
  });

  describe("PlayerSpells", () => {
    it("learn() adds a spell and equips it while there's room", () => {
      PlayerSpells.learn("Fireball");
      expect(PlayerSpells.known).toEqual(["Fireball"]);
      expect(PlayerSpells.equipped).toEqual(["Fireball"]);
    });

    it("learn() ignores a spell you already know", () => {
      PlayerSpells.learn("Fireball");
      PlayerSpells.learn("Fireball");
      expect(PlayerSpells.known.length).toBe(1);
      expect(PlayerSpells.equipped.length).toBe(1);
    });

    it("learn() stops auto-equipping once all slots are full", () => {
      ["A", "B", "C", "D", "E"].forEach(id => PlayerSpells.learn(id));
      expect(PlayerSpells.known.length).toBe(5);
      expect(PlayerSpells.equipped).toEqual(["A", "B", "C", "D"]);
    });

    it("toggleEquip() unequips an equipped spell", () => {
      PlayerSpells.learn("A");
      PlayerSpells.learn("B");
      expect(PlayerSpells.toggleEquip("A")).toBe("");
      expect(PlayerSpells.equipped).toEqual(["B"]);
    });

    it("toggleEquip() won't unequip your last spell", () => {
      PlayerSpells.learn("A");
      expect(PlayerSpells.toggleEquip("A")).toBe("You need at least 1 spell equipped!");
      expect(PlayerSpells.equipped).toEqual(["A"]);
    });

    it("toggleEquip() equips a known spell when there's room", () => {
      PlayerSpells.learn("A");
      PlayerSpells.known.push("B");   // known but not equipped
      expect(PlayerSpells.toggleEquip("B")).toBe("");
      expect(PlayerSpells.equipped).toEqual(["A", "B"]);
    });

    it("toggleEquip() refuses a spell you don't know", () => {
      PlayerSpells.learn("A");
      expect(PlayerSpells.toggleEquip("Z")).toBe("You don't know that spell!");
    });

    it("toggleEquip() refuses when all slots are full", () => {
      ["A", "B", "C", "D", "E"].forEach(id => PlayerSpells.learn(id));
      expect(PlayerSpells.toggleEquip("E")).toBe("Spell slots full! Unequip one first.");
    });

    it("reset() gives exactly the mage's starting spells", () => {
      PlayerSpells.learn("Junk");
      PlayerSpells.reset("ice");
      expect(PlayerSpells.known).toEqual(STARTING_SPELLS.ice);
      expect(PlayerSpells.equipped).toEqual(STARTING_SPELLS.ice);
    });

    it("reset() with an unknown mage leaves no spells", () => {
      PlayerSpells.reset("earth");
      expect(PlayerSpells.known).toEqual([]);
    });

    it("getEquippedSpells() returns the equipped list", () => {
      PlayerSpells.reset("mind");
      expect(getEquippedSpells()).toBe(PlayerSpells.equipped);
    });
  });

  describe("canCastSpell", () => {
    it("is ok with enough mana and hp", () => {
      expect(canCastSpell("Fireball")).toEqual({ ok: true });
    });

    it("refuses unknown spells", () => {
      expect(canCastSpell("Nope")).toEqual({ ok: false, reason: "Unknown spell" });
    });

    it("refuses when mana is too low", () => {
      playerMana.mp = FIRE_SPELLS.Fireball.mana_cost - 1;
      expect(canCastSpell("Fireball")).toEqual({ ok: false, reason: "Not enough mana!" });
    });

    it("refuses an HP-cost spell that would kill you (hp must be MORE than the cost)", () => {
      player.hp = FIRE_SPELLS.annihilation.hp_cost;
      expect(canCastSpell("annihilation").reason).toBe("Not enough health!");
      player.hp = FIRE_SPELLS.annihilation.hp_cost + 1;
      expect(canCastSpell("annihilation").ok).toBe(true);
    });

    it("refuses a spell on cooldown", () => {
      PlayerStats.mage = "mind";
      startSpellCooldown("QuickAttack", 1);
      battle.playerTurn++;
      const check = canCastSpell("QuickAttack");
      expect(check.ok).toBe(false);
      expect(check.reason).toContain("on cooldown");
    });
  });

  describe("resolveSpell", () => {
    let a, b, c;

    beforeEach(() => {
      a = makeUnit({ name: "A", hp: 100, maxHp: 100 });
      b = makeUnit({ name: "B", hp: 100, maxHp: 100 });
      c = makeUnit({ name: "C", hp: 100, maxHp: 100 });
      battleEnemies = [a, b, c];
    });

    it("single-target spells hit only the first living enemy", () => {
      a.hp = 0;
      resolveSpell(FIRE_SPELLS.Fireball);
      expect(a.hp).toBe(0);
      expect(b.hp).toBe(100 - FIRE_SPELLS.Fireball.damage);
      expect(c.hp).toBe(100);
    });

    it("all-target spells hit every living enemy and skip dead ones", () => {
      b.hp = 0;
      resolveSpell(FIRE_SPELLS.Burn);
      expect(a.hp).toBe(90);
      expect(b.hp).toBe(0);
      expect(c.hp).toBe(90);
      expect(hasStatus(a, "burn")).toBe(true);
      expect(hasStatus(b, "burn")).toBe(false);
    });

    it("'none' spells don't touch enemies", () => {
      resolveSpell(FIRE_SPELLS.FireHeal);
      expect([a.hp, b.hp, c.hp]).toEqual([100, 100, 100]);
    });

    it("applies every enemy status the spell lists", () => {
      resolveSpell(ICE_SPELLS.ChristmasCameEarly);
      for (const e of [a, b, c]) {
        expect(hasStatus(e, "burn")).toBe(true);
        expect(hasStatus(e, "poison")).toBe(true);
        expect(hasStatus(e, "frost")).toBe(true);
      }
    });

    it("heals the player (never above max)", () => {
      player.hp = 180;
      resolveSpell(FIRE_SPELLS.FireHeal);
      expect(player.hp).toBe(200);
    });

    it("cleanse removes the player's statuses", () => {
      applyStatus(player, "poison", 3);
      resolveSpell(FIRE_SPELLS.FireHeal);
      expect(player.statuses).toEqual([]);
    });

    it("self statuses are applied to the player", () => {
      resolveSpell(FIRE_SPELLS.Blaze);
      expect(hasStatus(player, "burn")).toBe(true);
    });

    it("ends the player's turn with a message", () => {
      resolveSpell(FIRE_SPELLS.Fireball);
      expect(battle.message).toBe("You cast Fireball! 60 damage.");
      expect(battle.waitingForPlayer).toBe(false);
      expect(battle.pendingAction).toBe(advanceTurn);
    });

    it("extraTurn spells give an extra turn instead of advancing", () => {
      resolveSpell(MIND_SPELLS.QuickAttack);
      expect(battle.chain).toBe(1);
      expect(battle.pendingAction).toBe(startExtraTurn);
    });
  });

  describe("buildSpellMessage", () => {
    it("mentions damage to one enemy", () => {
      expect(buildSpellMessage(FIRE_SPELLS.Fireball, 1)).toBe("You cast Fireball! 60 damage.");
    });

    it("mentions how many enemies were hit when it's more than one", () => {
      expect(buildSpellMessage(FIRE_SPELLS.Burn, 3)).toBe("You cast Burn! 10 damage to 3 enemies.");
    });

    it("skips damage when nothing was hit", () => {
      expect(buildSpellMessage(FIRE_SPELLS.Fireball, 0)).toBe("You cast Fireball!");
    });

    it("mentions healing and cleansing", () => {
      expect(buildSpellMessage(FIRE_SPELLS.FireHeal, 0)).toBe("You cast Fire Heal! Healed 50 HP. Statuses cleared.");
    });
  });

  describe("playerCastSpell", () => {
    beforeEach(() => {
      battleEnemies = [makeUnit({ hp: 500, maxHp: 500 })];
      // Skip the animation: run its "finished" callback right away
      spyOn(window, "getAnimTargetPoints").and.returnValue([]);
      spyOn(window, "playSpellAnimation").and.callFake((type, from, to, onFinish) => onFinish());
    });

    it("pays mana and hp costs, then resolves the spell", () => {
      playerCastSpell("Fireball");
      expect(playerMana.mp).toBe(200 - FIRE_SPELLS.Fireball.mana_cost);
      expect(player.hp).toBe(200 - FIRE_SPELLS.Fireball.hp_cost);
      expect(battleEnemies[0].hp).toBe(500 - FIRE_SPELLS.Fireball.damage);
    });

    it("plays the spell's animation", () => {
      playerCastSpell("Fireball");
      expect(playSpellAnimation).toHaveBeenCalledWith("fireball", jasmine.anything(), jasmine.anything(), jasmine.any(Function));
    });

    it("returns false, shows why, and costs nothing when it can't be cast", () => {
      playerMana.mp = 0;
      expect(playerCastSpell("Fireball")).toBe(false);
      expect(spellMessage).toBe("Not enough mana!");
      expect(player.hp).toBe(200);
      expect(playSpellAnimation).not.toHaveBeenCalled();
    });

    it("starts the cooldown right away", () => {
      PlayerStats.mage = "mind";
      playerCastSpell("Disrupt");
      battle.playerTurn++;
      expect(isSpellOnCooldown("Disrupt")).toBe(true);
    });
  });
});
