// SlimeBossAnimations.js
// Animations for the Slime Mound boss (the moves themselves live in SlimeMound.js):
//   Betrayal  - a Slime Blob pulls a Slimelet out of itself and hurls it at the player
//   Slash     - a Slime Blob dashes up to the player and slashes; a white strike flashes across the screen
//   Machine Gun - a Slimelet fires slime balls, slow at first then faster and faster
//   Goop      - a wobbly slime glob arcs from the slime to the player and splats
//   Regrowth  - a slime wave rolls across the enemies; each slime it hits sparkles green
//   Swell     - the Mound puffs up and keeps pulsing (warning: Body Slam is next)
//   Body Slam - crouches, leaps over the player, crashes down with a shockwave and shake
//   Split     - the slime's sprite tears in half and the halves pull apart, then the
//               screen goes black for a second and the smaller slimes appear when it fades back
//
// Visual-only randomness uses p5's random(), so it doesn't touch the seeded GameRNG.
// Depends on SlimeMound.js, TurnSystem.js (battle), Battlefield.js (getEnemyDrawSize),
// sketch.js (enemyImages). Load it after SlimeMound.js in index.html.

const GOOP_FLIGHT_TIME = 550;     // ms the glob is in the air
const GOOP_SPLAT_TIME = 450;      // ms the splat lingers on the player
const REGROW_WAVE_TIME = 1000;    // ms for the wave to cross the screen
const REGROW_SPARKLE_TIME = 700;  // ms the green sparkles last after the wave
const SPLIT_PULL_TIME = 800;      // ms the two halves pull apart
const SPLIT_FADE_TIME = 250;      // ms to fade to black, and back again
const SPLIT_BLANK_TIME = 1000;    // ms the screen stays fully black
const SWELL_TIME = 800;           // ms to puff up
const SWELL_AMOUNT = 0.25;        // swollen Mound is 25% bigger
const SLAM_CROUCH_TIME = 250;     // ms squatting down before the jump
const SLAM_LEAP_TIME = 500;       // ms flying up over the player
const SLAM_DROP_TIME = 120;       // ms crashing down
const SLAM_SQUASH_TIME = 300;     // ms squished flat on the player
const SLAM_RETURN_TIME = 450;     // ms hopping back home
const SLAM_SHAKE_TIME = 350;      // ms of screen shake on impact
const SLAM_SHAKE_STRENGTH = 12;   // pixels
const BETRAYAL_LIFT_TIME = 300;   // ms the Slimelet rises out of the Blob
const BETRAYAL_WINDUP_TIME = 220; // ms leaning back to throw
const BETRAYAL_THROW_TIME = 450;  // ms the Slimelet is in the air
const BETRAYAL_RECOVER_TIME = 350;// ms after the hit
const SLASH_DASH_TIME = 320;      // ms running up to the player
const SLASH_WINDUP_TIME = 220;    // ms raising up before the slash
const SLASH_STRIKE_TIME = 120;    // ms of the slash swing
const SLASH_HOLD_TIME = 300;      // ms holding the pose after
const SLASH_RETURN_TIME = 320;    // ms running back
const SLASH_FLASH_TIME = 280;     // ms the white strike stays on screen
const MG_FIRST_GAP = 350;         // ms between the first two shots
const MG_SPEEDUP = 0.65;          // each gap is this much of the last one
const MG_MIN_GAP = 55;            // fastest it can fire
const MG_TRAVEL_TIME = 180;       // ms each slime ball is in the air

// Middle of the fire mage sprite (drawn at 120, 180, size 120x120 in drawBattleScreen)
const SLIME_BOSS_PLAYER_CENTER = { x: 180, y: 240 };

const SLIME_GREEN = [90, 200, 70];
const SLIME_DARK = [40, 120, 40];
const SPARKLE_GREEN = [170, 255, 140];

let slimeBossAnims = [];
let slimeBossParticles = [];
let slimeBossBlackout = 0; // 0 = normal, 1 = fully black screen
let slimeBossShakeUntil = 0;
let slimeBossShakeStrength = 0;
let slimeBossSlashStart = -10000; // when the last white strike started

