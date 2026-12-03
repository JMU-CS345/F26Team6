// SlimeMound.js — First boss: The Slime Mound
//
// Flow:  Slime Mound (full)  --half hp-->  2x Slime Blob (medium)
//        Slime Blob          --half hp-->  2x Slimelet (small)
//        Slimelets die normally. When every Slimelet is dead, checkBattleOver()
//        in TurnSystem.js sees no living enemies and the battle ends.
//
// Depends on TurnSystem.js (battle), HealthSystem.js (player, damage, heal, isDead),
// StatusEffects.js (applyStatus). Load it after those in index.html.

// Which fight the boss shows up on (shops are at 6/12/18, so the player gets
// 3 shop visits and 2 more fights to try out new gear before the boss).
const SLIME_MOUND_FIGHT_NUMBER = 10;

// Gold for beating the boss (rollGold reads this like any other fight)
const SLIME_MOUND_GOLD = [60, 80];

// Each tier is weaker than the one before it. Tune numbers here.
const SLIME_BOSS_TIERS = {
    mound: {
        name: "Slime Mound",
        maxHp: 240,          // splits at 120
        speed: 4,
        actionsPerRound: 2,  // the full mound acts twice per round
        goopDamage: 15,
        goopPoisonTurns: 3,  // how many turns of Poison Goop applies
        canRegrow: true,     // only the full mound can heal
        regrowAmount: 10,
        slamDamage: 25,      // Body Slam, the hit after Swell
        splitsInto: "medium",
        sprite: "small_slime_enemy",
        scale: 2.2
    },
    medium: {
        name: "Slime Blob",
        maxHp: 90,           // splits at 45
        speed: 6,
        actionsPerRound: 1,
        goopDamage: 10,
        goopPoisonTurns: 2,
        canRegrow: false,
        regrowAmount: 0,
        betrayalDamage: 12,  // Betrayal: throws a Slimelet at the player
        slashDamage: 12,     // Slash: runs up and slashes the player
        splitsInto: "small",
        sprite: "small_slime_enemy",
        scale: 1.4
    },
    small: {
        name: "Slimelet",
        maxHp: 35,           // no split, just dies
        speed: 8,
        actionsPerRound: 1,
        goopDamage: 5,
        goopPoisonTurns: 0,  // babies don't poison
        canRegrow: false,
        regrowAmount: 0,
        machineGunShots: 60,  // Machine Gun: slime balls per attack (slow, then fast)
        machineGunDamage: 0.5, // damage per slime ball
        splitsInto: null,
        sprite: "small_slime_enemy",
        scale: 0.8
    }
};

// Mound uses Regrowth when below this fraction of max HP
// (it splits at 0.5, so this is the window where healing matters).
const SLIME_REGROW_THRESHOLD = 0.75;

// Letters for naming copies ("Slime Blob A", "Slime Blob B", ...)
const SLIME_NAME_LETTERS = "ABCDEFGH";
let slimeNameCounters = { mound: 0, medium: 0, small: 0 };

// ---------- Creating the fight ----------

// The fight object, same shape generateFight() returns
function generateSlimeMoundFight() {
    return { fightType: "slimeMound", enemies: [], gold: SLIME_MOUND_GOLD };
}

// Use this instead of createEnemiesForFight(fight) when fight.fightType === "slimeMound"
function createSlimeMoundEnemies() {
    slimeNameCounters = { mound: 0, medium: 0, small: 0 };
    const mound = createSlimeBossUnit("mound");
    mound.name = SLIME_BOSS_TIERS.mound.name; // no letter on the big one
    return [mound];
}

function createSlimeBossUnit(tierKey) {
    const tier = SLIME_BOSS_TIERS[tierKey];
    const letter = SLIME_NAME_LETTERS[slimeNameCounters[tierKey] % SLIME_NAME_LETTERS.length];
    slimeNameCounters[tierKey]++;

    return {
        name: tier.name + " " + letter,
        hp: tier.maxHp,
        maxHp: tier.maxHp,
        speed: tier.speed,
        actionsPerRound: tier.actionsPerRound,
        sprite: tier.sprite,
        scale: tier.scale,
        size: tierKey === "small" ? "small" : "big",
        type: "slime-boss-" + tierKey,
        isBoss: true,
        slimeTier: tierKey,
        hasSplit: false,
        lastAction: null,
        statuses: []
    };
}

// ---------- Turn order helper ----------

// startNewRound() adds each enemy to the turn order this many times
function getActionsPerRound(unit) {
    if (unit.actionsPerRound) {
        return unit.actionsPerRound;
    }
    return 1;
}

// ---------- Choosing and doing moves ----------

// Slime Mound move pattern (its 2 actions per round):
//   1. Swollen from last action?  -> Body Slam (the warning already happened)
//   2. Hurt and didn't just heal? -> Regrowth
//   3. Hasn't Gooped this round?  -> Goop (only once per round now)
//   4. Otherwise                  -> Swell (warning: Body Slam comes next action)
//
// Slime Blobs: Goop, Betrayal or Slash, picked at random but never the same move twice in a row.
// Slimelets:   always Machine Gun.
function slimeBossChooseAction(unit) {
    const tier = SLIME_BOSS_TIERS[unit.slimeTier];

    if (unit.slimeTier === "small") {
        unit.lastAction = "machinegun";
        return unit.lastAction;
    }

    if (unit.slimeTier === "medium") {
        const allMoves = ["betrayal", "slash"];
        const options = [];
        for (let i = 0; i < allMoves.length; i++) {
            if (allMoves[i] !== unit.lastAction) {
                options.push(allMoves[i]);
            }
        }
        unit.lastAction = getCombatStream().pick(options); // seeded, like other enemy rolls
        return unit.lastAction;
    }

    const hpRatio = unit.hp / unit.maxHp;
    if (unit.swollen) {
        unit.lastAction = "slam";
    } else if (tier.canRegrow && hpRatio < SLIME_REGROW_THRESHOLD && unit.lastAction !== "regrowth") {
        unit.lastAction = "regrowth";
    } else if (unit.goopRound !== battle.round) {
        unit.lastAction = "goop";
        unit.goopRound = battle.round;
    } else {
        unit.lastAction = "swell";
    }
    return unit.lastAction;
}

