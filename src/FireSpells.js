// FireSpells.js: the fire mage's spellbook (data only)
//
// targets:        "one" = first living enemy, "all" = every living enemy, "none" = no enemies
// enemyStatuses:  statuses put on each enemy hit, e.g. { type: "burn", amount: 3 }
// selfStatuses:   statuses put on the player
// heal:           HP restored to the player
// cleanse:        true = remove all status effects from the player

const FIRE_SPELLS = {
    Fireball: {
        name: "Fireball",
        animation: "fireball",
        description: "A basic ball of fire. Hits one enemy.",
        mana_cost: 5,
        hp_cost: 2,
        damage: 60,
        targets: "one",
        enemyStatuses: [],
        selfStatuses: [],
        heal: 0,
        cleanse: false
    },

    Burn: {
        name: "Burn",
        animation: "burn",
        description: "Cheap low damage and sets every enemy alight with Burn 3.",
        mana_cost: 12,
        hp_cost: 3,
        damage: 10,
        targets: "all",
        enemyStatuses: [{ type: "burn", amount: 3 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "weak",
        price: 100
    },

    Blaze: {
        name: "Blaze",
        animation: "blaze",
        description: "Free. Small heal that sets you and every enemy on fire.",
        mana_cost: 0,
        hp_cost: 0,
        damage: 0,
        targets: "all",
        enemyStatuses: [{ type: "burn", amount: 3 }],
        selfStatuses: [{ type: "burn", amount: 3 }],
        heal: 15,
        cleanse: false,
        tier: "weak",
        price: 100
    },

    Flamethrower: {
        name: "Flamethrower",
        animation: "flamethrower",
        description: "Huge damage to every enemy, plus burn.",
        mana_cost: 25,
        hp_cost: 8,
        damage: 35,
        targets: "all",
        enemyStatuses: [{ type: "burn", amount: 2 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "strong",
        price: 200
    },

    FireAndIce: {
        name: "Fire and Ice",
        animation: "flice",
        description: "Low damage, denial skill.",
        mana_cost: 35,
        hp_cost: 5,
        damage: 8,
        targets: "all",
        enemyStatuses: [{ type: "burn", amount: 2 }, { type: "freeze", amount: 1 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "strong",
        price: 200
    },

    FireHeal: {
        name: "Fire Heal",
        animation: "fireheal",
        description: "Heals you and removes all status effects.",
        mana_cost: 20,
        hp_cost: 0,
        damage: 0,
        targets: "none",
        enemyStatuses: [],
        selfStatuses: [],
        heal: 50,
        cleanse: true,
        tier: "weak",
        price: 100


    },
    annihilation: {
        name: "Annihilation",
        mana_cost: 40,
        hp_cost: 40,
        damage: 200,
        targets: "all",
        enemyStatuses: [
            { type: "burn", amount: 3 },
            { type: "bruise", amount: 3 }
        ],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        animation: "annihilation",
        tier: "rare",
        price: 300
    },
};