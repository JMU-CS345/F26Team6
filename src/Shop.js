// Shop.js

const SHELF_SLOTS = [
    { x: 80, y: 192, size: 64 },
    { x: 184, y: 192, size: 64 },
    { x: 288, y: 192, size: 64 },
    { x: 638, y: 192, size: 64 },
    { x: 742, y: 192, size: 64 },
    { x: 846, y: 192, size: 64 }
];

const SHELF_DEBUG = false;   // set to true to show slot outlines and mouse coordinates

const itemImages = {};      // filled by loadItemImages()

const SHOP_ITEM_COUNT = 6;
const SHOP_COLUMNS = 3;
const EQUIP_PER_PAGE = 7;

// Item types that can only be bought once per run.
// Remove "item" from this list if you want potions/flasks to be able to restock.
const SHOP_ONE_TIME_TYPES = ["weapon", "shield", "item"];

// How many of the 6 slots are always spells (1 weak + 1 strong when possible).
// Spells are NOT in SHOP_ITEM_POOL: they come from the player's own spellbook,
// so other mages' spells can never show up. A spell with no price (Fireball) is never sold.
const SHOP_SPELL_SLOTS = 2;

// Rare spells (tier: "rare", e.g. Annihilation) never use the normal spell slots.
// Each shop visit has this chance to put one on the shelf, taking one item slot.
// 0.12 with a shop every 6 battles = it shows up in roughly half of all runs.
const SHOP_RARE_CHANCE = 0.12;

// ids must match the keys in your global ITEMS table
const SHOP_ITEM_POOL = [
    { id: "sword", name: "Sword", price: 50, type: "weapon" },
    { id: "axe", name: "Axe", price: 30, type: "weapon" },
    { id: "hammer", name: "Hammer", price: 35, type: "weapon" },
    { id: "woodenShield", name: "Wooden Shield", price: 60, type: "shield" },
    { id: "boomerang", name: "Boomerang", price: 90, type: "weapon" },
    { id: "scythe", name: "Scythe", price: 40, type: "weapon" },
    { id: "ballAndChain", name: "Ball and Chain", price: 75, type: "weapon" },
    { id: "hologramShield", name: "Hologram Shield", price: 75, type: "shield" },
    { id: "frozenShield", name: "Frozen Shield", price: 70, type: "shield" },
    { id: "healthPotion", name: "Health Potion", price: 20, type: "item" },
    { id: "acidFlask", name: "Acid Flask", price: 40, type: "item" },
    { id: "manaPotion", name: "Mana Potion", price: 20, type: "item" },
    { id: "dagger", name: "Dagger", price: 90, type: "weapon" },
    { id: "garbageCanLid", name: "Garbage Can Lid", price: 55, type: "shield" }
];

let shopStock = null;                 // null means "needs to be rolled"
let shopPurchased = {};               // ids bought this run, e.g. { sword: true }
// modes: "menu", "buying", "equipChoice", "equipList",
// or a one-frame action like "buy:2", "pick:weapon", "equip:0"
let shopState = { mode: "menu", equipPage: 0, equipType: "weapon" };
let shopMessage = "";
let shopMessageUntil = 0;             // millis() time when the message disappears
let shopMessageGood = false;          // true = green message (like "Game saved!")
let shopLastFrame = -2;               // frame the shop was last drawn, used to detect a fresh entry

// Call this when a new run starts so purchased items can appear in shops again
function resetShopProgress() {
    shopPurchased = {};
    shopStock = null;
}

// ---------- Sprites ----------

const ITEM_SPRITE_FOLDER = "assets_NEW/";   // add a subfolder here if needed, e.g. "assets_NEW/items/"

// item id -> filename inside that folder. Only list the ones you have art for.
const ITEM_SPRITE_FILES = {
    sword: "sword.png",
    hammer: "hammer.png",
    scythe: "scythe.png",
    boomerang: "boomerang.png",
    ballAndChain: "ballAndChain.png",
    axe: "axe.png",

    hologramShield: "hologramShield.png",
    frozenShield: "frozenShield.png",
    woodenShield: "woodenShield.png",
    garbageCanLid: "garbageCanLid.png",

    healthPotion: "healthPotion.png",
    manaPotion: "manaPotion.png",
    acidFlask: "acidFlask.png"
};