// ---------- Positions (must match drawEnemies in Battlefield.js) ----------

function getSlimeDrawRect(index) {
    const e = battle.enemies[index];
    const size = getEnemyDrawSize(e);
    const x = 450 + index * 130;
    return { x: x, y: 200, size: size, cx: x + size / 2, cy: 200 + size / 2 };
}

// ---------- Starting animations ----------

// onImpact = apply the damage/heal, onDone = show the banner and move on
function playSlimeBossAction(unit, action, onImpact, onDone) {
    const index = battle.enemies.indexOf(unit);
    if (index === -1) {
        onImpact();
        onDone();
        return;
    }

    const rect = getSlimeDrawRect(index);
    if (action === "slam" || action === "betrayal" || action === "slash") {
        unit.hiddenByBossAnim = true; // drawEnemies hides it; the animation draws it instead
    }

    slimeBossAnims.push({
        kind: action,             // "goop", "regrowth", "swell" or "slam"
        start: millis(),
        unit: unit,
        rect: rect,
        from: { x: rect.cx, y: rect.cy },
        onImpact: onImpact,
        onDone: onDone,
        impacted: false,
        hit: [],                  // regrowth: slimes the wave has already reached
        message: ""
    });
}

// True if any slime is at/below half HP and still needs to split
function slimeBossHasPendingSplit() {
    for (let i = 0; i < battle.enemies.length; i++) {
        if (slimeBossWillSplit(battle.enemies[i])) {
            return true;
        }
    }
    return false;
}

function slimeBossWillSplit(e) {
    if (!e.slimeTier || e.hasSplit) {
        return false;
    }
    return SLIME_BOSS_TIERS[e.slimeTier].splitsInto !== null && e.hp <= e.maxHp / 2;
}

// Plays the split, does the real split while the screen is black,
// then calls onDone(message) once the screen has faded back in.
function playSlimeSplitAnimation(onDone) {
    const parts = [];
    for (let i = 0; i < battle.enemies.length; i++) {
        const e = battle.enemies[i];
        if (slimeBossWillSplit(e)) {
            e.splitting = true; // drawEnemies hides it; we draw the two halves instead
            parts.push({ img: enemyImages[e.type], rect: getSlimeDrawRect(i) });
        }
    }

    slimeBossAnims.push({
        kind: "split",
        start: millis(),
        parts: parts,
        onDone: onDone,
        splitDone: false,
        message: ""
    });
}

// ---------- Called every frame from drawBattleScreen ----------

// Call inside the shake push, after drawEnemyAnimationEffects()
function updateAndDrawSlimeBossAnimations() {
    const now = millis();
    for (let i = slimeBossAnims.length - 1; i >= 0; i--) {
        const a = slimeBossAnims[i];
        const elapsed = now - a.start;

        let finished = false;
        if (a.kind === "goop") {
            finished = updateGoop(a, elapsed);
        } else if (a.kind === "regrowth") {
            finished = updateRegrowth(a, elapsed);
        } else if (a.kind === "split") {
            finished = updateSplit(a, elapsed);
        } else if (a.kind === "swell") {
            finished = updateSwell(a, elapsed);
        } else if (a.kind === "slam") {
            finished = updateSlam(a, elapsed);
        } else if (a.kind === "betrayal") {
            finished = updateBetrayal(a, elapsed);
        } else if (a.kind === "slash") {
            finished = updateSlash(a, elapsed);
        } else if (a.kind === "machinegun") {
            finished = updateMachineGun(a, elapsed);
        }

        if (finished) {
            slimeBossAnims.splice(i, 1);
            a.onDone(a.message);
        }
    }
    updateAndDrawSlimeParticles();
}

// Call right before drawBattleBanner(), outside the shake push
function drawSlimeBossOverlay() {
    drawSlashStrike();
    if (slimeBossBlackout <= 0) {
        return;
    }
    push();
    noStroke();
    fill(0, 255 * slimeBossBlackout);
    rect(-50, -50, width + 100, height + 100); // oversized so screen shake can't show edges
    pop();
}

// ---------- Goop ----------

