// MindSpells.js: the mind mage's spellbook (data only)
//
// Same fields as FireSpells.js and IceSpells.js:
// targets:        "one" = first living enemy, "all" = every living enemy, "none" = no enemies
// enemyStatuses:  statuses put on each enemy hit, e.g. { type: "daze", amount: 1 }
// selfStatuses:   statuses put on the player
// heal:           HP restored to the player
// cleanse:        true = remove all status effects from the player
//
// Plus the two optional fields from Spells.js:
// extraTurn:      true = after casting, the player acts again (chaining)
// cooldown:       N = the spell can't be cast again for the player's next N turns
//
// Mind is the control mage: low damage, no HP costs. Its power is Daze, Bruise and
// getting extra turns. The longer a chaining spell's cooldown, the more it gives.

const MIND_SPELLS = {
    // Starting spell (no tier/price, same as Fireball)
    MindBlast: {
        name: "Mind Blast",
        animation: "mindblast",
        description: "A basic blast of mental force. Hits one enemy.",
        mana_cost: 5,
        hp_cost: 0,
        damage: 50,
        targets: "one",
        enemyStatuses: [],
        selfStatuses: [],
        heal: 0,
        cleanse: false
    },

    // Mind's heal: hurts one enemy and heals you for the same amount
    Syphon: {
        name: "Syphon",
        animation: "syphon",
        description: "Drains one enemy and heals you for the same amount.",
        mana_cost: 15,
        hp_cost: 0,
        damage: 35,
        targets: "one",
        enemyStatuses: [],
        selfStatuses: [],
        heal: 35,
        cleanse: false,
        tier: "weak",
        price: 100
    },

    WeakBlast: {
        name: "Weak Blast",
        animation: "weakblast",
        description: "Low damage to every enemy and dazes them.",
        mana_cost: 25,
        hp_cost: 0,
        damage: 10,
        targets: "all",
        enemyStatuses: [{ type: "daze", amount: 1 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        tier: "weak",
        price: 100
    },

    PowerOfTheMind: {
        name: "Power of the Mind",
        animation: "powerofthemind",
        description: "Low damage to every enemy. Extra turn. Cooldown 3.",
        mana_cost: 20,
        hp_cost: 0,
        damage: 15,
        targets: "all",
        enemyStatuses: [],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        extraTurn: true,
        cooldown: 3,
        tier: "strong",
        price: 200
    },

    Imagery: {
        name: "Imagery",
        animation: "imagery",
        description: "Damages and dazes one enemy. Extra turn. Cooldown 2.",
        mana_cost: 20,
        hp_cost: 0,
        damage: 30,
        targets: "one",
        enemyStatuses: [{ type: "daze", amount: 1 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        extraTurn: true,
        cooldown: 2,
        tier: "strong",
        price: 200
    },

    Disrupt: {
        name: "Disrupt",
        animation: "disrupt",
        description: "Low damage to every enemy and bruises them. Cooldown 3.",
        mana_cost: 25,
        hp_cost: 0,
        damage: 10,
        targets: "all",
        enemyStatuses: [{ type: "bruise", amount: 2 }],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        cooldown: 3,
        tier: "strong",
        price: 200
    },

    QuickAttack: {
        name: "Quick Attack",
        animation: "quickattack",
        description: "Low damage to one enemy. Extra turn. Cooldown 1.",
        mana_cost: 10,
        hp_cost: 0,
        damage: 20,
        targets: "one",
        enemyStatuses: [],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        extraTurn: true,
        cooldown: 1,
        tier: "strong",
        price: 200
    },

    // Mind's rare spell: free to cast, so the 3 turn cooldown is its only cost
    Mind: {
        name: "Mind",
        animation: "mind",
        description: "Free. High damage to one enemy, plus Bleed and Confusion. Cooldown 3.",
        mana_cost: 0,
        hp_cost: 0,
        damage: 120,
        targets: "one",
        enemyStatuses: [
            { type: "bleed", amount: 3 },
            { type: "confusion", amount: 2 }
        ],
        selfStatuses: [],
        heal: 0,
        cleanse: false,
        cooldown: 3,
        tier: "rare",
        price: 300
    }
};