const SOLD_SPRITE_FILE = "sold.png";
let soldImage = null;

// call once in setup()
function loadItemImages() {
    const ids = Object.keys(ITEM_SPRITE_FILES);
    for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        itemImages[id] = loadImage(ITEM_SPRITE_FOLDER + ITEM_SPRITE_FILES[id],
            function () { },
            function () { itemImages[id] = null; });   // bad path: fall back to the placeholder
    }

    soldImage = loadImage(ITEM_SPRITE_FOLDER + SOLD_SPRITE_FILE,
        function () { },
        function () { soldImage = null; });   // no file: use the placeholder
}

function drawItemIcon(id, x, y, size) {
    const img = itemImages[id];
    if (img && img.width > 1) {
        image(img, x, y, size, size);
        return;
    }

    // placeholder: color by type, first letter in the middle
    // spells aren't in ITEMS, so look them up in the spellbook instead
    const isSpell = ITEMS[id] === undefined;
    const type = isSpell ? "spell" : ITEMS[id].type;
    const name = isSpell ? getSpell(id).name : ITEMS[id].name;
    if (type === "weapon") fill(190, 70, 70);
    else if (type === "shield") fill(70, 110, 200);
    else if (type === "spell" && getSpell(id).tier === "rare") fill(220, 150, 30);
    else if (type === "spell") fill(150, 60, 190);
    else fill(70, 170, 100);

    noStroke();
    rect(x, y, size, size, 8);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(size * 0.5);
    text(name.charAt(0).toUpperCase(), x + size / 2, y + size / 2);
}

function drawSoldIcon(x, y, size) {
    if (soldImage && soldImage.width > 1) {
        image(soldImage, x, y, size, size);
        return;
    }

    // placeholder if there's no sold sprite
    noStroke();
    fill(40, 30, 50);
    rect(x, y, size, size, 8);
    fill(200, 60, 60);
    textAlign(CENTER, CENTER);
    textSize(size * 0.3);
    text("SOLD", x + size / 2, y + size / 2);
}

function drawShelfItems() {
    for (let i = 0; i < shopStock.length && i < SHELF_SLOTS.length; i++) {
        const slot = SHELF_SLOTS[i];

        if (SHELF_DEBUG) {
            // outline so you can see where each slot sits
            noFill();
            stroke(255, 255, 0);
            rect(slot.x, slot.y, slot.size, slot.size);
            noStroke();
        }

        if (shopStock[i].sold) {
            drawSoldIcon(slot.x, slot.y, slot.size);   // bought items show the sold sprite
            continue;
        }
        drawItemIcon(shopStock[i].id, slot.x, slot.y, slot.size);
    }

    if (SHELF_DEBUG) {
        // hover over the shelf corners to read off real coordinates
        fill(255, 255, 0);
        textAlign(LEFT, BOTTOM);
        textSize(14);
        text(Math.round(mouseX) + ", " + Math.round(mouseY), mouseX + 10, mouseY - 6);
    }
}

// ---------- RNG ----------

// ONE place to connect your seeded mulberry32 stream.
// Must return a float from 0 (inclusive) to 1 (exclusive).
// Replace the GameRNG.next() call with whatever your GameRNG exposes.
function shopRandom() {
    if (typeof GameRNG !== "undefined" && typeof GameRNG.next === "function") {
        return GameRNG.next();
    }
    return Math.random();   // fallback so the shop still works if the hook isn't connected yet
}

function shopRandInt(max) {
    const n = Math.floor(shopRandom() * max);
    // guard: if the rng hook returns something outside 0..1, don't break the shuffle
    if (!(n >= 0 && n < max)) {
        return Math.floor(Math.random() * max);
    }
    return n;
}