function updateGoop(a, elapsed) {
    if (elapsed < GOOP_FLIGHT_TIME) {
        const t = elapsed / GOOP_FLIGHT_TIME;
        const x = lerp(a.from.x, SLIME_BOSS_PLAYER_CENTER.x, t);
        const y = lerp(a.from.y, SLIME_BOSS_PLAYER_CENTER.y, t) - sin(PI * t) * 110; // arc

        // dripping trail
        if (random() < 0.7) {
            spawnSlimeParticle(x, y, random(-0.6, 0.6), random(-0.4, 0.6), random(4, 8), 350, SLIME_GREEN, 0.12);
        }
        drawGoopBlob(x, y, 28, elapsed);
        return false;
    }

    if (!a.impacted) {
        a.impacted = true;
        a.onImpact();
        // splat: droplets fly out from the player
        for (let i = 0; i < 18; i++) {
            const angle = random(TWO_PI);
            const speed = random(2, 5);
            spawnSlimeParticle(SLIME_BOSS_PLAYER_CENTER.x, SLIME_BOSS_PLAYER_CENTER.y, cos(angle) * speed, sin(angle) * speed - 1.5,
                random(5, 10), 500, SLIME_GREEN, 0.2);
        }
    }

    // puddle of goop on the mage, fading out
    const s = (elapsed - GOOP_FLIGHT_TIME) / GOOP_SPLAT_TIME;
    push();
    noStroke();
    fill(SLIME_GREEN[0], SLIME_GREEN[1], SLIME_GREEN[2], 180 * (1 - s));
    ellipse(SLIME_BOSS_PLAYER_CENTER.x, SLIME_BOSS_PLAYER_CENTER.y + 10, 60 + 30 * s, 40 + 20 * s);
    pop();

    return elapsed >= GOOP_FLIGHT_TIME + GOOP_SPLAT_TIME;
}

function drawGoopBlob(x, y, r, elapsed) {
    const wobble = sin(elapsed * 0.03) * 0.18;
    push();
    stroke(SLIME_DARK[0], SLIME_DARK[1], SLIME_DARK[2]);
    strokeWeight(3);
    fill(SLIME_GREEN[0], SLIME_GREEN[1], SLIME_GREEN[2]);
    ellipse(x, y, r * (1 + wobble), r * (1 - wobble));
    noStroke();
    fill(255, 255, 255, 170);
    ellipse(x - r * 0.18, y - r * 0.18, r * 0.25, r * 0.18); // shine
    pop();
}

// ---------- Regrowth ----------

function updateRegrowth(a, elapsed) {
    const waveT = min(elapsed / REGROW_WAVE_TIME, 1);
    const startX = 400;
    const endX = 1060;
    const frontX = lerp(startX, endX, waveT);
    const groundY = 380;

    if (waveT < 1) {
        const alpha = 1 - max(0, (waveT - 0.8) / 0.2); // fades out near the end
        drawSlimeWave(startX, frontX, groundY, elapsed, alpha);
    }

    // As the wave front passes each living slime, it sparkles green
    for (let i = 0; i < battle.enemies.length; i++) {
        const e = battle.enemies[i];
        if (isDead(e) || a.hit.indexOf(e) !== -1) {
            continue;
        }
        const rect = getSlimeDrawRect(i);
        if (frontX >= rect.cx) {
            a.hit.push(e);
            spawnHealSparkles(rect);
        }
    }

    // Healing lands once the wave has hit everything
    if (waveT >= 1 && !a.impacted) {
        a.impacted = true;
        a.onImpact();
    }

    return elapsed >= REGROW_WAVE_TIME + REGROW_SPARKLE_TIME;
}

function drawSlimeWave(startX, frontX, groundY, elapsed, alpha) {
    const length = max(frontX - startX, 1);

    push();
    noStroke();
    fill(80, 190, 80, 160 * alpha);
    beginShape();
    vertex(startX, groundY);
    for (let x = startX; x <= frontX; x += 10) {
        const p = (x - startX) / length;                   // 0 at the back, 1 at the front
        const h = 25 + 155 * p * p * p + 8 * sin(x * 0.05 + elapsed * 0.01);
        vertex(x, groundY - h);
    }
    vertex(frontX, groundY);
    endShape(CLOSE);

    // foamy crest at the front
    fill(170, 240, 150, 210 * alpha);
    ellipse(frontX - 8, groundY - 180, 46, 26);
    pop();

    // spray off the crest
    if (random() < 0.5 * alpha) {
        spawnSlimeParticle(frontX - 8, groundY - 185, random(0.5, 2.5), random(-2.5, -0.5), random(4, 7), 400, SLIME_GREEN, 0.15);
    }
}

