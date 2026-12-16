// TurnSystem.js
// Rounds and turn order. Each round, every living unit (player + enemies)
// gets one turn, highest speed first. Ties: the player goes first.
// A banner in the middle of the screen announces whose turn it is,
// then shows what happened after each action.
// Depends on Enemies.js, StatusEffects.js, HealthSystem.js, EnemyAnimations.js, SlimeMound.js, SlimeBossAnimations.js,
// DeathBoss.js, DeathBossAnimations.js.

const TURN_BANNER_TIME = 2000; // ms the "X's turn" banner stays up
const ACTION_BANNER_TIME = 1750; // ms the "what happened" banner stays up
const BANNER_FADE_TIME = 250; // ms of fade-in / fade-out at each end
const EXTRA_TURN_BANNER_TIME = 1000; // ms the "Extra turn!" banner stays up
const BANNER_Y = 150; // y of the banner's center (was 250, moved up 200)
const MAX_CHAIN_TURNS = 4; // most extra turns in a row from chaining (so a free chain spell can't loop forever)

const battle = {
    enemies: [],
    turnOrder: [],
    turnIndex: 0,
    round: 0,
    waitingForPlayer: false,
    over: false,
    message: "",
    rng: null,
    pendingAction: null,
    nextActionTime: 0,
    chain: 0, // extra turns the player has taken in a row this turn
    playerTurn: 0, // how many actions the player has been given this battle (a normal turn AND each extra turn count; cooldowns tick on this)
    spellCooldowns: {}, // spellId -> { readyTurn, turns }, see startSpellCooldown
    banner: null, // { text, startTime, duration }
    active: false, // true while a battle is running
};

// Player uses a basic attack on the currently targeted enemy, then the turn ends.
// Wraps your existing useBasicAttack so it doesn't need changing.
function playerUseBasicAttack(attack) {
    if (!isPlayerTurn()) return;

    const target = getTargetEnemy();
    if (target === null) return;

    const hpBefore = target.hp;
    useBasicAttack(attack, target);
    const dealt = hpBefore - target.hp;
const weaponId = PlayerStats.equipment.weapon;

    const weaponName =
        weaponId === null
        ? "your fists"
        : ITEMS[weaponId].name;

    endPlayerTurn(
        "You attacked " +
        target.name +
        " with " +
        weaponName +
        " for " +
        dealt +
        " damage!"
    );
}

// The player's final speed: the mage's base speed plus equipment bonuses (see playerStats.js)
function getPlayerSpeed() {
    if (typeof PlayerStats !== "undefined") {
        return PlayerStats.get("speed");
    }
    return 10;
}

// Uses an rng.combat stream if you have one, otherwise falls back to rng.enemies
function getCombatStream() {
    return battle.rng.combat || battle.rng.enemies;
}

// Call once when a battle starts.
// enemies = createEnemiesForFight(fight), rng = the same rng you pass to generateFight
function startBattleRounds(enemies, rng) {
    battle.enemies = enemies;
    battle.rng = rng;
    battle.round = 0;
    battle.over = false;
    battle.waitingForPlayer = false;
    battle.pendingAction = null;
    battle.chain = 0;
    battle.playerTurn = 0;
    battle.spellCooldowns = {};   // every fight starts with all spells ready
    battle.banner = null;
    battle.active = true;

    player.name = "You";
    player.isPlayer = true;
    player.isBlocking = false;
    player.statuses = [];
    player.statusRound = 0;
    player.speed = getPlayerSpeed();

    startNewRound();
}

// ---------- banner ----------

// Shows text in the middle of the screen for `duration` ms.
// Also becomes the latest line in the top-left message.
function showBanner(text, duration) {
    battle.banner = { text: text, startTime: millis(), duration: duration };
    battle.message = text;
}

function isBannerShowing() {
    return battle.banner !== null && millis() - battle.banner.startTime < battle.banner.duration;
}

// Call every frame from drawBattleScreen(), AFTER drawing everything else so it's on top
function drawBattleBanner() {
    if (!isBannerShowing()) return;

    const elapsed = millis() - battle.banner.startTime;
    const remaining = battle.banner.duration - elapsed;

    // Fade in at the start, fade out at the end
    let alpha = 1;
    if (elapsed < BANNER_FADE_TIME) {
        alpha = elapsed / BANNER_FADE_TIME;
    } else if (remaining < BANNER_FADE_TIME) {
        alpha = remaining / BANNER_FADE_TIME;
    }

    push();
    noStroke();
    rectMode(CENTER);
    fill(0, 0, 0, 180 * alpha);
    rect(width / 2, BANNER_Y, width, 70);

    fill(255, 255, 255, 255 * alpha);
    textAlign(CENTER, CENTER);
    textSize(28);
    text(battle.banner.text, width / 2, BANNER_Y);
    pop();
}