// ---------- Stock ----------

// Removes and returns one random entry from the list, or null if it's empty
function shopTakeRandom(list) {
    if (list.length === 0) return null;
    return list.splice(shopRandInt(list.length), 1)[0];
}

// Spells for sale: only the player's mage, only ones with a price, only ones not known yet
function buildSpellPool() {
    const book = getSpellbook(getPlayerMage());
    const ids = Object.keys(book);
    const weak = [];
    const strong = [];
    const rare = [];
    for (let i = 0; i < ids.length; i++) {
        const spell = book[ids[i]];
        if (spell.price === undefined) continue;                     // starting spells aren't sold
        if (PlayerSpells.known.indexOf(ids[i]) !== -1) continue;     // already learned
        const entry = {
            id: ids[i], name: spell.name, price: spell.price,
            type: "spell", tier: spell.tier, description: spell.description, sold: false
        };
        if (spell.tier === "rare") rare.push(entry);
        else if (spell.tier === "strong") strong.push(entry);
        else weak.push(entry);
    }
    return { weak: weak, strong: strong, rare: rare };
}

function rollShopStock() {
    // copy the item pool, skipping anything already bought this run
    const pool = [];
    for (let i = 0; i < SHOP_ITEM_POOL.length; i++) {
        const entry = SHOP_ITEM_POOL[i];
        const boughtForever = shopPurchased[entry.id] === true &&
            SHOP_ONE_TIME_TYPES.includes(entry.type);
        if (!boughtForever) {
            pool.push({ ...entry, sold: false });
        }
    }

    shopStock = [];

    // spell slots first: 1 weak + 1 strong, or whatever is left once a tier runs out
    const spells = buildSpellPool();
    for (let i = 0; i < SHOP_SPELL_SLOTS; i++) {
        const preferStrong = (i % 2 === 1);
        let s = preferStrong ? shopTakeRandom(spells.strong) : shopTakeRandom(spells.weak);
        if (s === null) s = preferStrong ? shopTakeRandom(spells.weak) : shopTakeRandom(spells.strong);
        if (s !== null) shopStock.push(s);
    }

    // rare roll: a small chance each visit, and only if there's a rare left to learn
    if (spells.rare.length > 0 && shopRandom() < SHOP_RARE_CHANCE) {
        shopStock.push(shopTakeRandom(spells.rare));
    }

    // fill the rest with items (the pool can run low late in a run)
    while (shopStock.length < SHOP_ITEM_COUNT) {
        const item = shopTakeRandom(pool);
        if (item === null) break;
        shopStock.push(item);
    }

    shopState.mode = "menu";
    shopState.equipPage = 0;
    shopState.equipType = "weapon";
    shopMessage = "";
}

function showShopMessage(msg, good) {
    shopMessage = msg;
    shopMessageGood = good === true;
    shopMessageUntil = millis() + 1500;
}

// ---------- Layout ----------

// Item cards: 3x2 grid in the blank area, left of the buttons
function shopCardRect(i) {
    const col = i % SHOP_COLUMNS;
    const row = Math.floor(i / SHOP_COLUMNS);
    return { x: 40 + col * 235, y: 300 + row * 145, w: 220, h: 130 };
}

// Equip list rows: stacked in the same blank area
function equipRowRect(i) {
    return { x: 40, y: 300 + i * 40, w: 700, h: 36 };
}

// Buttons: right side, stacked
const SHOP_BUTTONS = {
    buy: { x: 780, y: 310, w: 180, h: 50 },
    equip: { x: 780, y: 380, w: 180, h: 50 },
    leave: { x: 780, y: 450, w: 180, h: 50 },
    back: { x: 780, y: 450, w: 180, h: 50 },     // same spot as Leave, shown while buying/equipping
    weapon: { x: 780, y: 300, w: 180, h: 50 },   // equip choice screen: 4 buttons, so packed tighter
    shield: { x: 780, y: 365, w: 180, h: 50 },
    spells: { x: 780, y: 430, w: 180, h: 50 },
    choiceBack: { x: 780, y: 495, w: 180, h: 50 },
    save: { x: 780, y: 520, w: 180, h: 50 },     // only in the special shop after a boss, under Leave
    prev: { x: 780, y: 310, w: 180, h: 50 },     // only shown on the equip list with 2+ pages
    next: { x: 780, y: 380, w: 180, h: 50 }
};