function spawnHealSparkles(rect) {
    for (let i = 0; i < 16; i++) {
        const x = rect.x + random(rect.size * 0.15, rect.size * 0.85);
        const y = rect.y + random(rect.size * 0.3, rect.size);
        spawnSlimeParticle(x, y, random(-0.3, 0.3), random(-2.2, -0.8), random(3, 7), REGROW_SPARKLE_TIME, SPARKLE_GREEN, -0.01, true);
    }
}

// ---------- Swell ----------

// drawEnemies multiplies the sprite's scale by this. 1 = normal size.
// Grows over SWELL_TIME, then keeps pulsing until the Body Slam.
function getSlimeSwellScale(e) {
    if (!e.swollen || e.swellStart === undefined) {
        return 1;
    }
    const t = min((millis() - e.swellStart) / SWELL_TIME, 1);
    const grow = 1 - (1 - t) * (1 - t); // ease out
    return 1 + SWELL_AMOUNT * grow + 0.03 * sin(millis() * 0.012) * grow;
}

function updateSwell(a, elapsed) {
    if (!a.impacted) {
        a.impacted = true;
        a.onImpact(); // marks the Mound swollen; drawEnemies starts inflating it
    }

    // puffs of slime popping off while it inflates
    if (elapsed < SWELL_TIME && random() < 0.35) {
        const angle = random(PI, TWO_PI); // upper half
        const r = a.rect.size * 0.55;
        spawnSlimeParticle(a.rect.cx + cos(angle) * r, a.rect.cy + sin(angle) * r,
            cos(angle) * 1.2, sin(angle) * 1.2, random(5, 9), 450, SLIME_GREEN, 0.05);
    }

    return elapsed >= SWELL_TIME;
}

// ---------- Body Slam ----------

function updateSlam(a, elapsed) {
    const e = a.unit;
    const img = enemyImages[e.type];
    const baseSize = a.rect.size;
    const swollenSize = baseSize * (1 + SWELL_AMOUNT);

    const homeX = a.rect.cx;
    const homeY = a.rect.y + baseSize;            // feet
    const hitX = SLIME_BOSS_PLAYER_CENTER.x;
    const hitY = SLIME_BOSS_PLAYER_CENTER.y + 60; // the mage's feet
    const peakY = hitY - 230;                     // how high it jumps

    const t1 = SLAM_CROUCH_TIME;
    const t2 = t1 + SLAM_LEAP_TIME;
    const t3 = t2 + SLAM_DROP_TIME;
    const t4 = t3 + SLAM_SQUASH_TIME;
    const t5 = t4 + SLAM_RETURN_TIME;

    if (elapsed < t1) {
        // crouch: squats down and widens
        const t = elapsed / SLAM_CROUCH_TIME;
        drawSlimeSprite(img, homeX, homeY, swollenSize, 1 + 0.2 * t, 1 - 0.25 * t);
    } else if (elapsed < t2) {
        // leap: arcs up and over toward the player, stretched tall
        const t = (elapsed - t1) / SLAM_LEAP_TIME;
        const x = lerp(homeX, hitX, t);
        const y = lerp(homeY, peakY, t) - sin(PI * t) * 80;
        drawSlimeSprite(img, x, y, swollenSize, 0.85, 1.2);
    } else if (elapsed < t3) {
        // drop: slams straight down, speeding up
        const t = (elapsed - t2) / SLAM_DROP_TIME;
        drawSlimeSprite(img, hitX, lerp(peakY, hitY, t * t), swollenSize, 0.8, 1.3);
    } else if (elapsed < t4) {
        if (!a.impacted) {
            a.impacted = true;
            a.onImpact(); // damage lands
            startSlimeBossShake(SLAM_SHAKE_STRENGTH);
            // goo explodes out sideways along the ground
            for (let i = 0; i < 26; i++) {
                const dir = random() < 0.5 ? -1 : 1;
                spawnSlimeParticle(hitX + random(-20, 20), hitY - random(0, 30),
                    dir * random(2, 6), random(-4, -1), random(5, 11), 600, SLIME_GREEN, 0.22);
            }
        }
        // squashed flat on the player, deflating back to normal size, with a shockwave ring
        const t = (elapsed - t3) / SLAM_SQUASH_TIME;
        drawShockwave(hitX, hitY, t);
        drawSlimeSprite(img, hitX, hitY, lerp(swollenSize, baseSize, t), 1.35 - 0.35 * t, 0.65 + 0.35 * t);
    } else if (elapsed < t5) {
        // hop back home
        const t = (elapsed - t4) / SLAM_RETURN_TIME;
        const x = lerp(hitX, homeX, t);
        const y = lerp(hitY, homeY, t) - sin(PI * t) * 120;
        drawSlimeSprite(img, x, y, baseSize, 1, 1);
    } else {
        e.hiddenByBossAnim = false; // drawEnemies draws it normally again
        return true;
    }
    return false;
}

