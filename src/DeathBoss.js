// DeathBoss.js — Final boss: Death
//
// Death fights alone. Four scythes orbit him at all times (drawn by DeathBossAnimations.js).
//
// PHASE 1 (above half HP):
//   Soul Reap  - the 4 scythes fly at the player: high damage + Bleed
//   Soul Blast - a huge swarm of white ghosts flies at the player
//
// PHASE 2 (at half HP he shrouds himself in dark mist and comes out glowing).
// Soul Reap and Soul Blast are gone. He only uses:
//   Soul Beam  - the screen goes dark, a red portal opens where he stood and shoots a
//                3 second beam of green and white souls at the player: damage over time
//   Lights Out - one-turn windup (like the Mound's Swell), then the screen goes black,
//                red slashes cut a white silhouette of the player: huge damage + Bleed
//
// When he dies he bursts into the same souls Soul Blast uses, floating upward.
//
// Depends on TurnSystem.js (battle, getCombatStream), HealthSystem.js (player, damage, isDead),
// StatusEffects.js (applyStatus). Load it after those, next to SlimeMound.js in index.html.

// Which fight Death shows up on (shops are at 6/12/18, the Slime Mound is fight 10).
const DEATH_FIGHT_NUMBER = 40;

// Gold for beating him (rollGold reads this like any other fight)
const DEATH_GOLD = [150, 200];

// Tune numbers here.
const DEATH_STATS = {
    name: "Death",
    maxHp: 450,
    speed: 7,
    actionsPerRound: 1,
    sprite: "death_boss",
    scale: 2.4,
    enrageFraction: 0.5,        // glows red and unlocks Lights Out at or below this much HP

    scytheCount: 4,
    reapDamagePerScythe: 10,    // Soul Reap: 4 scythes x 10 = 40 total
    reapBleedTurns: 3,

    ghostCount: 30,             // Soul Blast: ghosts in the swarm
    ghostDamage: 1,             // damage per ghost (30 total)

    beamTicks: 12,              // Soul Beam (phase 2): how many times the 3 second beam hits
    beamDamagePerTick: 6,       // damage per hit (12x6)

    lightsOutDamage: 70,        // the big one
    lightsOutBleedTurns: 4
};

// ---------- Creating the fight ----------

// The fight object, same shape generateFight() returns
function generateDeathFight() {
    return { fightType: "death", enemies: [], gold: DEATH_GOLD };
}

// Use this instead of createEnemiesForFight(fight) when fight.fightType === "death"
function createDeathEnemies() {
    return [createDeathBossUnit()];
}

function createDeathBossUnit() {
    const scytheAway = [];
    for (let i = 0; i < DEATH_STATS.scytheCount; i++) {
        scytheAway.push(false); // true while an animation is flying that scythe around
    }

    return {
        name: DEATH_STATS.name,
        hp: DEATH_STATS.maxHp,
        maxHp: DEATH_STATS.maxHp,
        speed: DEATH_STATS.speed,
        actionsPerRound: DEATH_STATS.actionsPerRound,
        sprite: DEATH_STATS.sprite,
        scale: DEATH_STATS.scale,
        size: "big",
        type: "death-boss",
        isBoss: true,
        lastAction: null,
        charging: false,          // true between Lights Out's windup and the attack itself
        chargeStart: 0,
        enrageAnnounced: false,
        transformStarted: false,  // the half-HP mist animation has been triggered
        transformed: false,       // true once he's the glowing version (set mid-animation)
        flareStart: -10000,
        burstStarted: false,
        scytheAway: scytheAway,
        orbitAngle: 0,
        orbitSpeedMul: 1,
        damageDealt: 0,           // tally for the banner of multi-hit moves
        ghostsHit: 0,
        beamHits: 0,
        statuses: []
    };
}

// Is the current battle the Death fight? The battle screen uses this to swap in the cathedral background.
function isDeathFight() {
    for (let i = 0; i < battleEnemies.length; i++) {
        if (battleEnemies[i].type === "death-boss") return true;
    }
    return false;
}

// ---------- Enrage ----------

// At or below half HP (and still alive): Lights Out is unlocked.
// (The glowing look comes from unit.transformed, set by the transformation animation.)
function deathIsEnraged(unit) {
    return unit.type === "death-boss" && unit.hp > 0 && unit.hp <= unit.maxHp * DEATH_STATS.enrageFraction;
}

// ---------- Choosing and doing moves ----------

