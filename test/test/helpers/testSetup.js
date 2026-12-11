// testSetup.js
// Loaded by SpecRunner.html BEFORE the game code and the specs.
//
// p5.js and sketch.js are not loaded in the spec runner, so this file:
//   1. stands in for the few p5 functions/constants the game logic uses
//   2. creates the globals sketch.js normally owns (gameState, rng, battleEnemies, ...)
//   3. resets every piece of shared game state before EVERY spec,
//      so specs can't leak into each other.

// ---------- p5 stand-ins ----------
window.max = Math.max;
window.min = Math.min;
window.constrain = function (n, low, high) { return Math.max(Math.min(n, high), low); };

// A fake clock. Specs move time forward with advanceTime(ms).
window.__testNow = 0;
window.millis = function () { return window.__testNow; };
window.advanceTime = function (ms) { window.__testNow += ms; };

window.frameCount = 0;
window.width = 1000;
window.height = 600;
window.UP_ARROW = 38;
window.DOWN_ARROW = 40;
window.LEFT_ARROW = 37;
window.RIGHT_ARROW = 39;
window.keyCode = 0;
window.mouseIsPressed = false;
window.mouseX = 0;
window.mouseY = 0;

// ---------- globals that sketch.js normally creates ----------
window.gameState = { screen: "title", battleMenu: "main", optionsMenu: "main", battlesWon: 0 };
window.rng = null;
window.battleEnemies = [];
window.currentFight = null;
window.endBattle = function () {};
window.battleSubmenuCursor = null;   // a sprite from preload(); manageScreenButton checks for it

// ---------- helpers for specs ----------

// A plain battle unit for tests that don't care about enemy type
window.makeUnit = function (overrides) {
    return Object.assign({ name: "Dummy", hp: 30, maxHp: 30, speed: 5, statuses: [], isPlayer: false }, overrides);
};

// An rng stream that always returns the same value from next() (0 <= value < 1).
// int(a, b) then always gives the same pick, chance(p) is true when value < p, etc.
window.fixedStream = function (value) {
    const s = new RNGStream(1);
    s.next = function () { return value; };
    return s;
};

// Puts every piece of shared game state back to how a fresh run starts
window.resetGameState = function () {
    window.__testNow = 0;
    window.frameCount = 0;
    window.mouseIsPressed = false;

    gameState = { screen: "title", battleMenu: "main", optionsMenu: "main", battlesWon: 0 };
    rng = new GameRNG(12345);
    battleEnemies = [];
    currentFight = null;
    endBattle = jasmine.createSpy("endBattle");

    player = { hp: 200, maxHp: 200, statuses: [], isBlocking: false, isPlayer: true, name: "You", speed: 5 };
    playerMana = { mp: 200, maxMp: 200 };
    targetIndex = 0;

    Inventory.contents = {};
    Gold.amount = 0;
    Gold.listeners = [];

    PlayerStats.mage = "fire";
    PlayerStats.equipment = { weapon: null, shield: null };
    PlayerSpells.known = [];
    PlayerSpells.equipped = [];

    battle.enemies = [];
    battle.turnOrder = [];
    battle.turnIndex = 0;
    battle.round = 0;
    battle.waitingForPlayer = false;
    battle.over = false;
    battle.message = "";
    battle.rng = rng;
    battle.pendingAction = null;
    battle.nextActionTime = 0;
    battle.chain = 0;
    battle.playerTurn = 0;
    battle.spellCooldowns = {};
    battle.banner = null;
    battle.active = false;

    shopStock = null;
    shopPurchased = {};
    shopState = { mode: "menu", equipPage: 0, equipType: "weapon" };
    shopMessage = "";

    slimeNameCounters = { mound: 0, medium: 0, small: 0 };
    mageSelectState = { choice: "menu" };
};

// Runs before every spec in every file
beforeEach(function () {
    resetGameState();
});