// Draws a slime sprite standing with its feet at (feetX, feetY)
function drawSlimeSprite(img, feetX, feetY, size, sx, sy) {
    push();
    translate(feetX, feetY);
    scale(sx, sy);
    if (img) {
        image(img, -size / 2, -size, size, size);
    } else {
        noStroke();
        fill(SLIME_GREEN[0], SLIME_GREEN[1], SLIME_GREEN[2]);
        rect(-size / 2, -size, size, size);
    }
    pop();
}

function drawShockwave(x, y, t) {
    push();
    noFill();
    stroke(SLIME_GREEN[0], SLIME_GREEN[1], SLIME_GREEN[2], 220 * (1 - t));
    strokeWeight(6 * (1 - t) + 1);
    ellipse(x, y, 60 + 280 * t, 18 + 50 * t);
    pop();
}

function startSlimeBossShake(strength) {
    slimeBossShakeUntil = millis() + SLAM_SHAKE_TIME;
    slimeBossShakeStrength = strength;
}

// Extra screen shake for boss hits. Battlefield.js adds this to its translate.
function getSlimeBossShake() {
    const remaining = slimeBossShakeUntil - millis();
    if (remaining <= 0) {
        return { x: 0, y: 0 };
    }
    const strength = slimeBossShakeStrength * (remaining / SLAM_SHAKE_TIME);
    return { x: random(-strength, strength), y: random(-strength, strength) };
}

// ---------- Betrayal ----------