// Death move pattern (1 action per round):
//   1. Charging from last action?  -> Lights Out (the warning already happened)
//   2. Phase 1 (above half HP): random from Soul Reap / Soul Blast.
//   3. Phase 2 (at or below half HP): ONLY Soul Beam or "windup" (the Lights Out warning).
//      Windup can't follow a Lights Out. Never the same move twice in a row, so phase 2
//      goes: windup -> Lights Out -> Soul Beam -> windup -> ...
//      (To make it less predictable, let "beam" repeat by skipping it in the filter below.)
function deathChooseAction(unit) {
    if (unit.charging) {
        unit.lastAction = "lightsout";
        return unit.lastAction;
    }

    let moves;
    if (deathIsEnraged(unit)) {
        moves = ["beam"];
        if (unit.lastAction !== "lightsout") {
            moves.push("windup");
        }
    } else {
        moves = ["reap", "blast"];
    }

    const options = [];
    for (let i = 0; i < moves.length; i++) {
        if (moves[i] !== unit.lastAction) {
            options.push(moves[i]);
        }
    }
    unit.lastAction = getCombatStream().pick(options); // seeded, like other enemy rolls
    return unit.lastAction;
}

// Applies the move and returns the banner message
function deathDoAction(unit, action) {
    let message;
    if (action === "reap") {
        message = deathSoulReap(unit);
    } else if (action === "blast") {
        message = deathSoulBlast(unit);
    } else if (action === "beam") {
        message = deathSoulBeam(unit);
    } else if (action === "windup") {
        message = deathLightsOutWindup(unit);
    } else {
        message = deathLightsOut(unit);
    }

    return message;
}

// ---------- Damage helpers ----------

// Hurts the player and adds what was really lost to the unit's tally
// (so the banner is right even with Bruise, Block and so on)
function deathHitPlayer(unit, amount) {
    const before = player.hp;
    damage(player, amount);
    unit.damageDealt += before - player.hp;
}

// The animations call this when a multi-hit move starts
function deathResetTally(unit) {
    unit.damageDealt = 0;
    unit.ghostsHit = 0;
    unit.beamHits = 0;
}

// ---------- Soul Reap ----------

// The animation calls deathReapHit() as each scythe lands,
// then this once at the end (bleed + banner; it deals no damage itself).
function deathSoulReap(unit) {
    applyStatus(player, "bleed", DEATH_STATS.reapBleedTurns);
    return unit.name + " uses Soul Reap! The scythes cut you for " + unit.damageDealt + " damage! You are bleeding!";
}

function deathReapHit(unit) {
    let amount = DEATH_STATS.reapDamagePerScythe;
    if (player.isBlocking) {
        amount = Math.floor(amount / 2); // Block works like it does against Goop
    }
    deathHitPlayer(unit, amount);
}

// ---------- Soul Blast ----------

// The animation calls deathGhostHit() as each ghost lands,
// then this once at the end for the banner (it deals no damage itself).
function deathSoulBlast(unit) {
    return unit.name + " uses Soul Blast! A swarm of souls hits you for " + unit.damageDealt + " damage!";
}

function deathGhostHit(unit) {
    unit.ghostsHit++;
    if (player.isBlocking && unit.ghostsHit % 2 === 0) {
        return; // Block stops every other ghost
    }
    deathHitPlayer(unit, DEATH_STATS.ghostDamage);
}

// ---------- Soul Beam (phase 2) ----------

// The animation calls deathBeamHit() as each pulse of the beam lands,
// then this once at the end for the banner (it deals no damage itself).
function deathSoulBeam(unit) {
    return unit.name + " uses Soul Beam! A torrent of souls tears into you for " + unit.damageDealt + " damage!";
}

function deathBeamHit(unit) {
    unit.beamHits++;
    if (player.isBlocking && unit.beamHits % 2 === 0) {
        return; // Block stops every other pulse
    }
    deathHitPlayer(unit, DEATH_STATS.beamDamagePerTick);
}

// ---------- Lights Out: windup, then the attack ----------

// Does nothing except warn the player; Lights Out comes on Death's next action
function deathLightsOutWindup(unit) {
    unit.charging = true;
    unit.chargeStart = millis(); // the screen edges darken from this moment
    return unit.name + " raises a hand... the lights are going out! Something terrible is coming...";
}

// Called by the animation at the moment of the last red slash
function deathLightsOut(unit) {
    unit.charging = false;
    deathResetTally(unit);

    let amount = DEATH_STATS.lightsOutDamage;
    if (player.isBlocking) {
        amount = Math.floor(amount / 2);
    }
    deathHitPlayer(unit, amount);
    applyStatus(player, "bleed", DEATH_STATS.lightsOutBleedTurns);
    return unit.name + " uses Lights Out! The darkness cuts you for " + unit.damageDealt + " damage! You are bleeding!";
}