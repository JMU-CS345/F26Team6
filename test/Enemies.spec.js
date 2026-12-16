describe("Enemies, enemy attacks and fights", () => {
  describe("data lines up across files", () => {
    it("every enemy in ENEMY_POOLS has a definition in ENEMIES", () => {
      for (const size of Object.keys(ENEMY_POOLS)) {
        for (const type of ENEMY_POOLS[size]) {
          expect(ENEMIES[type]).withContext(type).toBeDefined();
        }
      }
    });

    it("every enemy's attacks exist in ENEMY_ATTACKS with a positive weight", () => {
      for (const type of Object.keys(ENEMIES)) {
        expect(ENEMIES[type].attacks.length).withContext(type).toBeGreaterThan(0);
        for (const a of ENEMIES[type].attacks) {
          expect(ENEMY_ATTACKS[a.id]).withContext(type + " -> " + a.id).toBeDefined();
          expect(a.weight).withContext(type + " -> " + a.id).toBeGreaterThan(0);
        }
      }
    });

    it("every enemy has positive hp and speed", () => {
      for (const type of Object.keys(ENEMIES)) {
        expect(ENEMIES[type].maxHp).withContext(type).toBeGreaterThan(0);
        expect(ENEMIES[type].speed).withContext(type).toBeGreaterThan(0);
      }
    });

    it("every attack has a valid damage range", () => {
      for (const id of Object.keys(ENEMY_ATTACKS)) {
        const dmg = ENEMY_ATTACKS[id].damage;
        expect(dmg.length).withContext(id).toBe(2);
        expect(dmg[0]).withContext(id).toBeGreaterThanOrEqual(0);
        expect(dmg[0]).withContext(id).toBeLessThanOrEqual(dmg[1]);
      }
    });

    it("every attack's status exists and has a sane chance and duration", () => {
      for (const id of Object.keys(ENEMY_ATTACKS)) {
        const status = ENEMY_ATTACKS[id].status;
        if (status === null) continue;
        expect(STATUS_EFFECTS[status.id]).withContext(id).toBeDefined();
        expect(status.chance).withContext(id).toBeGreaterThan(0);
        expect(status.chance).withContext(id).toBeLessThanOrEqual(100);
        expect(status.turns[0]).withContext(id).toBeLessThanOrEqual(status.turns[1]);
      }
    });

    it("every attack's animation exists in ENEMY_ANIMS", () => {
      for (const id of Object.keys(ENEMY_ATTACKS)) {
        const anim = ENEMY_ATTACKS[id].animation;
        if (anim === undefined) continue;
        expect(ENEMY_ANIMS[anim]).withContext(id + " -> " + anim).toBeDefined();
      }
    });
  });

  describe("createEnemy", () => {
    it("builds a battle copy from the definition", () => {
      const rat = createEnemy("rat");
      expect(rat.name).toBe("Rat");
      expect(rat.hp).toBe(ENEMIES.rat.maxHp);
      expect(rat.maxHp).toBe(ENEMIES.rat.maxHp);
      expect(rat.speed).toBe(ENEMIES.rat.speed);
      expect(rat.statuses).toEqual([]);
      expect(rat.isPlayer).toBe(false);
    });

    it("gives each enemy its own statuses list", () => {
      const a = createEnemy("rat");
      const b = createEnemy("rat");
      a.statuses.push({ id: "burn", turnsLeft: 1 });
      expect(b.statuses).toEqual([]);
    });

    it("throws on an unknown type", () => {
      expect(() => createEnemy("dragon")).toThrowError(/dragon/);
    });
  });

  describe("createEnemiesForFight", () => {
    it("adds letters only to duplicates", () => {
      const fight = { enemies: [
        { size: "small", type: "rat" },
        { size: "small", type: "pig" },
        { size: "small", type: "rat" }
      ] };
      const names = createEnemiesForFight(fight).map(e => e.name);
      expect(names).toEqual(["Rat A", "Pig", "Rat B"]);
    });

    it("keeps each enemy's size", () => {
      const fight = { enemies: [{ size: "big", type: "block-slime" }] };
      expect(createEnemiesForFight(fight)[0].size).toBe("big");
    });

    it("returns an empty list for an empty fight", () => {
      expect(createEnemiesForFight({ enemies: [] })).toEqual([]);
    });
  });

  describe("chooseEnemyAttack", () => {
    it("picks the first attack on a low roll and the last on a high roll", () => {
      const pig = createEnemy("pig");
      expect(chooseEnemyAttack(pig, fixedStream(0))).toBe(ENEMY_ATTACKS.headbutt);
      expect(chooseEnemyAttack(pig, fixedStream(0.99))).toBe(ENEMY_ATTACKS.charge);
    });

    it("single-attack enemies always use that attack", () => {
      const slime = createEnemy("slime");
      const s = new RNGStream(4);
      for (let i = 0; i < 20; i++) {
        expect(chooseEnemyAttack(slime, s)).toBe(ENEMY_ATTACKS.roll);
      }
    });
  });

  describe("applyEnemyAttack", () => {
    beforeEach(() => {
      battleEnemies = [createEnemy("rat")];
    });

    it("damages the player within the attack's range", () => {
      const rat = battleEnemies[0];
      applyEnemyAttack(rat, ENEMY_ATTACKS.headbutt, fixedStream(0));
      expect(player.hp).toBe(200 - ENEMY_ATTACKS.headbutt.damage[0]);
    });

    it("Block halves the damage (rounded down)", () => {
      player.isBlocking = true;
      applyEnemyAttack(battleEnemies[0], ENEMY_ATTACKS.headbutt, fixedStream(0.99));   // max roll: 7
      expect(player.hp).toBe(200 - 3);
    });

    it("returns a message naming the enemy, attack and damage", () => {
      const msg = applyEnemyAttack(battleEnemies[0], ENEMY_ATTACKS.headbutt, fixedStream(0));
      expect(msg).toBe("Rat used Headbutt for 4 damage!");
    });

    it("applies the status when the chance roll succeeds", () => {
      // fixedStream(0): status roll is 1, which is <= any chance
      const msg = applyEnemyAttack(battleEnemies[0], ENEMY_ATTACKS.plagueBite, fixedStream(0));
      expect(hasStatus(player, "poison")).toBe(true);
      expect(msg).toContain("inflicted Poison");
    });

    it("doesn't apply the status when the chance roll fails", () => {
      // fixedStream(0.99): status roll is 100, above Plague Bite's 40% chance
      applyEnemyAttack(battleEnemies[0], ENEMY_ATTACKS.plagueBite, fixedStream(0.99));
      expect(hasStatus(player, "poison")).toBe(false);
    });

    it("attacks with no status never inflict one", () => {
      applyEnemyAttack(battleEnemies[0], ENEMY_ATTACKS.boneThrow, fixedStream(0));
      expect(player.statuses).toEqual([]);
    });
  });

  describe("enemyAct", () => {
    it("picks an attack and hurts the player", () => {
      battleEnemies = [createEnemy("slime")];
      const msg = enemyAct(battleEnemies[0], new RNGStream(2));
      expect(player.hp).toBeLessThan(200);
      expect(msg).toContain("Slime used roll");
    });
  });

  describe("basic attacks", () => {
    let target;

    beforeEach(() => {
      target = makeUnit({ hp: 100, maxHp: 100 });
      battleEnemies = [target];
    });

    it("getBasicAttack finds attacks by exact name", () => {
      expect(getBasicAttack("Kick")).toBe(basicAttacks[1]);
      expect(getBasicAttack("Punch")).toBeNull();
    });

    it("every basic attack has a valid damage range and accuracy", () => {
      for (const a of basicAttacks) {
        expect(a.minDmg).withContext(a.name).toBeLessThanOrEqual(a.maxDmg);
        expect(a.accuracy).withContext(a.name).toBeGreaterThan(0);
        expect(a.accuracy).withContext(a.name).toBeLessThanOrEqual(1);
      }
    });

    it("a hit deals damage in range and reports it", () => {
      rng.streams.combat = fixedStream(0);   // always hits, always min damage
      const jab = getBasicAttack("jab");
      const result = useBasicAttack(jab, target);
      expect(result).toEqual({ hit: true, amount: jab.minDmg });
      expect(target.hp).toBe(100 - jab.minDmg);
    });

    it("a miss deals no damage", () => {
      rng.streams.combat = fixedStream(0.99);   // above jab's 0.95 accuracy
      const result = useBasicAttack(getBasicAttack("jab"), target);
      expect(result).toEqual({ hit: false, amount: 0 });
      expect(target.hp).toBe(100);
    });

    it("attacking no target does nothing", () => {
      expect(useBasicAttack(getBasicAttack("jab"), null)).toEqual({ hit: false, amount: 0 });
    });
  });

  describe("fights", () => {
    it("FIGHT_TABLE has one entry per fight type with its weight", () => {
      expect(FIGHT_TABLE.length).toBe(Object.keys(FIGHT_TYPES).length);
      for (const row of FIGHT_TABLE) {
        expect(row.weight).toBe(FIGHT_TYPES[row.item].weight);
      }
    });

    it("every fight type has a valid gold range and at least one enemy", () => {
      for (const name of Object.keys(FIGHT_TYPES)) {
        const f = FIGHT_TYPES[name];
        expect(f.gold[0]).withContext(name).toBeLessThanOrEqual(f.gold[1]);
        expect(f.small + f.big).withContext(name).toBeGreaterThan(0);
      }
    });

    it("generateFight spawns the right number of each size, big ones first", () => {
      const g = new GameRNG(1);
      for (let i = 0; i < 50; i++) {
        const fight = generateFight(g);
        const def = FIGHT_TYPES[fight.fightType];
        const sizes = fight.enemies.map(e => e.size);
        expect(sizes.filter(s => s === "big").length).toBe(def.big);
        expect(sizes.filter(s => s === "small").length).toBe(def.small);
        expect(sizes.indexOf("small") === -1 || sizes.lastIndexOf("big") < sizes.indexOf("small")).toBe(true);
        expect(fight.gold).toBe(def.gold);
      }
    });

    it("generateFight only uses enemies from the right pool", () => {
      const g = new GameRNG(2);
      for (let i = 0; i < 50; i++) {
        for (const e of generateFight(g).enemies) {
          expect(ENEMY_POOLS[e.size]).toContain(e.type);
        }
      }
    });

    it("generateFight is repeatable with the same seed", () => {
      expect(generateFight(new GameRNG(77))).toEqual(generateFight(new GameRNG(77)));
    });

    it("generateFightForNumber gives the Slime Mound and Death on their fight numbers", () => {
      expect(generateFightForNumber(rng, SLIME_MOUND_FIGHT_NUMBER).fightType).toBe("slimeMound");
      expect(generateFightForNumber(rng, DEATH_FIGHT_NUMBER).fightType).toBe("death");
    });

    it("generateFightForNumber gives a normal fight on other numbers", () => {
      expect(FIGHT_TYPES[generateFightForNumber(rng, 1).fightType]).toBeDefined();
    });

    it("createEnemiesForAnyFight builds the right enemies for each kind of fight", () => {
      expect(createEnemiesForAnyFight(generateSlimeMoundFight())[0].name).toBe("Slime Mound");
      expect(createEnemiesForAnyFight(generateDeathFight())[0].type).toBe("death-boss");
      const normal = { fightType: "easy", enemies: [{ size: "small", type: "rat" }] };
      expect(createEnemiesForAnyFight(normal)[0].name).toBe("Rat");
    });

    it("rollGold stays inside the fight's range", () => {
      for (let i = 0; i < 50; i++) {
        const gold = rollGold(rng, FIGHT_TYPES.easy);
        expect(gold).toBeGreaterThanOrEqual(5);
        expect(gold).toBeLessThanOrEqual(15);
      }
    });

    it("rollGold works for boss fights too", () => {
      const gold = rollGold(rng, generateSlimeMoundFight());
      expect(gold).toBeGreaterThanOrEqual(SLIME_MOUND_GOLD[0]);
      expect(gold).toBeLessThanOrEqual(SLIME_MOUND_GOLD[1]);
    });
  });

  describe("known bugs", () => {
    xit("BUG: beating a boss should award its gold (awardFightGold returns 0 for 'slimeMound' and 'death')", () => {
      spyOn(console, "warn");
      expect(awardFightGold(rng, generateSlimeMoundFight())).toBeGreaterThanOrEqual(SLIME_MOUND_GOLD[0]);
      expect(awardFightGold(rng, generateDeathFight())).toBeGreaterThanOrEqual(DEATH_GOLD[0]);
    });
  });
});