function updateBetrayal(a, elapsed) {
    const e = a.unit;
    const blobImg = enemyImages[e.type];
    const babyImg = enemyImages["slime-boss-small"];
    const size = a.rect.size;
    const babySize = 60;
    const feetX = a.rect.cx;
    const feetY = a.rect.y + size;
    const holdX = feetX;
    const holdY = a.rect.y + 10;                       // baby's feet when held overhead
    const target = SLIME_BOSS_PLAYER_CENTER;

    const t1 = BETRAYAL_LIFT_TIME;
    const t2 = t1 + BETRAYAL_WINDUP_TIME;
    const t3 = t2 + BETRAYAL_THROW_TIME;
    const t4 = t3 + BETRAYAL_RECOVER_TIME;

    if (elapsed < t1) {
        // Slimelet squeezes up out of the top of the Blob
        const t = elapsed / BETRAYAL_LIFT_TIME;
        drawSlimeSprite(babyImg, holdX, lerp(feetY - size * 0.4, holdY, t), babySize, 1, 1);
        drawSlimeSprite(blobImg, feetX, feetY, size, 1 + 0.08 * sin(t * PI), 1 - 0.08 * sin(t * PI));
    } else if (elapsed < t2) {
        // wind up: lean back, Slimelet pulled back with it
        const t = (elapsed - t1) / BETRAYAL_WINDUP_TIME;
        drawLeaningSlime(blobImg, feetX, feetY, size, 0.3 * t);
        drawSlimeSprite(babyImg, holdX + 35 * t, holdY + 8 * t, babySize, 1, 1);
    } else if (elapsed < t3) {
        // throw: Blob snaps forward, Slimelet spins through the air in an arc
        const t = (elapsed - t2) / BETRAYAL_THROW_TIME;
        drawLeaningSlime(blobImg, feetX, feetY, size, lerp(0.3, -0.35, min(t * 3, 1)));
        const startX = holdX + 35;
        const startY = holdY + 8 - babySize / 2;         // baby's middle
        const x = lerp(startX, target.x, t);
        const y = lerp(startY, target.y, t) - sin(PI * t) * 120;
        push();
        translate(x, y);
        rotate(-t * TWO_PI * 1.5);                       // spins as it flies
        drawSlimeSprite(babyImg, 0, babySize / 2, babySize, 1, 1);
        pop();
        if (random() < 0.5) {
            spawnSlimeParticle(x, y, random(-0.5, 0.5), random(-0.5, 0.5), random(3, 6), 300, SLIME_GREEN, 0.1);
        }
    } else if (elapsed < t4) {
        if (!a.impacted) {
            a.impacted = true;
            a.onImpact();
            startSlimeBossShake(6);
            // the Slimelet bursts into goo on impact
            for (let i = 0; i < 20; i++) {
                const angle = random(TWO_PI);
                const speed = random(2, 5);
                spawnSlimeParticle(target.x, target.y, cos(angle) * speed, sin(angle) * speed - 1.5,
                    random(5, 10), 550, SLIME_GREEN, 0.2);
            }
        }
        const t = (elapsed - t3) / BETRAYAL_RECOVER_TIME;
        drawLeaningSlime(blobImg, feetX, feetY, size, lerp(-0.35, 0, t));
    } else {
        e.hiddenByBossAnim = false;
        return true;
    }
    return false;
}

// Draws a slime tilted around its feet (positive = leaning back, away from the player)
function drawLeaningSlime(img, feetX, feetY, size, lean) {
    push();
    translate(feetX, feetY);
    rotate(lean);
    drawSlimeSprite(img, 0, 0, size, 1, 1);
    pop();
}

// ---------- Slash ----------

function updateSlash(a, elapsed) {
    const e = a.unit;
    const img = enemyImages[e.type];
    const size = a.rect.size;
    const homeX = a.rect.cx;
    const homeY = a.rect.y + size;
    const frontX = SLIME_BOSS_PLAYER_CENTER.x + 60 + size / 2; // just in front of the mage
    const frontY = SLIME_BOSS_PLAYER_CENTER.y + 60;            // the mage's feet

    const t1 = SLASH_DASH_TIME;
    const t2 = t1 + SLASH_WINDUP_TIME;
    const t3 = t2 + SLASH_STRIKE_TIME;
    const t4 = t3 + SLASH_HOLD_TIME;
    const t5 = t4 + SLASH_RETURN_TIME;

    if (elapsed < t1) {
        // dash up with little hops
        const t = elapsed / SLASH_DASH_TIME;
        const eased = 1 - (1 - t) * (1 - t);
        const hop = abs(sin(t * PI * 3)) * 18;
        drawLeaningSlime(img, lerp(homeX, frontX, eased), lerp(homeY, frontY, eased) - hop, size, -0.15);
    } else if (elapsed < t2) {
        // rear back and stretch up tall
        const t = (elapsed - t1) / SLASH_WINDUP_TIME;
        push();
        translate(frontX, frontY);
        rotate(0.3 * t);
        drawSlimeSprite(img, 0, 0, size, 1 - 0.1 * t, 1 + 0.15 * t);
        pop();
    } else if (elapsed < t3) {
        if (!a.impacted) {
            a.impacted = true;
            a.onImpact();
            slimeBossSlashStart = millis(); // white strike across the screen
            startSlimeBossShake(7);
        }
        // fast swing forward
        const t = (elapsed - t2) / SLASH_STRIKE_TIME;
        drawLeaningSlime(img, frontX, frontY, size, lerp(0.3, -0.45, t));
    } else if (elapsed < t4) {
        drawLeaningSlime(img, frontX, frontY, size, -0.45);
    } else if (elapsed < t5) {
        // run back home
        const t = (elapsed - t4) / SLASH_RETURN_TIME;
        const hop = abs(sin(t * PI * 3)) * 18;
        drawLeaningSlime(img, lerp(frontX, homeX, t), lerp(frontY, homeY, t) - hop, size, 0.1);
    } else {
        e.hiddenByBossAnim = false;
        return true;
    }
    return false;
}