// ---------- Equip helpers ----------

// Owned equipment of ONE type ("weapon", "shield" or "spell"), rebuilt each call so it never goes stale
function getEquipList(type) {
    if (type === "spell") return PlayerSpells.known.slice();   // every spell you know, in learn order

    const ids = Object.keys(ITEMS);
    const list = [];
    for (let i = 0; i < ids.length; i++) {
        if (isEquippable(ids[i]) && ITEMS[ids[i]].type === type &&
            Inventory.count(ids[i]) >= 1) {
            list.push(ids[i]);
        }
    }
    return list;
}

function equipPageCount(type) {
    return Math.max(1, Math.ceil(getEquipList(type).length / EQUIP_PER_PAGE));
}

function equippedName(slot) {
    const id = PlayerStats.equipment[slot];
    return (id === null || id === undefined) ? "none" : ITEMS[id].name;
}

// ---- Helpers so the equip list works for both items and spells ----

function equipEntryName(type, id) {
    return type === "spell" ? getSpell(id).name : ITEMS[id].name;
}

function equipEntryDetail(type, id) {
    if (type === "spell") {
        const spell = getSpell(id);
        let detail = spell.mana_cost + " MP   " + spell.hp_cost + " HP";
        if (spell.cooldown > 0) detail += "   CD " + spell.cooldown;
        if (spell.extraTurn === true) detail += "   +1 turn";
        return detail;
    }
    return bonusText(id);
}

function isEntryEquipped(type, id) {
    if (type === "spell") return PlayerSpells.equipped.indexOf(id) !== -1;
    return PlayerStats.equipment[type] === id;
}

function bonusText(itemId) {
    const bonuses = ITEMS[itemId].bonuses;
    const keys = Object.keys(bonuses);
    let s = "";
    for (let i = 0; i < keys.length; i++) {
        const v = bonuses[keys[i]];
        s += (i > 0 ? "   " : "") + keys[i] + " " + (v >= 0 ? "+" : "") + v;
    }
    return s;
}

// ---------- Actions ----------