// Applies the move and returns the banner message
function slimeBossDoAction(unit, action) {
    const tier = SLIME_BOSS_TIERS[unit.slimeTier];
    if (action === "regrowth") {
        return slimeRegrowth(unit, tier);
    }
    if (action === "swell") {
        return slimeSwell(unit);
    }
    if (action === "slam") {
        return slimeBodySlam(unit);
    }
    if (action === "betrayal") {
        return slimeBetrayal(unit, tier);
    }
    if (action === "slash") {
        return slimeSlash(unit, tier);
    }
    if (action === "machinegun") {
        return slimeMachineGun(unit, tier);
    }
    return slimeGoop(unit, tier);
}

// ---------- Mound moves: Swell -> Body Slam ----------

// Does nothing except warn the player; Body Slam comes on the Mound's next action
function slimeSwell(unit) {
    unit.swollen = true;
    unit.swellStart = millis(); // drawEnemies inflates the sprite from this moment
    return unit.name + " is swelling up! Something big is coming...";
}

// Big hit. No special Block handling yet (to be added later).
function slimeBodySlam(unit) {
    unit.swollen = false;
    const amount = SLIME_BOSS_TIERS[unit.slimeTier].slamDamage;
    damage(player, amount);
    return unit.name + " uses Body Slam for " + amount + " damage!";
}

// ---------- Blob moves: Betrayal and Slash ----------

// Grabs a Slimelet and hurls it at the player
function slimeBetrayal(unit, tier) {
    damage(player, tier.betrayalDamage);
    return unit.name + " uses Betrayal! It hurls a Slimelet at you for " + tier.betrayalDamage + " damage!";
}

// Runs up to the player and slashes
function slimeSlash(unit, tier) {
    damage(player, tier.slashDamage);
    return unit.name + " uses Slash for " + tier.slashDamage + " damage!";
}

// ---------- Slimelet move: Machine Gun ----------

// The animation calls slimeMachineGunPellet() as each slime ball hits,
// then this once at the end for the banner message (it deals no damage itself).
function slimeMachineGun(unit, tier) {
    const total = tier.machineGunShots * tier.machineGunDamage;
    return unit.name + " uses Slime Blast! " + tier.machineGunShots + " slime balls hit you for " + total + " damage!";
}

function slimeMachineGunPellet(unit) {
    damage(player, SLIME_BOSS_TIERS[unit.slimeTier].machineGunDamage);
}

// ---------- Attacks ----------

function slimeGoop(unit, tier) {
    // Block works against the boss like any other enemy attack
    let amount = tier.goopDamage;
    if (player.isBlocking) {
        amount = Math.floor(amount / 2);
    }
    damage(player, amount);

    let message = unit.name + " uses Goop for " + amount + " damage!";
    if (tier.goopPoisonTurns > 0) {
        // Reapplying just refreshes the duration (applyStatus doesn't stack)
        applyStatus(player, "poison", tier.goopPoisonTurns);
        message += " You are poisoned!";
    }
    return message;
}

function slimeRegrowth(unit, tier) {
    // Heals all living enemies (the mound is alone while it's alive, so in practice itself)
    for (let i = 0; i < battle.enemies.length; i++) {
        if (!isDead(battle.enemies[i])) {
            heal(battle.enemies[i], tier.regrowAmount);
        }
    }
    return unit.name + " uses Regrowth! All enemies heal " + tier.regrowAmount + " HP.";
}

// ---------- Splitting ----------

// Splits every slime at or below half HP (including ones knocked to 0 in one hit).
// Returns a banner message, or "" if nothing split.
// TurnSystem.js calls this before checking for victory, so a dead Mound splits
// instead of ending the battle.
function slimeBossCheckAllSplits() {
    const messages = [];
    for (let i = 0; i < battle.enemies.length; i++) {
        const unit = battle.enemies[i];
        if (!unit.slimeTier || unit.hasSplit) {
            continue;
        }
        const tier = SLIME_BOSS_TIERS[unit.slimeTier];
        if (tier.splitsInto !== null && unit.hp <= unit.maxHp / 2) {
            messages.push(slimeBossSplit(i));
            i++; // skip past the 2nd new child (new slimes are at full HP anyway)
        }
    }
    return messages.join(" ");
}

function slimeBossSplit(index) {
    const parent = battle.enemies[index];
    const childTier = SLIME_BOSS_TIERS[parent.slimeTier].splitsInto;
    parent.hasSplit = true;

    const childA = createSlimeBossUnit(childTier);
    const childB = createSlimeBossUnit(childTier);

    // Replace the parent with the two children in the same spot.
    // New slimes join the turn order next round.
    battle.enemies.splice(index, 1, childA, childB);

    return parent.name + " splits into 2 " + SLIME_BOSS_TIERS[childTier].name + "s!";
}