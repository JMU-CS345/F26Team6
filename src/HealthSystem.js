// ---------- HEALTH DATA ----------
let player = { hp: 400, maxHp: 200 };
let targetIndex = 0;

// ---------- HEALTH FUNCTIONS ----------
function damage(target, amount) {
    target.hp = max(0, target.hp - amount);                // can't go below 0

    if (allEnemiesDead()) {
        endBattle();
    }
}

function heal(target, amount) {
    target.hp = min(target.maxHp, target.hp + amount);     // can't go above max
}

function isDead(target) {
    return target.hp <= 0;
}

function enemyMaxHp(size) {
    return size === "big" ? 100 : 30;
}

// returns the enemy currently being targeted, skipping dead ones (null if all dead)
function getTargetEnemy() {
    for (let i = 0; i < battleEnemies.length; i++) {
        const idx = (targetIndex + i) % battleEnemies.length;
        if (!isDead(battleEnemies[idx])) {
            targetIndex = idx;
            return battleEnemies[idx];
        }
    }
    return null;
}

function allEnemiesDead() {
    return getTargetEnemy() === null;
}

// ---------- HEALTH BAR ----------
function drawHealthBar(x, y, w, h, target) {
    push();

    // empty bar (the dark background)
    fill(60);
    rect(x, y, w, h);

    // filled part, sized by how much health is left
    const ratio = target.hp / target.maxHp;

    if (ratio > 0.5) fill(80, 200, 80);          // green
    else if (ratio > 0.25) fill(230, 200, 50);   // yellow
    else fill(210, 60, 60);                      // red

    rect(x, y, w * ratio, h);

    // "hp / maxHp" label
    fill(255);
    textAlign(LEFT, CENTER);
    textSize(14);
    text(target.hp + " / " + target.maxHp, x + 6, y + h / 2);

    pop();
}

// Player HP bar using the hp_infobar art (heart icon + framed slot).
// bottomY = where the bottom edge of the frame should sit (before UI_SHIFT_Y is added).
function drawPlayerHpBar(x, bottomY, w) {
    const h = w * hpInfobar.height / hpInfobar.width;
    const y = bottomY + UI_SHIFT_Y - h;

    push();
    image(hpInfobar, x, y, w, h);

    // The black slot inside the frame, as fractions of the image.
    // These are estimates, so tweak them by eye.
    const slotX = x + w * 0.04;
    const slotY = y + h * 0.62;
    const slotW = w * 0.92;
    const slotH = h * 0.22;

    const ratio = player.hp / player.maxHp;
    if (ratio > 0.5) fill(80, 200, 80);
    else if (ratio > 0.25) fill(230, 200, 50);
    else fill(210, 60, 60);
    noStroke();
    rect(slotX, slotY, slotW * ratio, slotH);

    fill(255);
    textAlign(LEFT, CENTER);
    textSize(14);
    text(player.hp + " / " + player.maxHp, slotX + 6, slotY + slotH / 2);
    pop();
}