// Handles whatever the buttons set shopState.mode to
function processShopAction() {
    const mode = shopState.mode;

    if (mode.startsWith("buy:")) {
        const i = parseInt(mode.split(":")[1]);
        const item = shopStock[i];

        if (item === undefined) {
            shopState.mode = "buying";
        } else if (item.sold) {
            showShopMessage("Already sold!");
            shopState.mode = "buying";   // stay so they can pick another item
            window._btnIndex = i;        // keep the cursor on the same card
        } else if (item.type === "spell") {
            // spells go into the spellbook, not the inventory
            if (Gold.subtract(item.price)) {
                item.sold = true;
                shopPurchased[item.id] = true;
                PlayerSpells.learn(item.id);     // auto-equips if a slot is free
                showShopMessage("Learned " + item.name + "!");
            } else {
                showShopMessage("Not enough gold!");
            }
            shopState.mode = "menu";
        } else if (ITEMS[item.id] === undefined) {
            // id doesn't match your ITEMS table, so don't take the gold
            showShopMessage("Unknown item id: " + item.id);
            shopState.mode = "menu";
        } else if (Gold.subtract(item.price)) {
            item.sold = true;
            shopPurchased[item.id] = true;   // never offered again this run
            shopState.mode = "menu";         // reset first so a bad inventory call can't freeze the buttons
            try {
                Inventory.add(item.id);
                showShopMessage("Purchased " + item.name + "!");
            } catch (err) {
                console.error(err);
                showShopMessage("Inventory error: " + err.message);
            }
        } else {
            showShopMessage("Not enough gold!");
            shopState.mode = "menu";
        }
    }
    else if (mode.startsWith("pick:")) {
        // chose Weapon or Shield on the equip choice screen
        shopState.equipType = mode.split(":")[1];
        shopState.equipPage = 0;
        shopState.mode = "equipList";
    }
    else if (mode.startsWith("equip:")) {
        const row = parseInt(mode.split(":")[1]);
        const list = getEquipList(shopState.equipType);
        const id = list[shopState.equipPage * EQUIP_PER_PAGE + row];

        if (shopState.equipType === "spell") {
            // spells toggle on/off (4 slots), so the list can hold several EQUIPPED tags
            if (id !== undefined) {
                const msg = PlayerSpells.toggleEquip(id);
                if (msg !== "") showShopMessage(msg);
            }
        } else if (id === undefined || !PlayerStats.equip(id)) {
            showShopMessage("Couldn't equip that!");
        }
        // stay on the list: the EQUIPPED tag moves to the chosen item
        shopState.mode = "equipList";
        window._btnIndex = row;      // keep the cursor on the same row
    }
    else if (mode === "equipPrev") {
        shopState.equipPage--;
        shopState.mode = "equipList";
    }
    else if (mode === "equipNext") {
        shopState.equipPage++;
        shopState.mode = "equipList";
    }
    else if (mode === "save") {
        if (saveGame()) showShopMessage("Game saved!", true);
        else showShopMessage("Couldn't save!");
        shopState.mode = "menu";
        window._btnIndex = 3;        // keep the cursor on Save
    }
}

// ---------- Drawing ----------

function drawShopCards() {
    if (shopStock.length === 0) {
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(24);
        text("Sold out! Come back after your next fight.", 400, 400);
        return;
    }

    for (let i = 0; i < shopStock.length; i++) {
        const item = shopStock[i];
        const r = shopCardRect(i);

        noStroke();
        fill(item.sold ? 50 : 70, item.sold ? 35 : 40, item.sold ? 60 : 90);
        if (item.tier === "rare" && !item.sold) {
            stroke(255, 200, 60);   // gold border so a rare stands out
            strokeWeight(3);
        }
        rect(r.x, r.y, r.w, r.h, 8);
        noStroke();
        strokeWeight(1);

        fill(255);
        textAlign(CENTER, CENTER);
        if (item.type === "spell") {
            // spells also show what they do (cooldown, extra turn...) so you know what you're paying for
            textSize(18);
            text(item.name, r.x + r.w / 2, r.y + 20);
            textSize(13);
            text(item.tier + " spell", r.x + r.w / 2, r.y + 42);
            textSize(12);
            textAlign(CENTER, TOP);
            text(item.description, r.x + 10, r.y + 56, r.w - 20, 44);
            textAlign(CENTER, CENTER);
        } else {
            textSize(20);
            text(item.name, r.x + r.w / 2, r.y + 35);
            textSize(14);
            text(item.type, r.x + r.w / 2, r.y + 65);
        }

        fill(212, 175, 55);
        textSize(18);
        text(item.sold ? "SOLD" : item.price + " gold", r.x + r.w / 2, r.y + (item.type === "spell" ? 116 : 100));
    }
}

// Weapon / Shield choice screen (the buttons are on the right)
function drawEquipChoice() {
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(26);
    text("What do you want to equip?", 400, 330);

    textSize(20);
    fill(212, 175, 55);
    text("Weapon: " + equippedName("weapon"), 400, 400);
    text("Shield: " + equippedName("shield"), 400, 440);
    text("Spells: " + PlayerSpells.equipped.length + " / " + MAX_EQUIPPED_SPELLS, 400, 480);
}