// ---------- timing ----------

// Run something after `delay` ms (checked in updateBattle)
function scheduleAction(fn, delay) {
    battle.pendingAction = fn;
    battle.nextActionTime = millis() + delay;
}

// Call every frame from drawBattleScreen()
function updateBattle() {
    if (battle.pendingAction !== null && millis() >= battle.nextActionTime) {
        const action = battle.pendingAction;
        battle.pendingAction = null;
        action();
    }
}

// ---------- rounds and turns ----------

function startNewRound() {
    battle.round++;

    const units = [];
    if (!isDead(player)) {
        units.push(player);
    }
    for (let i = 0; i < battle.enemies.length; i++) {
        if (!isDead(battle.enemies[i])) {
            // Bosses like the Slime Mound get more than one turn per round
            const actions = getActionsPerRound(battle.enemies[i]);
            for (let j = 0; j < actions; j++) {
                units.push(battle.enemies[i]);
            }
        }
    }

    // Highest speed first; on a tie the player goes first
    units.sort(function (a, b) {
        if (b.speed !== a.speed) return b.speed - a.speed;
        if (a.isPlayer) return -1;
        if (b.isPlayer) return 1;
        return 0;
    });

    battle.turnOrder = units;
    battle.turnIndex = -1;
    advanceTurn();
}