// The white strike: a sharp diagonal streak through the player, drawn over everything
function drawSlashStrike() {
    const elapsed = millis() - slimeBossSlashStart;
    if (elapsed < 0 || elapsed > SLASH_FLASH_TIME) {
        return;
    }
    const t = elapsed / SLASH_FLASH_TIME;
    const alpha = 1 - t;

    // direction of the slash: top-right to bottom-left, through the mage
    const cx = SLIME_BOSS_PLAYER_CENTER.x;
    const cy = SLIME_BOSS_PLAYER_CENTER.y;
    const dx = cos(2.6);
    const dy = sin(2.6);
    const len = 1400;                                  // longer than the screen
    const thick = 26 * (1 - t * 0.6);
    const nx = -dy;                                    // sideways from the slash line
    const ny = dx;

    push();
    noStroke();
    // brief white flash over the whole screen
    fill(255, 255, 255, 70 * alpha);
    rect(-50, -50, width + 100, height + 100);
    // the streak itself: pointed at both ends, fat in the middle
    fill(255, 255, 255, 255 * alpha);
    beginShape();
    vertex(cx - dx * len / 2, cy - dy * len / 2);
    vertex(cx + nx * thick, cy + ny * thick);
    vertex(cx + dx * len / 2, cy + dy * len / 2);
    vertex(cx - nx * thick, cy - ny * thick);
    endShape(CLOSE);
    pop();
}

// ---------- Machine Gun ----------

function updateMachineGun(a, elapsed) {
    const tier = SLIME_BOSS_TIERS[a.unit.slimeTier];

    // work out the firing times once: slow at first, then faster and faster
    if (a.shots === undefined) {
        a.shots = [];
        let time = 150;                                  // small pause before the first shot
        let gap = MG_FIRST_GAP;
        for (let i = 0; i < tier.machineGunShots; i++) {
            a.shots.push({ fireTime: time, spread: random(-14, 14), fired: false, hit: false });
            time += gap;
            gap = max(MG_MIN_GAP, gap * MG_SPEEDUP);
        }
    }

    const target = SLIME_BOSS_PLAYER_CENTER;
    let lastHitTime = 0;
    for (let i = 0; i < a.shots.length; i++) {
        const s = a.shots[i];
        const hitTime = s.fireTime + MG_TRAVEL_TIME;
        lastHitTime = hitTime;

        if (elapsed >= s.fireTime && !s.fired) {
            s.fired = true;
            // muzzle puff at the Slimelet
            for (let k = 0; k < 4; k++) {
                spawnSlimeParticle(a.from.x - 20, a.from.y, random(-2.5, -0.5), random(-1, 1), random(3, 6), 200, SPARKLE_GREEN, 0);
            }
        }
        if (s.fired && !s.hit) {
            if (elapsed >= hitTime) {
                s.hit = true;
                slimeMachineGunPellet(a.unit);               // damage lands per slime ball
                startSlimeBossShake(2);
                for (let k = 0; k < 5; k++) {
                    const angle = random(TWO_PI);
                    spawnSlimeParticle(target.x, target.y + s.spread, cos(angle) * 2.5, sin(angle) * 2.5 - 1,
                        random(3, 6), 300, SLIME_GREEN, 0.15);
                }
            } else {
                // ball in flight
                const t = (elapsed - s.fireTime) / MG_TRAVEL_TIME;
                const x = lerp(a.from.x - 20, target.x, t);
                const y = lerp(a.from.y, target.y + s.spread, t);
                drawGoopBlob(x, y, 12, elapsed);
            }
        }
    }

    // banner message once the last ball has landed
    if (elapsed >= lastHitTime && !a.impacted) {
        a.impacted = true;
        a.onImpact();
    }
    return elapsed >= lastHitTime + 300;
}