function drawEquipList() {
    const type = shopState.equipType;
    const list = getEquipList(type);
    const pages = equipPageCount(type);

    // clamp in case the list shrank
    if (shopState.equipPage > pages - 1) shopState.equipPage = pages - 1;
    if (shopState.equipPage < 0) shopState.equipPage = 0;

    // header showing what's equipped right now, on a dark strip so it reads over the art
    noStroke();
    fill(0, 0, 0, 150);
    rect(30, 268, 330, 28, 6);
    fill(255);
    textAlign(LEFT, CENTER);
    textSize(18);
    if (type === "spell") {
        text("Equipped spells: " + PlayerSpells.equipped.length + " / " + MAX_EQUIPPED_SPELLS, 42, 282);
    } else {
        text("Equipped " + type + ": " + equippedName(type), 42, 282);
    }

    if (list.length === 0) {
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(22);
        text("You don't own any " + type + "s", 400, 400);
    }

    const start = shopState.equipPage * EQUIP_PER_PAGE;
    for (let i = 0; i < EQUIP_PER_PAGE && start + i < list.length; i++) {
        const id = list[start + i];
        const r = equipRowRect(i);
        const isEquipped = isEntryEquipped(type, id);

        noStroke();
        fill(isEquipped ? color(90, 60, 110) : color(70, 40, 90));
        rect(r.x, r.y, r.w, r.h, 8);

        fill(255);
        textAlign(LEFT, CENTER);
        textSize(18);
        text(equipEntryName(type, id), r.x + 15, r.y + r.h / 2);
        textSize(14);
        text(equipEntryDetail(type, id), r.x + 260, r.y + r.h / 2);

        if (isEquipped) {
            fill(212, 175, 55);
            textAlign(RIGHT, CENTER);
            textSize(16);
            text("EQUIPPED", r.x + r.w - 15, r.y + r.h / 2);
        }
    }

    if (pages > 1) {
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(16);
        text("Page " + (shopState.equipPage + 1) + " / " + pages, 870, 290);
    }
}

