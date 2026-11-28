// Battle screen entry point.
// Called when gameState.screen === "battle"
function drawBattleScreen() {
    updateBattle();
    const shake = getSpellShake();
    translate(shake.x, shake.y);
    updateEnemyAnimations();

    background(200, 140, 90);

    push();
    applyScreenShake();   // everything drawn inside this push shakes

    textSize(18);
    textAlign(LEFT, TOP);

    image(fireMage, 120, 180, 120, 120);
    drawEnemies();
    drawEnemyAnimationEffects();

    updateAndDrawSpellAnimations();
    drawAttackMenu();
    drawHealthBar(50, 330, 250, 20, player);
    drawManaBar(50, 310, 250, 20);
    drawEnemyHealthBars();

    drawTurnInfo();
    pop();

    drawBattleBanner();   // last = on top, outside the shake so it stays readable
}

function drawEnemies() {
    for (let i = 0; i < battleEnemies.length; i++) {
        const e = battleEnemies[i];
        if (isDead(e)) continue;                 // dead enemies disappear

        const img = enemyImages[e.type];
        const size = e.size === "big" ? 160 : 90;
        const x = 450 + i * 130;
        const anim = getEnemyAnimTransform(i);   // movement, squash/stretch and spin while attacking

        push();
        translate(x + size / 2 + anim.dx, 200 + size + anim.dy);   // the enemy's feet
        scale(anim.sx, anim.sy);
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

        if (i === targetIndex) {
            image(
                enemyTargetCursor,
                x + size / 2 - 12,
                170,
                24,
                24
            );
        }
    }
}

// One health bar per enemy, stacked top to bottom in spawn order
function drawEnemyHealthBars() {
    const barX = 615;
    const barY = 370;
    const barW = 300;
    const barH = 20;
    const spacing = 26;                          // bar height + a 6px gap

    getTargetEnemy();                            // keeps targetIndex pointing at a living enemy

    for (let i = 0; i < battleEnemies.length; i++) {
        const y = barY + i * spacing;
        drawHealthBar(barX, y, barW, barH, battleEnemies[i]);

        // small marker showing which enemy is currently targeted
        if (i === targetIndex) {
            push();
            fill(255);
            textAlign(RIGHT, CENTER);
            text(">", barX - 6, y + barH / 2);
            pop();
        }
    }
}