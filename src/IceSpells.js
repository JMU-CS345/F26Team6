// IceSpells.js: the ice mage's spellbook (data only)
//
// Same fields as FireSpells.js:
// targets:        "one" = first living enemy, "all" = every living enemy, "none" = no enemies
// enemyStatuses:  statuses put on each enemy hit, e.g. { type: "freeze", amount: 1 }
// selfStatuses:   statuses put on the player
// heal:           HP restored to the player
// cleanse:        true = remove all status effects from the player
//
// Ice is the weak mage: lower damage than fire and no HP costs.
// Its power comes from Freeze and Frost.

const ICE_SPELLS = {
    // Starting spell (no tier/price, same as Fireball)
    IceShard: {
        name: "Ice Shard",
        animation: "iceshard",
        description: "A weak shard of ice. Hits one enemy and freezes it.",
        mana_cost: 5,
        hp_cost: 0,
        damage: 30,
        targets: "one",
        enemyStatuses: [{ type: "freeze", amount: 1 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false
    },

    FreezeHeal: {
        name: "Freeze Heal",
        animation: "freezeheal",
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

    Blizzard: {
        name: "Blizzard",
        animation: "blizzard",
        description: "Low damage, freezes every enemy.",
        mana_cost: 25,
        hp_cost: 0,
        damage: 20,
        targets: "all",
        enemyStatuses: [{ type: "freeze", amount: 1 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "strong",
        price: 200
    },

    Avalanche: {
        name: "Avalanche",
        animation: "avalanche",
        description: "High damage to every enemy, plus bruise.",
        mana_cost: 25,
        hp_cost: 0,
        damage: 30,
        targets: "all",
        enemyStatuses: [{ type: "bruise", amount: 2 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "strong",
        price: 200
    },

    SnowballFight: {
        name: "Snowball Fight",
        animation: "snowballfight",
        description: "High damage to one enemy and freezes it.",
        mana_cost: 15,
        hp_cost: 0,
        damage: 45,
        targets: "one",
        enemyStatuses: [{ type: "freeze", amount: 1 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "weak",
        price: 100
    },

    DeepFreeze: {
        name: "Deep Freeze",
        animation: "deepfreeze",
        description: "High damage to one enemy and inflicts Frost.",
        mana_cost: 30,
        hp_cost: 0,
        damage: 40,
        targets: "one",
        enemyStatuses: [{ type: "frost", amount: 2 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "strong",
        price: 200
    },

    ChristmasCameEarly: {
        name: "Christmas Came Early",
        animation: "christmas",
        description: "Every enemy gets Burn 3, Poison 3 and Frost 2.",
        mana_cost: 40,
        hp_cost: 0,
        damage: 0,
        targets: "all",
        enemyStatuses: [
            { type: "burn", amount: 3 },
            { type: "poison", amount: 3 },
            { type: "frost", amount: 2 }
        ],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "rare",
        price: 300
    }
};