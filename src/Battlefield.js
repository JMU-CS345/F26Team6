// Battle screen entry point.
// Called when gameState.screen === "battle"
const GROUND_Y = 290;   // where everyone's feet go (smaller = higher)

function drawBattleScreen() {
    updateBattle();
    const shake = getSpellShake();
    translate(shake.x, shake.y);
    const slimeShake = getSlimeBossShake();   // Body Slam impact
    translate(slimeShake.x, slimeShake.y);
    updateEnemyAnimations();

    background(200, 140, 90);
    image(getBattleBackground(), -15, -15, width + 30, height + 30);   // a bit oversized so screen shake doesn't show the edges
    push();
    applyScreenShake();   // everything drawn inside this push shakes

    textSize(18);
    textAlign(LEFT, TOP);

    const dash = getMageDashOffset();
    image(getPlayerSprite(), 120 + dash.x, GROUND_Y - 120 + dash.y, 120, 120);
    drawEnemies();
    drawEnemyAnimationEffects();
    updateAndDrawSlimeBossAnimations();   // Goop, Regrowth wave, split halves
    updateAndDrawDeathBossAnimations();   // Death: scythes, ghosts, Lights Out, burst

    updateAndDrawSpellAnimations();
    drawAttackMenu();
    drawPlayerManaBar(50, 292, 250);
    drawPlayerHpBar(50, 351, 250);
    drawEnemyHealthBars();

    drawTurnInfo();
    pop();

    drawSlimeBossOverlay();   // black screen during the boss split
    drawDeathBossOverlay();   // Death: charge vignette, burst flash, Lights Out blackout
    drawBattleBanner();   // last = on top, outside the shake so it stays readable
}

// Death's fight has its own background. The image loads the first time it's needed,
// and the normal background shows until it's ready.
let cathedralBg = null;

function getBattleBackground() {
    if (!isDeathFight()) return battleBg;
    if (cathedralBg === null) {
        cathedralBg = loadImage("assets_NEW/cathedral_bg.png");
    }
    return cathedralBg.width > 1 ? cathedralBg : battleBg;
}

// How big an enemy is drawn. drawEnemies, SlimeBossAnimations.js and DeathBossAnimations.js all use this,
// so the boss animations always line up with the sprites.
function getEnemyDrawSize(e) {
    if (e.slimeTier === "mound") return 240;    // huge
    if (e.slimeTier === "medium") return 120;   // half
    if (e.slimeTier === "small") return 60;     // quarter
    return e.size === "big" ? 160 : 90;         // everyone else
}

function drawEnemies() {
    for (let i = 0; i < battleEnemies.length; i++) {
        const e = battleEnemies[i];
        if (isDead(e) && !deathBossWillBurst(e)) continue;   // dead enemies disappear (Death stays until his burst plays)
        if (e.splitting || e.hiddenByBossAnim) continue; // boss animation draws it instead

        const img = enemyImages[e.type];
        const size = getEnemyDrawSize(e);
        const x = 450 + i * 130;

        // click an enemy to target it (only on your turn)
        if (mouseIsPressed && isPlayerTurn() &&
            mouseX > x && mouseX < x + size &&
            mouseY > GROUND_Y - size && mouseY < GROUND_Y) {
            targetIndex = i;
        }

        const anim = getEnemyAnimTransform(i);   // movement, squash/stretch and spin while attacking

        push();
        translate(x + size / 2 + anim.dx, GROUND_Y + anim.dy);   // the enemy's feet
        const swell = getSlimeSwellScale(e);     // 1 unless the Slime Mound is swollen
        scale(anim.sx * swell, anim.sy * swell);
        translate(0, -size / 2);                 // spin around the enemy's middle
        rotate(anim.rot);
        translate(0, size / 2);
        if (img) {
            image(img, -size / 2, -size, size, size);
        } else {
            fill(200, 50, 50);                   // placeholder box for enemies without art yet
            rect(-size / 2, -size, size, size);
        }
        pop();

        if (e.type === "death-boss") {
            drawDeathBossExtras(e, i);           // orbiting scythes + red glow
        }

        if (i === targetIndex) {
            const curW = 24;
            const curH = curW * enemyTargetCursor.height / enemyTargetCursor.width;
            image(
                enemyTargetCursor,
                x + size / 2 - curW / 2,
                GROUND_Y - size - 6 - curH,   // just above the enemy's head
                curW,
                curH
            );
        }
    }
}

// Moves the target left (-1) or right (+1), skipping dead enemies and wrapping around
function cycleTarget(direction) {
    const count = battleEnemies.length;
    if (count === 0) return;

    let index = targetIndex;
    for (let step = 0; step < count; step++) {
        index = (index + direction + count) % count;
        if (!isDead(battleEnemies[index])) {
            targetIndex = index;
            return;
        }
    }
}

// One small health bar centred under each enemy
function drawEnemyHealthBars() {
    const barW = 90;                             // wider than this and neighbouring bars can touch
    const barH = 14;
    const barY = GROUND_Y + 10;                  // just below everyone's feet

    getTargetEnemy();                            // keeps targetIndex pointing at a living enemy

    for (let i = 0; i < battleEnemies.length; i++) {
        const e = battleEnemies[i];
        if (isDead(e) || e.splitting || e.hiddenByBossAnim) continue;

        const size = getEnemyDrawSize(e);
        const centerX = 450 + i * 130 + size / 2;   // same position drawEnemies uses

        push();
        textSize(11);                            // in case the bar writes text on itself
        drawHealthBar(centerX - barW / 2, barY, barW, barH, e);
        pop();
    }

    // controls hint while it's your turn
    if (isPlayerTurn()) {
        push();
        fill(255);
        textSize(14);
        textAlign(LEFT, TOP);
        text("◀ ▶ or click to change target", 615, 370);
        pop();
    }
}