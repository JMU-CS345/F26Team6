// MageSelect.js: the mage select screen.
// The title screen's Start button sends you here. Picking a mage sets it for the
// whole run, resets the run, and sends you to the battlefield.

// Left to right. Colors match the mage: purple, blue, red.
const MAGE_CHOICES = [
    { id: "mind", name: "MIND", color: [150, 60, 190], blurb: ["Not friendly to beginners", "relies on control"] },
    { id: "ice", name: "ICE", color: [50, 130, 230], blurb: ["Fragile, but high MP", "and freezes enemies"] },
    { id: "fire", name: "FIRE", color: [210, 60, 50], blurb: ["Highly survivable, spells", "cost HP and burn"] }
];

// Flip mind to true once it has stats in MAGE_BASE_STATS, a spellbook in getSpellbook(),
// and starting spells in STARTING_SPELLS. Until then, picking it would crash the game.
const MAGE_SELECT_READY = { fire: true, ice: true, mind: true };

// Stats shown on each card: label and the key in MAGE_BASE_STATS
const MAGE_CARD_STATS = [
    { label: "HP", key: "maxHp" },
    { label: "Mana", key: "maxMana" },
    { label: "Attack", key: "attack" },
    { label: "Defense", key: "defense" },
    { label: "Speed", key: "speed" }
];

const MAGE_CARD = { y: 140, w: 250, h: 330, gap: 45 };
const MAGE_BACK_BUTTON = { x: 410, y: 520, w: 180, h: 50 };

// Buttons set choice to a mage id, the screen handles it next frame (same trick as the shop)
let mageSelectState = { choice: "menu" };
let mageSelectMessage = "";
let mageSelectMessageUntil = 0;

function mageCardRect(i) {
    const totalW = MAGE_CHOICES.length * MAGE_CARD.w + (MAGE_CHOICES.length - 1) * MAGE_CARD.gap;
    return {
        x: (width - totalW) / 2 + i * (MAGE_CARD.w + MAGE_CARD.gap),
        y: MAGE_CARD.y, w: MAGE_CARD.w, h: MAGE_CARD.h
    };
}

// Locks in the mage for the run and starts it. Add your own run-reset calls here
// (gold, inventory, fight counter, player hp/mana) if they aren't reset elsewhere.
function startRunAsMage(mage) {
    PlayerStats.mage = mage;
    PlayerStats.unequip("weapon");
    PlayerStats.unequip("shield");
    PlayerSpells.reset(mage);      // gives the mage's starting spell, clears the old ones
    resetShopProgress();           // so the shop rolls this mage's spells
    gameState.screen = "battle";
}

// Handles whatever a button set choice to. Returns true if it left this screen.
function processMageSelectAction() {
    const choice = mageSelectState.choice;
    if (choice === "menu") return false;
    mageSelectState.choice = "menu";

    if (!MAGE_SELECT_READY[choice]) {
        mageSelectMessage = "That mage isn't ready yet!";
        mageSelectMessageUntil = millis() + 1500;
        return false;
    }
    startRunAsMage(choice);
    return true;
}

function drawMageCard(i) {
    const mage = MAGE_CHOICES[i];
    const r = mageCardRect(i);
    const c = mage.color;
    const ready = MAGE_SELECT_READY[mage.id];
    const hover = mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h;
    const shade = !ready ? 0.45 : (hover ? 1 : 0.8);

    push();
    stroke(255, 255, 255, hover ? 255 : 90);
    strokeWeight(3);
    fill(c[0] * shade, c[1] * shade, c[2] * shade);
    rect(r.x, r.y, r.w, r.h, 12);
    noStroke();

    // name and one-line description
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(40);
    text(mage.name, r.x + r.w / 2, r.y + 50);
    textSize(16);
    text(mage.blurb[0], r.x + r.w / 2, r.y + 105);
    text(mage.blurb[1], r.x + r.w / 2, r.y + 128);

    // stats
    const stats = MAGE_BASE_STATS[mage.id];
    for (let s = 0; s < MAGE_CARD_STATS.length; s++) {
        const rowY = r.y + 185 + s * 26;
        textSize(18);
        textAlign(LEFT, CENTER);
        text(MAGE_CARD_STATS[s].label, r.x + 40, rowY);
        textAlign(RIGHT, CENTER);
        text(stats === undefined ? "???" : stats[MAGE_CARD_STATS[s].key], r.x + r.w - 40, rowY);
    }
    pop();
}

function drawMageSelectScreen() {
    if (processMageSelectAction()) return;   // picked a mage: we're on the battle screen now

    background(35, 35, 50);

    push();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(40);
    text("CHOOSE YOUR MAGE", width / 2, 70);
    textSize(18);
    fill(180);
    text("Your choice lasts the whole run", width / 2, 108);
    pop();

    // cards are the buttons, in order: Mind, Ice, Fire
    for (let i = 0; i < MAGE_CHOICES.length; i++) {
        drawMageCard(i);
    }
    for (let i = 0; i < MAGE_CHOICES.length; i++) {
        const r = mageCardRect(i);
        manageScreenButton(r.x, r.y, r.w, r.h,
            mageSelectState, "choice", "menu", MAGE_CHOICES[i].id);
    }

    // Back last, so Down reaches it after the last card
    const b = MAGE_BACK_BUTTON;
    push();
    noStroke();
    fill(120, 120, 130);
    rect(b.x, b.y, b.w, b.h, 8);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(24);
    text("BACK", b.x + b.w / 2, b.y + b.h / 2);
    pop();
    manageScreenButton(b.x, b.y, b.w, b.h,
        gameState, "screen", "mageSelect", "title");

    // temporary message
    if (millis() < mageSelectMessageUntil) {
        push();
        noStroke();
        fill(255, 90, 90);
        textAlign(CENTER, CENTER);
        textSize(22);
        text(mageSelectMessage, width / 2, 497);
        pop();
    }
}