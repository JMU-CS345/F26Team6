// SaveSystem.js
// One save slot, written only from the special shop after a boss kill.
// Uses: gameState, player, rng, PlayerStats, PlayerSpells, Inventory, Gold, ITEMS,
// shopPurchased, shopStock, shopState, shopLastFrame, currentFight, battleEnemies.
// Needs the getState()/setState() additions in rng.js.

const SAVE_KEY = "mageQuestSave";
const SAVE_VERSION = 1;

let _saveExists = null;   // cached so the title screen doesn't hit localStorage every frame

// ---------- Helpers ----------

// Gold only has add/subtract, so set it by adding or removing the difference
function writeGold(target) {
    const diff = target - Gold.get();
    if (diff > 0) Gold.add(diff);
    else if (diff < 0) Gold.subtract(-diff);
}

// Replaces the whole inventory with the saved { itemId: count } object
function writeInventory(counts) {
    Inventory.contents = {};
    const ids = Object.keys(counts);
    for (let i = 0; i < ids.length; i++) {
        if (ITEMS[ids[i]] === undefined) continue;   // item was removed from the game since the save
        Inventory.add(ids[i], counts[ids[i]]);
    }
}

// ---------- Public API ----------

function hasSave() {
    if (_saveExists === null) {
        try {
            _saveExists = localStorage.getItem(SAVE_KEY) !== null;
        } catch (err) {
            _saveExists = false;
        }
    }
    return _saveExists;
}

// Returns true if it worked
function saveGame() {
    const data = {
        version: SAVE_VERSION,
        mage: PlayerStats.mage,
        battlesWon: gameState.battlesWon,
        bossesDefeated: gameState.bossesDefeated || [],
        gold: Gold.get(),
        hp: player.hp,
        maxHp: player.maxHp,
        inventory: Inventory.contents,
        equipment: PlayerStats.equipment,
        spellsKnown: PlayerSpells.known,
        spellsEquipped: PlayerSpells.equipped,
        shopPurchased: shopPurchased,
        rng: rng.getState()
    };

    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        _saveExists = true;
        return true;
    } catch (err) {
        console.error("SaveSystem: save failed", err);
        return false;
    }
}

// Runs once from the "continueLoad" screen. Always moves gameState.screen off "continueLoad".
function loadGame() {
    let data = null;
    try {
        data = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch (err) {
        console.error("SaveSystem: couldn't read save", err);
    }

    if (data === null || typeof data !== "object" || data.version !== SAVE_VERSION) {
        _saveExists = false;
        gameState.screen = "title";
        return false;
    }

    // character
    PlayerStats.mage = data.mage;

    // spells: reset to the mage's starting spell, learn the rest, then restore which are equipped
    PlayerSpells.reset(getPlayerMage());
    for (let i = 0; i < data.spellsKnown.length; i++) {
        // skip spells that no longer exist in this mage's spellbook
        if (getSpell(data.spellsKnown[i]) !== null) PlayerSpells.learn(data.spellsKnown[i]);
    }
    const equippedIds = [];
    for (let i = 0; i < data.spellsEquipped.length; i++) {
        if (PlayerSpells.known.indexOf(data.spellsEquipped[i]) !== -1) equippedIds.push(data.spellsEquipped[i]);
    }
    if (equippedIds.length > 0) PlayerSpells.equipped = equippedIds;

    // items, then equipment (equip needs the items to be owned already)
    writeInventory(data.inventory);
    const slots = Object.keys(PlayerStats.equipment);
    for (let i = 0; i < slots.length; i++) {
        PlayerStats.equipment[slots[i]] = null;
    }
    const savedSlots = Object.keys(data.equipment);
    for (let i = 0; i < savedSlots.length; i++) {
        const id = data.equipment[savedSlots[i]];
        if (id !== null && id !== undefined) PlayerStats.equip(id);
    }

    writeGold(data.gold);

    player.hp = data.hp;
    player.maxHp = data.maxHp;
    player.statuses = [];

    // run progress
    gameState.battlesWon = data.battlesWon;
    gameState.bossesDefeated = data.bossesDefeated;
    gameState.battleMenu = "main";
    currentFight = null;
    battleEnemies = [];

    // shop
    shopPurchased = data.shopPurchased;
    shopStock = null;
    shopState.mode = "menu";
    shopLastFrame = -2;

    // rng
    rng = new GameRNG();
    rng.setState(data.rng);

    // Continue puts you back in the special shop you saved in
    gameState.bossShopPending = true;
    gameState.bossShopRedirect = false;
    gameState.screen = "shop";
    return true;
}