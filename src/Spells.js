// Spells.js: generic spell logic for any mage
//
// Optional spell fields (in any mage's spellbook; leave them out when they don't apply):
//   extraTurn: true  - after casting, the player acts again (chaining, see endPlayerTurn)
//   cooldown:  N     - the spell can't be cast again for the player's next N turns

let spellMessage = "";
let spellMessageTimer = 0;

// The battle Magic box fits 4 rows, so 4 spells can be equipped at once
const MAX_EQUIPPED_SPELLS = 4;

// Spells each mage knows at the start of a run (their base spell).
// These have no price in the spellbook, so the shop never sells them.
const STARTING_SPELLS = {
    fire: ["Fireball", "FireHeal", "annihilation"],
    ice: ["IceShard", "FreezeHeal"],
    mind: ["MindBlast", "Syphon"]
};

// The ONE list of spells. The shop's Spells equip screen and the battle
// Magic menu both read PlayerSpells.equipped, so they always match.
const PlayerSpells = {
    known: [],      // every spell learned this run
    equipped: [],   // the ones shown in battle, in this order

    learn(spellId) {
        if (this.known.indexOf(spellId) !== -1) return;
        this.known.push(spellId);
        if (this.equipped.length < MAX_EQUIPPED_SPELLS) this.equipped.push(spellId);
    },

    // Equip if unequipped, unequip if equipped.
    // Returns "" on success, or a message to show the player.
    toggleEquip(spellId) {
        const idx = this.equipped.indexOf(spellId);
        if (idx !== -1) {
            if (this.equipped.length === 1) return "You need at least 1 spell equipped!";
            this.equipped.splice(idx, 1);
            return "";
        }
        if (this.known.indexOf(spellId) === -1) return "You don't know that spell!";
        if (this.equipped.length >= MAX_EQUIPPED_SPELLS) return "Spell slots full! Unequip one first.";
        this.equipped.push(spellId);
        return "";
    },

    reset(mage) {
        this.known = [];
        this.equipped = [];
        const start = STARTING_SPELLS[mage] || [];
        for (let i = 0; i < start.length; i++) {
            this.learn(start[i]);
        }
    }
};

function getSpellbook(mage) {
    if (mage === "fire") return FIRE_SPELLS;
    if (mage === "ice") return ICE_SPELLS;
    if (mage === "mind") return MIND_SPELLS;
    return {};
}

function getPlayerMage() {
    if (typeof PlayerStats !== "undefined" && PlayerStats.mage) return PlayerStats.mage;
    return "fire";
}

function getEquippedSpells() {
    return PlayerSpells.equipped;
}

function getSpell(id) {
    const spell = getSpellbook(getPlayerMage())[id];
    return spell === undefined ? null : spell;
}

function canCastSpell(id) {
    const spell = getSpell(id);
    if (spell === null) return { ok: false, reason: "Unknown spell" };
    if (isSpellOnCooldown(id)) return { ok: false, reason: spell.name + " is on cooldown (" + getSpellCooldownLeft(id) + ")" };
    if (!hasMana(spell.mana_cost)) return { ok: false, reason: "Not enough mana!" };
    if (spell.hp_cost > 0 && player.hp <= spell.hp_cost) return { ok: false, reason: "Not enough health!" };
    return { ok: true };
}

// ---- Status hooks (StatusEffects.js) ----
// amount = number of turns the status lasts
function spellApplyStatus(target, type, amount) {
    applyStatus(target, type, amount);
}

function spellClearStatuses(target) {
    clearStatuses(target);
}

// Like playerUseBasicAttack: does the spell, then ends the turn.
// Returns false (and keeps the turn) if the spell can't be cast.
function playerCastSpell(id) {
    const check = canCastSpell(id);
    if (!check.ok) {
        showSpellMessage(check.reason);
        return false;
    }

    const spell = getSpell(id);

    // 1. Pay the costs right away (HP cost is a price, not damage, so Bruise doesn't increase it)
    spendMana(spell.mana_cost);
    if (spell.hp_cost > 0) player.hp -= spell.hp_cost;
    if (spell.cooldown > 0) startSpellCooldown(id, spell.cooldown);   // locked right away, even for a chained extra turn

    // 2. Spells with an animation apply their effects when it finishes
    const target = getTargetEnemy();
    if (spell.animation !== undefined) {
        gameState.battleMenu = "main";   // stop the "cast:" handler from firing again
        playSpellAnimation(spell.animation, getPlayerCastPoint(), getAnimTargetPoints(spell.targets),
            function () { resolveSpell(spell, target); });
    } else {
        resolveSpell(spell, target);
    }
    return true;
}

// Hits enemies, applies self effects, ends the turn
function resolveSpell(spell, target) {
    let hits = 0;
    if (spell.targets !== "none") {
        // single target: only the selected enemy. Otherwise: everyone.
        const targets = spell.targets === "one" ? [target] : battleEnemies;

        for (let i = 0; i < targets.length; i++) {
            const enemy = targets[i];
            if (!enemy || isDead(enemy)) continue;

            if (spell.damage > 0) damage(enemy, spell.damage);
            for (let s = 0; s < spell.enemyStatuses.length; s++) {
                spellApplyStatus(enemy, spell.enemyStatuses[s].type, spell.enemyStatuses[s].amount);
            }
            hits++;
        }
    }

    // Cleanse first, so Blaze-style self statuses aren't wiped
    if (spell.cleanse) spellClearStatuses(player);
    if (spell.heal > 0) heal(player, spell.heal);
    for (let s = 0; s < spell.selfStatuses.length; s++) {
        spellApplyStatus(player, spell.selfStatuses[s].type, spell.selfStatuses[s].amount);
    }

    endPlayerTurn(buildSpellMessage(spell, hits), spell.extraTurn === true);
}

function buildSpellMessage(spell, hits) {
    let msg = "You cast " + spell.name + "!";
    if (spell.damage > 0 && hits > 0) {
        msg += " " + spell.damage + " damage" + (hits > 1 ? " to " + hits + " enemies" : "") + ".";
    }
    if (spell.heal > 0) msg += " Healed " + spell.heal + " HP.";
    if (spell.cleanse) msg += " Statuses cleared.";
    return msg;
}

function showSpellMessage(text) {
    spellMessage = text;
    spellMessageTimer = 90;   // about 1.5 seconds at 60fps
}

function drawSpellMessage(x, y) {
    if (spellMessageTimer <= 0) return;
    spellMessageTimer--;
    push();
    fill(255, 120, 120);
    textSize(16);
    text(spellMessage, x, y);
    pop();
}