// ---------- Split ----------

function updateSplit(a, elapsed) {
    const blankStart = SPLIT_PULL_TIME;
    const blankFull = blankStart + SPLIT_FADE_TIME;
    const blankEnd = blankFull + SPLIT_BLANK_TIME;
    const total = blankEnd + SPLIT_FADE_TIME;

    // Halves pull apart until the screen is fully black
    if (elapsed < blankFull) {
        const t = min(elapsed / SPLIT_PULL_TIME, 1);
        for (let i = 0; i < a.parts.length; i++) {
            drawSplitHalves(a.parts[i], t * t, elapsed);
        }
    }

    // Screen goes black, holds, then fades back in
    if (elapsed < blankStart) {
        slimeBossBlackout = 0;
    } else if (elapsed < blankFull) {
        slimeBossBlackout = (elapsed - blankStart) / SPLIT_FADE_TIME;
    } else if (elapsed < blankEnd) {
        slimeBossBlackout = 1;
    } else {
        slimeBossBlackout = max(0, 1 - (elapsed - blankEnd) / SPLIT_FADE_TIME);
    }

    // The real split happens while nobody can see it
    if (!a.splitDone && elapsed >= blankFull) {
        a.splitDone = true;
        a.message = slimeBossCheckAllSplits();
        slimeBossParticles = []; // clear leftover drips so they don't hang over the new slimes
    }

    if (elapsed >= total) {
        slimeBossBlackout = 0;
        return true;
    }
    return false;
}

function drawSplitHalves(part, t, elapsed) {
    const r = part.rect;
    const half = r.size / 2;
    const jiggle = elapsed < 250 ? sin(elapsed * 0.12) * 4 : 0; // quiver before it tears
    const spread = 45 * t;
    const tilt = 0.35 * t;

    // left half leans left
    push();
    translate(r.x + half - spread + jiggle, r.y + r.size);
    rotate(-tilt);
    drawImageHalf(part.img, -half, -r.size, half, r.size, true);
    pop();

    // right half leans right
    push();
    translate(r.x + half + spread + jiggle, r.y + r.size);
    rotate(tilt);
    drawImageHalf(part.img, 0, -r.size, half, r.size, false);
    pop();

    // goo dripping from the tear
    if (t > 0.05 && random() < 0.6) {
        spawnSlimeParticle(r.x + half + random(-spread, spread), r.y + random(r.size * 0.2, r.size * 0.8),
            random(-0.4, 0.4), random(0, 1), random(4, 8), 450, SLIME_GREEN, 0.15);
    }
}

function drawImageHalf(img, dx, dy, dw, dh, leftHalf) {
    if (img) {
        const sw = img.width / 2;
        image(img, dx, dy, dw, dh, leftHalf ? 0 : sw, 0, sw, img.height);
    } else {
        noStroke();
        fill(SLIME_GREEN[0], SLIME_GREEN[1], SLIME_GREEN[2]);
        rect(dx, dy, dw, dh);
    }
}

// ---------- Particles ----------

function spawnSlimeParticle(x, y, vx, vy, size, life, col, gravity, glow) {
    slimeBossParticles.push({
        x: x, y: y, vx: vx, vy: vy, size: size,
        life: life, maxLife: life, col: col,
        gravity: gravity, glow: glow === true
    });
}

function updateAndDrawSlimeParticles() {
    const dt = deltaTime / 16.67; // keeps speed the same at any frame rate
    push();
    noStroke();
    for (let i = slimeBossParticles.length - 1; i >= 0; i--) {
        const p = slimeBossParticles[i];
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= deltaTime;
        if (p.life <= 0) {
            slimeBossParticles.splice(i, 1);
            continue;
        }

        const alpha = p.life / p.maxLife;
        if (p.glow) {
            fill(p.col[0], p.col[1], p.col[2], 70 * alpha);
            ellipse(p.x, p.y, p.size * 2.5, p.size * 2.5);
        }
        fill(p.col[0], p.col[1], p.col[2], 230 * alpha);
        ellipse(p.x, p.y, p.size, p.size);
    }
    pop();
}