// Moves to the next living unit in the order, or starts a new round
function advanceTurn() {
    // Slimes at half HP (or knocked to 0) split BEFORE the victory check,
    // so a dead Slime Mound turns into Blobs instead of ending the battle.
    // The split animation does the real split while the screen is black.
    if (slimeBossHasPendingSplit()) {
        playSlimeSplitAnimation(function (splitMessage) {
            showBanner(splitMessage, ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    // Death at 0 HP bursts into souls BEFORE the victory check, so the battle
    // doesn't end the instant he dies. The burst animation plays first.
    if (deathBossHasPendingBurst()) {
        playDeathBurstAnimation(function (burstMessage) {
            showBanner(burstMessage, ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    // Death at half HP shrouds himself in mist and comes out glowing (his next move can be Lights Out)
    if (deathBossHasPendingTransform()) {
        playDeathTransformAnimation(function (transformMessage) {
            showBanner(transformMessage, ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    if (checkBattleOver()) return;

    battle.turnIndex++;
    if (battle.turnIndex >= battle.turnOrder.length) {
        startNewRound();
        return;
    }

    const unit = battle.turnOrder[battle.turnIndex];
    if (isDead(unit) || unit.hasSplit) {
        advanceTurn(); // died or split earlier this round, skip it
        return;
    }
    beginTurn(unit);
}

// Is this unit's attack turned on itself this turn? (Confusion, see StatusEffects.js)
function rollConfusedSelfHit(unit, stream) {
    if (!(unit.confuseChance > 0)) return false;
    return stream.int(1, 100) <= unit.confuseChance * 100;
}

// The confused enemy takes the damage its attack would have done. Returns the banner text.
// ASSUMPTION: the attack's damage is attack.damage. If your attacks name it differently,
// change the amount line below.
function enemyHurtsItself(unit, attack) {
    let amount = attack.damage;
    if (typeof amount !== "number") {
        console.warn("enemyHurtsItself: attack has no numeric damage field", attack);
        amount = 0;
    }
    const hpBefore = unit.hp;
    damage(unit, amount);
    return unit.name + " is confused and hurts itself for " + (hpBefore - unit.hp) + " damage!";
}

function beginTurn(unit) {
    // Block lasts until the player's next turn
    if (unit.isPlayer) {
        unit.isBlocking = false;
        battle.chain = 0;   // a fresh turn starts a fresh chain
        battle.playerTurn++;   // cooldowns tick on every action the player is given (a frozen turn still counts)
    }

    // Units with 2+ turns per round (bosses) only tick statuses once per round,
    // so Burn doesn't hit twice as hard and Freeze skips BOTH of their turns
    let skipTurn;
    if (unit.statusRound !== battle.round) {
        unit.statusRound = battle.round;
        skipTurn = processStatusesAtTurnStart(unit);
        unit.frozenThisRound = skipTurn;
    } else {
        skipTurn = unit.frozenThisRound;
    }

    // Burn/Poison ticks can push a slime past half HP: it splits and loses this turn
    if (unit.slimeTier && slimeBossHasPendingSplit()) {
        playSlimeSplitAnimation(function (splitMessage) {
            showBanner(splitMessage, ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    // Status damage can kill Death too: he bursts instead of just "succumbing"
    if (unit.type === "death-boss" && deathBossHasPendingBurst()) {
        playDeathBurstAnimation(function (burstMessage) {
            showBanner(burstMessage, ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    // Status damage can push Death to half HP too (he loses this turn, like a splitting slime)
    if (unit.type === "death-boss" && deathBossHasPendingTransform()) {
        playDeathTransformAnimation(function (transformMessage) {
            showBanner(transformMessage, ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    if (isDead(unit)) {
        showBanner(unit.name + (unit.isPlayer ? " succumb" : " succumbs") + " to status damage!", ACTION_BANNER_TIME);
        scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        return;
    }

    if (skipTurn) {
        showBanner(unit.name + (unit.isPlayer ? " are " : " is ") + (unit.skipText || "frozen") + " and can't move!", ACTION_BANNER_TIME);
        scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        return;
    }

    if (unit.isPlayer) {
        // Banner first, then the attack menu unlocks
        showBanner("Your turn!", TURN_BANNER_TIME);
        scheduleAction(function () {
            battle.waitingForPlayer = true;
        }, TURN_BANNER_TIME);
        return;
    }

    // Enemy: "X's turn" banner -> it attacks (animated if the attack has one)
    //        -> "what happened" banner -> next turn
    showBanner(unit.name + "'s turn!", TURN_BANNER_TIME);
    scheduleAction(function () {
        // Slime boss pieces use their own animated moves (Goop / Regrowth)
        if (unit.slimeTier) {
            const action = slimeBossChooseAction(unit);
            let message = "";
            playSlimeBossAction(unit, action,
                function () {
                    // impact: damage / healing lands now
                    message = slimeBossDoAction(unit, action);
                },
                function () {
                    // animation finished: show what happened, then next turn
                    showBanner(message, ACTION_BANNER_TIME);
                    scheduleAction(advanceTurn, ACTION_BANNER_TIME);
                });
            return;
        }

        // Death uses his own animated moves (Soul Reap / Soul Blast / Lights Out)
        if (unit.type === "death-boss") {
            const action = deathChooseAction(unit);
            let message = "";
            playDeathBossAction(unit, action,
                function () {
                    // impact: damage / status lands now
                    message = deathDoAction(unit, action);
                },
                function () {
                    // animation finished: show what happened, then next turn
                    showBanner(message, ACTION_BANNER_TIME);
                    scheduleAction(advanceTurn, ACTION_BANNER_TIME);
                });
            return;
        }

        const stream = getCombatStream();
        const attack = chooseEnemyAttack(unit, stream);

        // Confused enemies hurt themselves instead of attacking: no animation, no damage
        // to the player, and none of the attack's status effects. (Slime boss pieces use
        // their own moves above, so they ignore Confusion.)
        if (rollConfusedSelfHit(unit, stream)) {
            showBanner(enemyHurtsItself(unit, attack), ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
            return;
        }

        const index = battle.enemies.indexOf(unit);   // same index drawEnemies uses

        if (attack.animation !== undefined && index !== -1) {
            let message = "";
            playEnemyAnimation(index, attack.animation,
                function () {
                    // impact: the damage lands now
                    message = applyEnemyAttack(unit, attack, stream);
                },
                function () {
                    // enemy is back home: show what happened, then next turn
                    showBanner(message, ACTION_BANNER_TIME);
                    scheduleAction(advanceTurn, ACTION_BANNER_TIME);
                });
        } else {
            showBanner(applyEnemyAttack(unit, attack, stream), ACTION_BANNER_TIME);
            scheduleAction(advanceTurn, ACTION_BANNER_TIME);
        }
    }, TURN_BANNER_TIME);
}

// Is the attack menu allowed to take input right now?
function isPlayerTurn() {
    return battle.waitingForPlayer && !battle.over;
}

// Call this at the end of EVERY player action (attack, magic, block, item)
// with a message saying what happened, e.g. "You used Punch on Rat A for 6 damage!"
// Pass extraTurn = true for a chaining move (Mind spells): the player acts again
// right after, without the enemies moving and without statuses ticking.
// A chain stops after MAX_CHAIN_TURNS extra turns in a row.
function endPlayerTurn(message, extraTurn) {
    battle.waitingForPlayer = false;
    gameState.battleMenu = "main"; // menu goes back to the 4 options for next turn
    showBanner(message, ACTION_BANNER_TIME);

    if (extraTurn === true && battle.chain < MAX_CHAIN_TURNS) {
        battle.chain++;
        scheduleAction(startExtraTurn, ACTION_BANNER_TIME);
        return;
    }
    scheduleAction(advanceTurn, ACTION_BANNER_TIME);
}

// ---------- spell cooldowns ----------
// A spell with cooldown: N can't be cast again for the player's next N actions.
// Extra turns count as actions, so in a chain a cooldown 1 spell can come back two casts later,
// a cooldown 2 spell three casts later, and so on. Order your chain around that.

// Call right when the spell is cast
function startSpellCooldown(spellId, turns) {
    battle.spellCooldowns[spellId] = { readyTurn: battle.playerTurn + turns + 1, turns: turns };
}

// How many more of the player's turns this spell is locked (0 = ready).
// Shows the full cooldown on the very next turn and counts down from there.
function getSpellCooldownLeft(spellId) {
    const cd = battle.spellCooldowns[spellId];
    if (cd === undefined) return 0;
    return Math.max(0, Math.min(cd.turns, cd.readyTurn - battle.playerTurn));
}

function isSpellOnCooldown(spellId) {
    return getSpellCooldownLeft(spellId) > 0;
}

// The player's turn continues. Same checks advanceTurn makes first: a slime that
// just hit half HP splits, and a won (or lost) battle ends instead of giving a turn.
function startExtraTurn() {
    if (slimeBossHasPendingSplit()) {
        playSlimeSplitAnimation(function (splitMessage) {
            showBanner(splitMessage, ACTION_BANNER_TIME);
            scheduleAction(startExtraTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    if (deathBossHasPendingBurst()) {
        playDeathBurstAnimation(function (burstMessage) {
            showBanner(burstMessage, ACTION_BANNER_TIME);
            scheduleAction(startExtraTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    if (deathBossHasPendingTransform()) {
        playDeathTransformAnimation(function (transformMessage) {
            showBanner(transformMessage, ACTION_BANNER_TIME);
            scheduleAction(startExtraTurn, ACTION_BANNER_TIME);
        });
        return;
    }

    if (checkBattleOver()) return;

    battle.playerTurn++;   // an extra turn is another action, so cooldowns tick (this is what makes spell ordering matter in a chain)
    showBanner("Extra turn!", EXTRA_TURN_BANNER_TIME);
    scheduleAction(function () {
        battle.waitingForPlayer = true;
    }, EXTRA_TURN_BANNER_TIME);
}

function checkBattleOver() {
    if (battle.over) return true;

    if (isDead(player)) {
        battle.over = true;
        activeWeaponAnim = null;
        showBanner("You were defeated...", ACTION_BANNER_TIME);
        scheduleAction(function () {
            battle.active = false;
            onPlayerDefeated();
        }, ACTION_BANNER_TIME);
        return true;
    }

    for (let i = 0; i < battle.enemies.length; i++) {
        if (!isDead(battle.enemies[i])) {
            return false;
        }
    }

    battle.over = true;
    activeWeaponAnim = null;
    showBanner("Victory!", ACTION_BANNER_TIME);
    scheduleAction(function () {
        battle.active = false;
        endBattle(); // your existing endBattle -> victory screen + gold
    }, ACTION_BANNER_TIME);
    return true;
}

// TODO: swap for a real game over screen
function onPlayerDefeated() {
    currentFight = null;   // so the next trip to "battle" starts a fresh fight
    battleEnemies = [];
    resetBattleHealth();
    gameState.screen = "title";
}

// Round number, latest message, and the turn order (current unit highlighted)
function drawTurnInfo() {
    push();
    textAlign(LEFT, TOP);
    fill(255);
    textSize(18);
    text("Round " + battle.round, 20, 20);
    textSize(16);
    text(battle.message, 20, 48);

    textAlign(RIGHT, TOP);
    fill(255);
    text("Turn order", 980, 20);
    for (let i = 0; i < battle.turnOrder.length; i++) {
        const unit = battle.turnOrder[i];
        if (isDead(unit) || unit.hasSplit) {
            fill(110);
        } else if (i === battle.turnIndex) {
            fill(255, 220, 80);
        } else {
            fill(200);
        }
        text(unit.name + " (" + unit.speed + ")" + getStatusText(unit), 980, 46 + i * 22);
    }
    pop();
}