// Battle screen entry point.
// Called when gameState.screen === "battle"
function drawBattleScreen() {
    updateBattle();
    const shake = getSpellShake();
    translate(shake.x, shake.y);
    const slimeShake = getSlimeBossShake();   // Body Slam impact
    translate(slimeShake.x, slimeShake.y);
    updateEnemyAnimations();

    background(200, 140, 90);
    image(battleBg, -15, -15, width + 30, height + 30);   // a bit oversized so screen shake doesn't show the edges
    push();
    applyScreenShake();   // everything drawn inside this push shakes

    textSize(18);
    textAlign(LEFT, TOP);

    const dash = getMageDashOffset();

    if (activeWeaponAnim !== null && activeWeaponAnim.weaponId !== "boomerang") {
        const enemy = getEnemyPoint(targetIndex);

        if (enemy !== null) {
            const t = activeWeaponAnim.frame / activeWeaponAnim.duration;
            const swing = Math.sin(t * Math.PI);
            const distance = enemy.x - enemy.size / 2 - (MAGE_X + MAGE_SIZE) + 10;

            dash.x = swing * distance;
        }
    }

    image(getPlayerSprite(), 120 + dash.x, 180 + dash.y, 120, 120);
    drawEquippedWeapon(dash);
    drawEnemies();
    drawEnemyAnimationEffects();
    updateAndDrawSlimeBossAnimations();   // Goop, Regrowth wave, split halves

    updateAndDrawSpellAnimations();
    drawAttackMenu();
    drawPlayerManaBar(50, 292, 250);
    drawPlayerHpBar(50, 351, 250);
    drawEnemyHealthBars();

    drawTurnInfo();
    pop();

    drawSlimeBossOverlay();   // black screen during the boss split
    drawBattleBanner();   // last = on top, outside the shake so it stays readable
}

// How big an enemy is drawn. drawEnemies and SlimeBossAnimations.js both use this,
// so the boss animations always line up with the sprites.
function getEnemyDrawSize(e) {
    return e.size === "big" ? 160 : 90;
}

function drawEnemies() {
    for (let i = 0; i < battleEnemies.length; i++) {
        const e = battleEnemies[i];
        if (isDead(e)) continue;                 // dead enemies disappear
        if (e.splitting || e.hiddenByBossAnim) continue; // boss animation draws it instead

        const img = enemyImages[e.type];
        const size = getEnemyDrawSize(e);
        const x = 450 + i * 130;

        // click an enemy to target it (only on your turn)
        if (mouseIsPressed && isPlayerTurn() &&
            mouseX > x && mouseX < x + size &&
            mouseY > 200 && mouseY < 200 + size) {
            targetIndex = i;
        }

        const anim = getEnemyAnimTransform(i);   // movement, squash/stretch and spin while attacking

        push();
        translate(x + size / 2 + anim.dx, 200 + size + anim.dy);   // the enemy's feet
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

        if (i === targetIndex) {
            const curW = 24;
            const curH = curW * enemyTargetCursor.height / enemyTargetCursor.width;
            image(
                enemyTargetCursor,
                x + size / 2 - curW / 2,
                194 - curH,          // bottom of the arrow stays where it was (y = 194)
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

// One health bar per enemy, stacked top to bottom in spawn order
function drawEnemyHealthBars() {
    const barX = 615;
    const barY = 370;
    const barW = 300;
    const barH = 20;
    const spacing = 26;                          // bar height + a 6px gap

    getTargetEnemy();                            // keeps targetIndex pointing at a living enemy

    // controls hint while it's your turn
    if (isPlayerTurn()) {
        push();
        fill(255);
        textSize(14);
        textAlign(LEFT, BOTTOM);
        text("◀ ▶ or click to change target", barX, barY - 6);
        pop();
    }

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

function drawEquippedWeapon(dash) {

    const weaponId =
        PlayerStats.equipment.weapon;

    if (
        weaponId === null ||
        weaponImages[weaponId] === undefined
    ) {
        return;
    }

    const img =
        weaponImages[weaponId];

    let x = 210 + dash.x;
    let y = 250 + dash.y;
    let rot = 0;

    if (
        activeWeaponAnim !== null &&
        activeWeaponAnim.weaponId === weaponId
    ) {

        const t =
            activeWeaponAnim.frame /
            activeWeaponAnim.duration;

        if (weaponId === "boomerang") {

            const enemy =
                getEnemyPoint(targetIndex);

            if (enemy !== null) {
                let travel;

                if (t < 0.5) {
                    travel = t * 2;
                } else {
                    travel = (1 - t) * 2;
                }

                x = lerp(210, enemy.x, travel);

                rot = t * Math.PI * 12;
                y =
                    lerp(250, enemy.y, travel)
                    - Math.sin(travel * Math.PI) * 60;


            }
        } else {

            const swing = Math.sin(t * Math.PI);

            switch (weaponId) {

                case "axe":
                    x += swing * 20;
                    rot = -1.2 + swing * 2.5;
                    break;

                case "hammer":
                    x += swing * 15;
                    y -= swing * 20;
                    rot = -1.5 + swing * 3;
                    break;

                case "scythe":
                    x += swing * 25;
                    rot = -1.5 + swing * 3.5;
                    break;

                case "ballAndChain":
                    x += swing * 20;
                    rot = t * Math.PI * 4;
                    break;

                case "dagger":
                    x += swing * 30;
                    rot = -0.3 + swing * 0.6;
                    break;

                default:
                    x += swing * 20;
                    rot = -0.5 + swing * 2;
                    break;
            }

        }
    }

    push();

    imageMode(CENTER);

    translate(x, y);

    rotate(rot);

    image(
        img,
        0,
        0,
        50,
        50
    );

    pop();
}