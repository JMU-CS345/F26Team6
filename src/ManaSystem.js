// ---------- MANA DATA ----------
// Only the player has mana. Enemies don't.
let playerMana = { mp: 200, maxMp: 200 };

// ---------- MANA FUNCTIONS ----------
function hasMana(cost) {
    return playerMana.mp >= cost;
}

// Spends mana if there's enough. Returns true if it worked, false if not.
function spendMana(cost) {
    if (!hasMana(cost)) return false;
    playerMana.mp -= cost;
    return true;
}

function restoreMana(amount) {
    playerMana.mp = min(playerMana.maxMp, playerMana.mp + amount);   // can't go above max
}

// call this when a battle starts
function resetBattleMana() {
    playerMana.mp = playerMana.maxMp;
}

// ---------- MANA BAR ----------
function drawManaBar(x, y, w, h) {
    push();

    // empty bar (the dark background)
    fill(60);
    rect(x, y, w, h);

    // filled part, sized by how much mana is left
    const ratio = playerMana.mp / playerMana.maxMp;
    fill(60, 120, 230);   // blue
    rect(x, y, w * ratio, h);

    // "mp / maxMp" label
    fill(255);
    textAlign(LEFT, CENTER);
    textSize(14);
    text(playerMana.mp + " / " + playerMana.maxMp, x + 6, y + h / 2);

    pop();
}

// Player mana bar using the mag_infobar art (sparkle icon + framed slot).
// bottomY = where the bottom edge of the frame should sit (before UI_SHIFT_Y is added).
function drawPlayerManaBar(x, bottomY, w) {
    const h = w * magInfobar.height / magInfobar.width;
    const y = bottomY + UI_SHIFT_Y - h;

    push();
    image(magInfobar, x, y, w, h);

    // The black slot inside the frame, as fractions of the image.
    // Same estimates as the HP bar, so tweak them by eye.
    const slotX = x + w * 0.04;
    const slotY = y + h * 0.62;
    const slotW = w * 0.92;
    const slotH = h * 0.22;

    const ratio = playerMana.mp / playerMana.maxMp;
    fill(60, 120, 230);   // blue
    noStroke();
    rect(slotX, slotY, slotW * ratio, slotH);

    fill(255);
    textAlign(LEFT, CENTER);
    textSize(14);
    text(playerMana.mp + " / " + playerMana.maxMp, slotX + 6, slotY + slotH / 2);
    pop();
}