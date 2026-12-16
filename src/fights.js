// fights.js
// Fight types, enemy pools, and generators.
// Depends on rng.js (load it first), SlimeMound.js (for the Slime Mound boss fight)
// and DeathBoss.js (for the final boss fight).

// weight = how common the fight is (relative, doesn't need to sum to 100)
// small / big = how many of each enemy size spawn
const FIGHT_TYPES = {
    superEasy: { weight: 5, small: 1, big: 0, gold: [10, 20] }, // modified weights for presentation
    easy: { weight: 55, small: 2, big: 0, gold: [20, 30] },
    medium: { weight: 50, small: 3, big: 0, gold: [30, 45] },
    mediumHard: { weight: 2, small: 0, big: 1, gold: [40, 55] },
    hard: { weight: 1, small: 2, big: 1, gold: [50, 65] },
    brutal: { weight: 3, small: 2, big: 2, gold: [100, 100] },
};

const ENEMY_POOLS = {
    small: ["slime", "pig", "rat", "ice-cube", "skeleton", "bee-swarm"],
    big: ["medium-slime", "block-slime"],
};

// Builds the weighted table for picking a fight type
function buildFightTable() {
    const names = Object.keys(FIGHT_TYPES);
    const table = [];
    for (let i = 0; i < names.length; i++) {
        table.push({ item: names[i], weight: FIGHT_TYPES[names[i]].weight });
    }
    return table;
}

const FIGHT_TABLE = buildFightTable();

// Picks a fight type and builds its list of enemies
function generateFight(rng) {
    const fightType = rng.enemies.weighted(FIGHT_TABLE);
    const def = FIGHT_TYPES[fightType];

    const enemies = [];
    for (let i = 0; i < def.big; i++) {
        enemies.push({ size: "big", type: rng.enemies.pick(ENEMY_POOLS.big) });
    }
    for (let i = 0; i < def.small; i++) {
        enemies.push({ size: "small", type: rng.enemies.pick(ENEMY_POOLS.small) });
    }

    return { fightType: fightType, enemies: enemies, gold: def.gold };
}

// Use this instead of generateFight(rng) when starting a battle.
// fightNumber = which fight this is (1 for the first fight of the run).
// Returns a boss fight on its fight number, otherwise a normal random fight.
function generateFightForNumber(rng, fightNumber) {
    if (fightNumber === SLIME_MOUND_FIGHT_NUMBER) {
        return generateSlimeMoundFight();
    }
    if (fightNumber === DEATH_FIGHT_NUMBER) {
        return generateDeathFight();
    }
    return generateFight(rng);
}

// Turns a fight into battle units. Use this instead of createEnemiesForFight(fight).
function createEnemiesForAnyFight(fight) {
    if (fight.fightType === "slimeMound") {
        return createSlimeMoundEnemies();
    }
    if (fight.fightType === "death") {
        return createDeathEnemies();
    }
    return createEnemiesForFight(fight);
}

function rollGold(rng, fight) {
    return rng.rewards.int(fight.gold[0], fight.gold[1]);
}