function drawShopScreen() {
    gameState.bossShopRedirect = false;   // we made it to the shop, so the boss redirect is used up
    // if the shop wasn't drawn last frame, we just entered it, so roll fresh stock
    if (shopStock === null || shopLastFrame !== frameCount - 1) rollShopStock();
    shopLastFrame = frameCount;

    processShopAction();

    // fill the whole canvas first so the strip under the image matches
    background(30, 10, 40);
    image(shopBg, 0, 0, width, 500);

    drawShelfItems();

    if (gameState.bossShopPending) {
        noStroke();
        fill(0, 0, 0, 150);
        rect(300, 8, 400, 34, 8);
        fill(212, 175, 55);
        textAlign(CENTER, CENTER);
        textSize(20);
        text("BOSS DEFEATED - SAVE POINT", 500, 25);
    }

    // cards are hidden on the equip screens
    const inEquipScreens = shopState.mode === "equipChoice" || shopState.mode === "equipList";
    if (!inEquipScreens) {
        drawShopCards();
    }

    if (shopState.mode === "menu") {
        // draw the 3 buttons, then register them in order: Buy, Equip, Leave
        drawShopButton(SHOP_BUTTONS.buy, "BUY", color(50, 160, 70));
        drawShopButton(SHOP_BUTTONS.equip, "EQUIP", color(60, 100, 200));
        drawShopButton(SHOP_BUTTONS.leave, "LEAVE", color(200, 50, 50));

        const b = SHOP_BUTTONS;
        manageScreenButton(b.buy.x, b.buy.y, b.buy.w, b.buy.h,
            shopState, "mode", "menu", "buying");
        manageScreenButton(b.equip.x, b.equip.y, b.equip.w, b.equip.h,
            shopState, "mode", "menu", "equipChoice");
        manageScreenButton(b.leave.x, b.leave.y, b.leave.w, b.leave.h,
            gameState, "screen", "shop", "battle");

        // Save only exists in the special shop after a boss (registered last, so Down reaches it after Leave)
        if (gameState.bossShopPending) {
            drawShopButton(SHOP_BUTTONS.save, "SAVE", color(212, 175, 55));
            manageScreenButton(b.save.x, b.save.y, b.save.w, b.save.h,
                shopState, "mode", "menu", "save");
        }
    }
    else if (shopState.mode === "buying") {
        // every card is a button, in card order
        for (let i = 0; i < shopStock.length; i++) {
            const r = shopCardRect(i);
            manageScreenButton(r.x, r.y, r.w, r.h,
                shopState, "mode", "buying", "buy:" + i);
        }

        // Back button last, so Up/Down reaches it after the last card
        drawShopButton(SHOP_BUTTONS.back, "BACK", color(120, 120, 130));
        const k = SHOP_BUTTONS.back;
        manageScreenButton(k.x, k.y, k.w, k.h,
            shopState, "mode", "buying", "menu");
    }
    else if (shopState.mode === "equipChoice") {
        drawEquipChoice();

        drawShopButton(SHOP_BUTTONS.weapon, "WEAPON", color(60, 100, 200));
        drawShopButton(SHOP_BUTTONS.shield, "SHIELD", color(60, 100, 200));
        drawShopButton(SHOP_BUTTONS.spells, "SPELLS", color(150, 60, 190));
        drawShopButton(SHOP_BUTTONS.choiceBack, "BACK", color(120, 120, 130));

        const w = SHOP_BUTTONS.weapon;
        const s = SHOP_BUTTONS.shield;
        const m = SHOP_BUTTONS.spells;
        const k = SHOP_BUTTONS.choiceBack;
        manageScreenButton(w.x, w.y, w.w, w.h,
            shopState, "mode", "equipChoice", "pick:weapon");
        manageScreenButton(s.x, s.y, s.w, s.h,
            shopState, "mode", "equipChoice", "pick:shield");
        manageScreenButton(m.x, m.y, m.w, m.h,
            shopState, "mode", "equipChoice", "pick:spell");
        manageScreenButton(k.x, k.y, k.w, k.h,
            shopState, "mode", "equipChoice", "menu");   // back to Buy / Equip / Leave
    }
    else if (shopState.mode === "equipList") {
        drawEquipList();

        const type = shopState.equipType;
        const list = getEquipList(type);
        const pages = equipPageCount(type);
        const start = shopState.equipPage * EQUIP_PER_PAGE;

        // rows on this page, in order
        for (let i = 0; i < EQUIP_PER_PAGE && start + i < list.length; i++) {
            const r = equipRowRect(i);
            manageScreenButton(r.x, r.y, r.w, r.h,
                shopState, "mode", "equipList", "equip:" + i);
        }

        // Prev / Next only when there is more than one page
        if (pages > 1) {
            drawShopButton(SHOP_BUTTONS.prev, "PREV", color(60, 100, 200));
            drawShopButton(SHOP_BUTTONS.next, "NEXT", color(60, 100, 200));
            const p = SHOP_BUTTONS.prev;
            const n = SHOP_BUTTONS.next;
            manageScreenButton(p.x, p.y, p.w, p.h,
                shopState, "mode", "equipList", "equipPrev");
            manageScreenButton(n.x, n.y, n.w, n.h,
                shopState, "mode", "equipList", "equipNext");
        }

        // Back last, so Down reaches it after everything else
        drawShopButton(SHOP_BUTTONS.back, "BACK", color(120, 120, 130));
        const k = SHOP_BUTTONS.back;
        manageScreenButton(k.x, k.y, k.w, k.h,
            shopState, "mode", "equipList", "equipChoice");   // back to Weapon / Shield
    }

    // temporary message
    if (millis() < shopMessageUntil) {
        noStroke();
        fill(shopMessageGood ? color(120, 255, 140) : color(255, 90, 90));
        textAlign(CENTER, CENTER);
        textSize(24);
        text(shopMessage, 500, 282);
    }
}

function drawShopButton(r, label, c) {
    noStroke();
    fill(c);
    rect(r.x, r.y, r.w, r.h, 8);

    fill(255);
    textSize(24);
    textAlign(CENTER, CENTER);
    text(label, r.x + r.w / 2, r.y + r.h / 2);
}