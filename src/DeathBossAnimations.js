// DeathBossAnimations.js
// Animations for Death, the final boss (the moves themselves live in DeathBoss.js):
//   Scythes    - 4 scythes orbit Death at all times (faster once he's enraged or charging)
//   Transform  - at half HP dark mist clouds him; he comes out glowing, dark particles rising from his feet
//   Glow       - after that, a dark red glow pulses around him and his scythes
//   Soul Reap  - the scythes wind up, then fly one after another into the player and return
//   Soul Blast - a swarm of white ghosts weaves through the air into the player
//   Windup     - dark energy gathers, the screen edges creep darker until Lights Out
//   Lights Out - screen goes black, a white silhouette of the player gets cut by red slashes
//   Soul Beam  - (phase 2) screen goes dark, a red portal opens where Death stood and fires a
//                3 second beam of green and white souls at the white player silhouette
//   Burst      - Death shakes and whitens, then bursts into souls that float upward
//
// Visual-only randomness uses p5's random(), so it doesn't touch the seeded GameRNG.
// Depends on DeathBoss.js, TurnSystem.js (battle), Battlefield.js (getEnemyDrawSize),
// sketch.js (enemyImages), and SlimeBossAnimations.js (startSlimeBossShake).
// Load it after DeathBoss.js and SlimeBossAnimations.js in index.html.

const DEATH_ORBIT_SPEED = 0.0032;     // radians per ms for the scythe ring
const DEATH_ORBIT_RX = 0.95;          // ring width, as a fraction of Death's drawn size
const DEATH_ORBIT_RY = 0.68;          // ring height, as a fraction of Death's drawn size
const DEATH_SCYTHE_SIZE = 80;         // drawn width of a scythe
const DEATH_SCYTHE_ROTATION_OFFSET = 0; // turn this if scythe.png points the wrong way

const DEATH_REAP_WINDUP_TIME = 450;   // ms the ring widens and speeds up
const DEATH_REAP_STAGGER = 130;       // ms between each scythe launching
const DEATH_REAP_FLIGHT_TIME = 380;   // ms each scythe is in the air
const DEATH_REAP_HOLD_TIME = 250;     // ms the scythes stay stuck in the player
const DEATH_REAP_RETURN_TIME = 450;   // ms flying back to the ring

const DEATH_BLAST_FIRST_DELAY = 150;  // ms before the first ghost
const DEATH_BLAST_GAP = 40;           // ms between ghosts
const DEATH_BLAST_FLIGHT_TIME = 650;  // ms each ghost is in the air

const DEATH_WINDUP_TIME = 900;        // ms of the windup animation itself

const DEATH_LO_FADE_IN = 300;         // ms to fade to black
const DEATH_LO_SILHOUETTE_START = 250;
const DEATH_LO_SILHOUETTE_FADE = 250;
const DEATH_LO_FIRST_SLASH = 750;     // ms until the first slash
const DEATH_LO_SLASH_GAP = 120;       // ms between slashes
const DEATH_LO_SLASH_COUNT = 7;       // the last one is a big X
const DEATH_LO_SLASH_LIFE = 280;      // ms a slash stays on screen
const DEATH_LO_HOLD_AFTER = 450;      // ms of black after the last slash
const DEATH_LO_FADE_OUT = 400;        // ms to fade back in
const DEATH_LO_SILHOUETTE_SCALE = 1.3;

const DEATH_BEAM_FADE_IN = 300;        // ms to fade to black
const DEATH_BEAM_PORTAL_START = 250;   // ms until the portal starts opening
const DEATH_BEAM_PORTAL_OPEN = 450;    // ms the portal takes to open
const DEATH_BEAM_START = 800;          // ms until the beam fires
const DEATH_BEAM_DURATION = 3000;      // ms the beam lasts
const DEATH_BEAM_PORTAL_CLOSE = 350;   // ms the portal takes to close after the beam
const DEATH_BEAM_FADE_OUT = 400;       // ms to fade back in
const DEATH_BEAM_WIDTH = 46;           // thickness of the beam
const DEATH_BEAM_BAND_LEN = 55;        // length of each green / white band along the beam
const DEATH_BEAM_SWITCH_TIME = 150;    // ms between the souls swapping green <-> white
const DEATH_BEAM_GREEN = [110, 255, 150];
const DEATH_BEAM_GREEN_GLOW = [40, 220, 90];

const DEATH_BURST_BUILD_TIME = 1000;  // ms of shaking and whitening before the burst
const DEATH_BURST_AFTER_TIME = 1700;  // ms the souls drift up after the burst
const DEATH_FLASH_TIME = 350;         // ms of the white flash at the burst

// Where the player is (the fire mage sprite is drawn at 120, 180, size 120x120)
const DEATH_PLAYER_CENTER = { x: 180, y: 240 };
const DEATH_PLAYER_RECT = { x: 120, y: 180, w: 120, h: 120 };

const DEATH_SPRITE_BLACK = true;       // after the transformation his sprite is black (false = normal colors)
const DEATH_GLOW_RED = [150, 0, 12];  // the dark red glow

const DEATH_TRANSFORM_MIST_TIME = 1300; // ms the mist thickens
const DEATH_TRANSFORM_HOLD_TIME = 200;  // ms he's fully hidden (the change happens here)
const DEATH_TRANSFORM_CLEAR_TIME = 900; // ms the mist clears to show the glowing version

const SOUL_WHITE = [235, 245, 255];
const SOUL_GLOW = [170, 200, 255];
const DEATH_RED = [220, 20, 30];
const DEATH_DARK = [60, 10, 80];

let deathBossAnims = [];
let deathParticles = [];
let deathLightsOutState = null;            // set while Lights Out is playing
let deathBeamState = null;                 // set while Soul Beam is playing
let deathFlashStart = -10000;
let deathScytheImg = null;
let deathSilhouette = { src: null, gfx: null };

// ---------- Images ----------

// Call from preload() in sketch.js
function loadDeathBossImages() {
    enemyImages["death-boss"] = loadImage("assets_NEW/death_boss.png");
    deathScytheImg = loadImage("assets_NEW/scythe.png");
}

// The image drawBattleScreen draws for the player's mage (fire, ice or mind).
// Lights Out turns it into a white silhouette.
function getDeathPlayerImage() {
    return getPlayerSprite();
}

// ---------- Positions (must match drawEnemies in Battlefield.js) ----------

function getDeathDrawRect(index) {
    const e = battle.enemies[index];
    const size = getEnemyDrawSize(e);
    const x = 450 + index * 130;
    const y = GROUND_Y - size;   // feet on the ground, same as drawEnemies (was a hardcoded 200)
    return { x: x, y: y, size: size, cx: x + size / 2, cy: y + size / 2 };
}

// ---------- Orbiting scythes + red glow (called from drawEnemies) ----------

// Call from drawEnemies right after drawing a Death sprite (e.type === "death-boss"):
//   drawDeathBossExtras(e, i);
function drawDeathBossExtras(e, index) {
    if (e.hiddenByBossAnim) {
        return;
    }
    const rect = getDeathDrawRect(index);
    updateDeathOrbit(e);
    drawDeathGlow(e, rect);
    drawDeathChargeAura(e, rect);

    for (let i = 0; i < e.scytheAway.length; i++) {
        if (!e.scytheAway[i]) {
            const pos = getDeathScythePos(e, rect, i, 1);
            drawScythe(pos.x, pos.y, pos.angle + HALF_PI, 1, deathScythesDark(e));
        }
    }
}

function updateDeathOrbit(e) {
    let target = 1;
    if (e.transformed) {
        target = 1.7;
    }
    if (e.charging) {
        target = 3;
    }
    e.orbitSpeedMul += (target - e.orbitSpeedMul) * 0.05;
    e.orbitAngle += DEATH_ORBIT_SPEED * e.orbitSpeedMul * deltaTime;
}

function getDeathScythePos(e, rect, i, spread) {
    const a = e.orbitAngle + i * TWO_PI / DEATH_STATS.scytheCount;
    return {
        x: rect.cx + cos(a) * rect.size * DEATH_ORBIT_RX * spread,
        y: rect.cy + sin(a) * rect.size * DEATH_ORBIT_RY * spread,
        angle: a
    };
}

// After the transformation (stays true through his burst, so the scythes don't change back)
function deathScythesDark(e) {
    return e.type === "death-boss" && e.transformed;
}

// Is his sprite drawn black? (after the transformation, if DEATH_SPRITE_BLACK is on)
function deathSpriteDark(e) {
    return DEATH_SPRITE_BLACK && e.transformed;
}

// dark = true: the scythe is black with a pulsing red glow around it
function drawScythe(x, y, rot, alpha, dark) {
    const s = DEATH_SCYTHE_SIZE;
    push();
    translate(x, y);
    rotate(rot + DEATH_SCYTHE_ROTATION_OFFSET);
    noStroke();
    if (dark) {
        const pulse = 0.6 + 0.4 * sin(millis() * 0.008 + x * 0.05);
        blendMode(ADD);
        for (let k = 0; k < 4; k++) {
            fill(150, 0, 12, 30 * pulse * alpha);
            ellipse(0, 0, s * (0.8 + 0.3 * k), s * (0.8 + 0.3 * k));
        }
        blendMode(BLEND);
    } else {
        fill(SOUL_GLOW[0], SOUL_GLOW[1], SOUL_GLOW[2], 40 * alpha);
        ellipse(0, 0, s * 0.9, s * 0.9);
    }
    if (deathScytheImg) {
        const h = s * deathScytheImg.height / deathScytheImg.width;
        if (dark) {
            tint(20, 20, 24, 255 * alpha); // black
        } else {
            tint(255, 255 * alpha);
        }
        image(deathScytheImg, -s / 2, -h / 2, s, h);
        noTint();
    } else {
        // plain stand-in until scythe.png loads
        noFill();
        if (dark) {
            stroke(20, 20, 24, 255 * alpha);
        } else {
            stroke(200, 200, 215, 255 * alpha);
        }
        strokeWeight(4);
        line(0, -s / 2, 0, s / 2);
        arc(s * 0.3, -s * 0.5, s * 0.6, s * 0.5, PI * 0.9, PI * 1.9);
    }
    pop();
}

// After the transformation: dark red glow around Death (and a rim glow in his own shape),
// with dark glowing particles rising from his feet
function drawDeathGlow(e, rect) {
    if (!e.transformed) {
        return;
    }
    const img = enemyImages[e.type];
    const flare = max(0, 1 - (millis() - e.flareStart) / 900); // extra bright right after the reveal
    const pulse = (0.6 + 0.4 * sin(millis() * 0.006)) * (1 + 1.5 * flare);

    push();
    blendMode(ADD);
    noStroke();
    for (let k = 0; k < 5; k++) {
        fill(DEATH_GLOW_RED[0], DEATH_GLOW_RED[1], DEATH_GLOW_RED[2], 20 * pulse);
        ellipse(rect.cx, rect.cy, rect.size * (0.9 + 0.2 * k), rect.size * (1.1 + 0.2 * k));
    }
    if (img) {
        for (let k = 1; k <= 2; k++) {
            const grow = 1 + 0.06 * k; // slightly bigger copies peek out around the sprite
            tint(DEATH_GLOW_RED[0], DEATH_GLOW_RED[1], DEATH_GLOW_RED[2], 70 * pulse / k);
            image(img, rect.cx - rect.size * grow / 2, rect.y + rect.size - rect.size * grow, rect.size * grow, rect.size * grow);
        }
        noTint();
    }
    blendMode(BLEND);

    if (img) {
        // redraw the sprite on top so the glow only shows around it
        if (DEATH_SPRITE_BLACK) {
            tint(0, 0, 0, 255);
        }
        image(img, rect.x, rect.y, rect.size, rect.size);
        noTint();
    }
    pop();

    if (random() < 0.5) {
        spawnDeathParticle(rect.x + random(rect.size * 0.15, rect.size * 0.85), rect.y + rect.size - random(0, 12),
            random(-0.25, 0.25), random(-1.3, -0.4), random(4, 9), 900,
            random() < 0.5 ? DEATH_GLOW_RED : DEATH_DARK, -0.005, true);
    }
}

// Between Lights Out's windup and the attack: dark pulsing aura with energy sucked inward
function drawDeathChargeAura(e, rect) {
    if (!e.charging) {
        return;
    }
    const ramp = min((millis() - e.chargeStart) / 1500, 1);
    const pulse = 0.5 + 0.5 * sin(millis() * 0.01);

    push();
    noStroke();
    fill(DEATH_DARK[0], DEATH_DARK[1], DEATH_DARK[2], 70 * ramp);
    ellipse(rect.cx, rect.cy, rect.size * (1.4 + 0.1 * pulse), rect.size * (1.6 + 0.1 * pulse));
    noFill();
    stroke(DEATH_RED[0], DEATH_RED[1], DEATH_RED[2], 55 + 200 * ramp * pulse);
    strokeWeight(3 + 3 * ramp);
    ellipse(rect.cx, rect.cy, rect.size * 1.15, rect.size * 1.3);
    pop();

    if (random() < 0.4 + 0.4 * ramp) {
        const angle = random(TWO_PI);
        const dist = random(90, 130);
        const life = 450;
        const speed = dist / (life / 16.67); // arrives at Death just as it fades
        spawnDeathParticle(rect.cx + cos(angle) * dist, rect.cy + sin(angle) * dist * 0.8,
            -cos(angle) * speed, -sin(angle) * speed * 0.8, random(4, 8), life,
            random() < 0.5 ? DEATH_RED : DEATH_DARK, 0);
    }
}

// ---------- Starting animations ----------

// onImpact = apply the damage/status, onDone = show the banner and move on
function playDeathBossAction(unit, action, onImpact, onDone) {
    const index = battle.enemies.indexOf(unit);
    if (index === -1) {
        onImpact();
        onDone("");
        return;
    }

    const rect = getDeathDrawRect(index);
    deathBossAnims.push({
        kind: action,             // "reap", "blast", "windup" or "lightsout"
        start: millis(),
        unit: unit,
        rect: rect,
        from: { x: rect.cx, y: rect.cy },
        onImpact: onImpact,
        onDone: onDone,
        impacted: false,
        message: ""
    });
}

// True if Death just dropped to half HP and hasn't transformed yet.
// TurnSystem.js checks this before checkBattleOver(), like the burst and slime splits.
function deathBossHasPendingTransform() {
    for (let i = 0; i < battle.enemies.length; i++) {
        if (deathBossWillTransform(battle.enemies[i])) {
            return true;
        }
    }
    return false;
}

function deathBossWillTransform(e) {
    return e.type === "death-boss" && e.hp > 0 && e.hp <= e.maxHp * DEATH_STATS.enrageFraction && !e.transformStarted;
}

// Plays the transformation, then calls onDone(message) once the mist has cleared
function playDeathTransformAnimation(onDone) {
    for (let i = 0; i < battle.enemies.length; i++) {
        const e = battle.enemies[i];
        if (deathBossWillTransform(e)) {
            e.transformStarted = true;
            deathBossAnims.push({
                kind: "transform",
                start: millis(),
                unit: e,
                rect: getDeathDrawRect(i),
                onDone: onDone,
                puffs: null,
                flipped: false,
                message: "Death shrouds himself in dark mist... and emerges glowing with dark power!"
            });
            return;
        }
    }
    onDone("");
}

// True if Death has hit 0 HP and hasn't burst yet.
// TurnSystem.js checks this before checkBattleOver(), like the slime splits.
function deathBossHasPendingBurst() {
    for (let i = 0; i < battle.enemies.length; i++) {
        if (deathBossWillBurst(battle.enemies[i])) {
            return true;
        }
    }
    return false;
}

function deathBossWillBurst(e) {
    return e.type === "death-boss" && e.hp <= 0 && !e.burstStarted;
}

// Plays the burst, then calls onDone(message) once the souls have drifted away
function playDeathBurstAnimation(onDone) {
    for (let i = 0; i < battle.enemies.length; i++) {
        const e = battle.enemies[i];
        if (deathBossWillBurst(e)) {
            e.burstStarted = true;
            e.hiddenByBossAnim = true; // drawEnemies hides it; the animation draws it instead
            deathBossAnims.push({
                kind: "burst",
                start: millis(),
                unit: e,
                rect: getDeathDrawRect(i),
                onDone: onDone,
                init: false,
                burstDone: false,
                message: ""
            });
            return;
        }
    }
    onDone("");
}

// ---------- Called every frame from drawBattleScreen ----------

// Call inside the shake push, after updateAndDrawSlimeBossAnimations()
function updateAndDrawDeathBossAnimations() {
    const now = millis();
    for (let i = deathBossAnims.length - 1; i >= 0; i--) {
        const a = deathBossAnims[i];
        const elapsed = now - a.start;

        let finished = false;
        if (a.kind === "reap") {
            finished = updateReap(a, elapsed);
        } else if (a.kind === "blast") {
            finished = updateBlast(a, elapsed);
        } else if (a.kind === "windup") {
            finished = updateDeathWindup(a, elapsed);
        } else if (a.kind === "lightsout") {
            finished = updateLightsOut(a, elapsed);
        } else if (a.kind === "beam") {
            finished = updateSoulBeam(a, elapsed);
        } else if (a.kind === "burst") {
            finished = updateDeathBurst(a, elapsed);
        } else if (a.kind === "transform") {
            finished = updateDeathTransform(a, elapsed);
        }

        if (finished) {
            deathBossAnims.splice(i, 1);
            a.onDone(a.message);
        }
    }
    updateAndDrawDeathParticles();
}

// Call right before drawBattleBanner(), outside the shake push
function drawDeathBossOverlay() {
    drawDeathChargeVignette();
    drawDeathFlash();
    drawLightsOut();
    drawSoulBeam();
}

// ---------- Soul Reap ----------

function updateReap(a, elapsed) {
    const e = a.unit;
    const rect = a.rect;
    const n = DEATH_STATS.scytheCount;
    const target = DEATH_PLAYER_CENTER;

    if (!a.scythes) {
        a.scythes = [];
        a.hits = 0;
        deathResetTally(e);
        for (let i = 0; i < n; i++) {
            a.scythes.push({ start: null, hit: false });
            e.scytheAway[i] = true; // this animation draws them now
        }
    }

    const lastHit = DEATH_REAP_WINDUP_TIME + (n - 1) * DEATH_REAP_STAGGER + DEATH_REAP_FLIGHT_TIME;
    const returnStart = lastHit + DEATH_REAP_HOLD_TIME;
    const total = returnStart + DEATH_REAP_RETURN_TIME;

    for (let i = 0; i < n; i++) {
        const s = a.scythes[i];
        const fireTime = DEATH_REAP_WINDUP_TIME + i * DEATH_REAP_STAGGER;
        const hitTime = fireTime + DEATH_REAP_FLIGHT_TIME;
        const stuck = reapStuckPos(i, n);

        // landing: damage per scythe
        if (elapsed >= hitTime && !s.hit) {
            s.hit = true;
            a.hits++;
            deathReapHit(e);
            startSlimeBossShake(4);
            for (let k = 0; k < 10; k++) {
                const angle = random(TWO_PI);
                spawnDeathParticle(target.x + stuck.x, target.y + stuck.y, cos(angle) * random(1, 4), sin(angle) * random(1, 4),
                    random(3, 6), 350, SOUL_WHITE, 0.1);
            }
            if (a.hits === n) {
                a.onImpact(); // bleed + banner text once the last scythe lands
            }
        }

        if (elapsed < fireTime) {
            // ring widens and spins up
            const w = min(elapsed / DEATH_REAP_WINDUP_TIME, 1);
            const spread = 1 + 0.45 * w * (2 - w);
            const pos = getDeathScythePos(e, rect, i, spread);
            drawScythe(pos.x, pos.y, pos.angle + HALF_PI + elapsed * 0.012 * w, 1, deathScythesDark(e));
        } else if (elapsed < hitTime) {
            // flies at the player, spinning
            if (!s.start) {
                s.start = getDeathScythePos(e, rect, i, 1.45);
            }
            const t = (elapsed - fireTime) / DEATH_REAP_FLIGHT_TIME;
            const te = t * t;
            const x = lerp(s.start.x, target.x + stuck.x, te);
            const y = lerp(s.start.y, target.y + stuck.y, te) - sin(PI * t) * 40;
            if (random() < 0.7) {
                spawnDeathParticle(x, y, random(-0.4, 0.4), random(-0.4, 0.4), random(3, 6), 300, SOUL_GLOW, 0);
            }
            drawScythe(x, y, elapsed * 0.04, 1, deathScythesDark(e));
        } else if (elapsed < returnStart) {
            // stuck in the player
            drawScythe(target.x + stuck.x, target.y + stuck.y, stuck.rot, 1, deathScythesDark(e));
        } else {
            // fly back to wherever the ring is now
            const t = min((elapsed - returnStart) / DEATH_REAP_RETURN_TIME, 1);
            const te = 1 - (1 - t) * (1 - t);
            const home = getDeathScythePos(e, rect, i, 1);
            const x = lerp(target.x + stuck.x, home.x, te);
            const y = lerp(target.y + stuck.y, home.y, te) - sin(PI * t) * 50;
            drawScythe(x, y, stuck.rot + t * 12, 1, deathScythesDark(e));
        }
    }

    if (elapsed >= total) {
        for (let i = 0; i < n; i++) {
            e.scytheAway[i] = false; // back in the ring
        }
        return true;
    }
    return false;
}

// Where each scythe ends up stuck in the player (offset from the player's center)
function reapStuckPos(i, n) {
    return {
        x: (i - (n - 1) / 2) * 14,
        y: ((i % 2) * 2 - 1) * 12,
        rot: -0.8 + i * 0.45
    };
}

// ---------- Soul Blast ----------

function updateBlast(a, elapsed) {
    const e = a.unit;
    const rect = a.rect;
    const n = DEATH_STATS.ghostCount;

    if (!a.ghosts) {
        a.ghosts = [];
        a.hitCount = 0;
        deathResetTally(e);
        for (let i = 0; i < n; i++) {
            a.ghosts.push({
                fireTime: DEATH_BLAST_FIRST_DELAY + i * DEATH_BLAST_GAP + random(0, 25),
                sx: a.from.x + random(-rect.size * 0.3, rect.size * 0.3),
                sy: a.from.y + random(-rect.size * 0.35, rect.size * 0.25),
                aimX: DEATH_PLAYER_CENTER.x + random(-25, 25),
                aimY: DEATH_PLAYER_CENTER.y + random(-40, 40),
                phase: random(TWO_PI),
                amp: random(15, 45),
                size: random(24, 38),
                fired: false,
                hit: false
            });
        }
    }

    let lastHitTime = 0;
    for (let i = 0; i < n; i++) {
        const g = a.ghosts[i];
        const hitTime = g.fireTime + DEATH_BLAST_FLIGHT_TIME;
        lastHitTime = max(lastHitTime, hitTime);

        if (elapsed >= g.fireTime && !g.fired) {
            g.fired = true;
            for (let k = 0; k < 3; k++) {
                spawnDeathParticle(g.sx, g.sy, random(-1.5, 0.5), random(-1, 1), random(3, 5), 250, SOUL_WHITE, 0);
            }
        }
        if (g.fired && !g.hit) {
            if (elapsed >= hitTime) {
                g.hit = true;
                a.hitCount++;
                deathGhostHit(e); // damage lands per ghost
                startSlimeBossShake(2);
                for (let k = 0; k < 4; k++) {
                    const angle = random(TWO_PI);
                    spawnDeathParticle(g.aimX, g.aimY, cos(angle) * 2.5, sin(angle) * 2.5 - 1, random(3, 5), 300, SOUL_WHITE, 0.1);
                }
                if (a.hitCount === n) {
                    a.onImpact(); // banner text once the last ghost lands
                }
            } else {
                // ghost in flight: weaves up and down, head pointing at the player
                const t = (elapsed - g.fireTime) / DEATH_BLAST_FLIGHT_TIME;
                const x = lerp(g.sx, g.aimX, t);
                const y = lerp(g.sy, g.aimY, t) + sin(t * PI * 3 + g.phase) * g.amp * (1 - t);
                const tilt = atan2(g.aimY - g.sy, g.aimX - g.sx) + HALF_PI + cos(t * PI * 3 + g.phase) * 0.3;
                drawSoul(x, y, g.size, min(t / 0.15, 1), tilt);
            }
        }
    }

    return elapsed >= lastHitTime + 300;
}

// A white ghost, drawn around (x, y). Its head points along "up" before tilt is applied.
function drawSoul(x, y, size, alpha, tilt, col, glow) {
    const body = col || SOUL_WHITE;      // optional colours, white by default
    const aura = glow || SOUL_GLOW;
    const r = size / 2;
    push();
    translate(x, y);
    rotate(tilt);
    noStroke();
    fill(aura[0], aura[1], aura[2], 45 * alpha);
    ellipse(0, r * 0.3, size * 1.9, size * 1.9);

    fill(body[0], body[1], body[2], 240 * alpha);
    beginShape();
    vertex(-r, r * 0.2);
    bezierVertex(-r, -r * 1.5, r, -r * 1.5, r, r * 0.2); // round head
    vertex(r, r);
    quadraticVertex(r * 0.67, r * 1.5, r * 0.33, r);     // wavy tail
    quadraticVertex(0, r * 0.5, -r * 0.33, r);
    quadraticVertex(-r * 0.67, r * 1.5, -r, r);
    endShape(CLOSE);

    fill(30, 30, 60, 230 * alpha);
    ellipse(-r * 0.35, -r * 0.15, r * 0.3, r * 0.45);    // eyes
    ellipse(r * 0.35, -r * 0.15, r * 0.3, r * 0.45);
    ellipse(0, r * 0.35, r * 0.25, r * 0.35);            // mouth
    pop();
}

// ---------- Lights Out windup ----------

function updateDeathWindup(a, elapsed) {
    if (!a.impacted) {
        a.impacted = true;
        a.onImpact(); // marks Death as charging; drawDeathBossExtras starts the aura
        // a ring of dark sparks flares outward as the hand goes up
        for (let i = 0; i < 24; i++) {
            const angle = random(TWO_PI);
            spawnDeathParticle(a.rect.cx, a.rect.cy, cos(angle) * random(2, 5), sin(angle) * random(2, 5),
                random(4, 8), 500, random() < 0.5 ? DEATH_RED : DEATH_DARK, 0);
        }
    }
    return elapsed >= DEATH_WINDUP_TIME;
}

// Screen edges creep darker while Death is charging (outside the shake push)
function drawDeathChargeVignette() {
    let ramp = 0;
    for (let i = 0; i < battle.enemies.length; i++) {
        const e = battle.enemies[i];
        if (e.type === "death-boss" && e.charging) {
            ramp = max(ramp, min((millis() - e.chargeStart) / 1500, 1));
        }
    }
    if (ramp <= 0) {
        return;
    }
    const pulse = 0.85 + 0.15 * sin(millis() * 0.008);
    const ctx = drawingContext;
    const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, width * 0.65);
    g.addColorStop(0, "rgba(20, 0, 10, 0)");
    g.addColorStop(1, "rgba(20, 0, 10, " + (0.75 * ramp * pulse) + ")");
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
}

// ---------- Lights Out ----------

// Logic only: the drawing happens in drawLightsOut() so it can sit above everything
function updateLightsOut(a, elapsed) {
    if (!a.slashes) {
        a.slashes = [];
        for (let i = 0; i < DEATH_LO_SLASH_COUNT; i++) {
            const last = i === DEATH_LO_SLASH_COUNT - 1;
            a.slashes.push({
                start: DEATH_LO_FIRST_SLASH + i * DEATH_LO_SLASH_GAP,
                angle: last ? 2.4 : (i % 2 === 0 ? 2.6 : 0.5) + random(-0.4, 0.4),
                offset: last ? 0 : random(-30, 30),
                thick: last ? 34 : random(14, 22),
                big: last
            });
        }
    }
    deathLightsOutState = { elapsed: elapsed, slashes: a.slashes };

    // the damage lands on the last slash, while the screen is still black
    const lastSlash = a.slashes[a.slashes.length - 1];
    if (!a.impacted && elapsed >= lastSlash.start) {
        a.impacted = true;
        a.onImpact();
    }

    if (elapsed >= deathLightsOutHoldEnd() + DEATH_LO_FADE_OUT) {
        deathLightsOutState = null;
        return true;
    }
    return false;
}

function deathLightsOutHoldEnd() {
    const lastStart = DEATH_LO_FIRST_SLASH + (DEATH_LO_SLASH_COUNT - 1) * DEATH_LO_SLASH_GAP;
    return lastStart + DEATH_LO_SLASH_LIFE + DEATH_LO_HOLD_AFTER;
}

function drawLightsOut() {
    const lo = deathLightsOutState;
    if (!lo) {
        return;
    }
    const t = lo.elapsed;
    const holdEnd = deathLightsOutHoldEnd();

    let black;
    if (t < DEATH_LO_FADE_IN) {
        black = t / DEATH_LO_FADE_IN;
    } else if (t < holdEnd) {
        black = 1;
    } else {
        black = max(0, 1 - (t - holdEnd) / DEATH_LO_FADE_OUT);
    }

    push();
    noStroke();
    fill(0, 255 * black);
    rect(-50, -50, width + 100, height + 100); // oversized so screen shake can't show edges
    pop();

    const silhouetteAlpha = constrain((t - DEATH_LO_SILHOUETTE_START) / DEATH_LO_SILHOUETTE_FADE, 0, 1)
        * (t < holdEnd ? 1 : black);
    drawLightsOutSilhouette(t, silhouetteAlpha, lo.slashes);

    for (let i = 0; i < lo.slashes.length; i++) {
        drawDeathSlash(lo.slashes[i], t - lo.slashes[i].start);
    }
}

// The player as a flat white shape that flinches each time it's cut
function drawLightsOutSilhouette(t, alpha, slashes) {
    if (alpha <= 0) {
        return;
    }
    let hit = 0;
    for (let i = 0; i < slashes.length; i++) {
        const age = t - slashes[i].start;
        if (age >= 0 && age < 160) {
            hit = max(hit, 1 - age / 160);
        }
    }
    drawDeathSilhouette(alpha, hit);
}

// The player as a flat white shape. hit (0 to 1) makes it shake and blush pink.
// Used by Lights Out and Soul Beam.
function drawDeathSilhouette(alpha, hit) {
    if (alpha <= 0) {
        return;
    }
    const cx = DEATH_PLAYER_CENTER.x + hit * random(-7, 7);
    const cy = DEATH_PLAYER_CENTER.y + hit * random(-4, 4);
    const w = DEATH_PLAYER_RECT.w * DEATH_LO_SILHOUETTE_SCALE;
    const h = DEATH_PLAYER_RECT.h * DEATH_LO_SILHOUETTE_SCALE;
    const gfx = getDeathSilhouette();
    const other = 255 - 140 * hit; // blushes pink when struck

    push();
    if (gfx) {
        tint(255, other, other, 255 * alpha);
        image(gfx, cx - w / 2, cy - h / 2, w, h);
        noTint();
    } else {
        noStroke();
        fill(255, other, other, 255 * alpha);
        ellipse(cx, cy - h * 0.28, w * 0.32, w * 0.32);
        triangle(cx - w * 0.3, cy + h * 0.45, cx + w * 0.3, cy + h * 0.45, cx, cy - h * 0.1);
    }
    pop();
}

// Copy of the player's sprite with every visible pixel turned white (cached)
function getDeathSilhouette() {
    const img = getDeathPlayerImage();
    if (!img) {
        return null;
    }
    if (deathSilhouette.src !== img) {
        if (deathSilhouette.gfx) {
            deathSilhouette.gfx.remove();
        }
        const g = createGraphics(img.width, img.height);
        g.pixelDensity(1);
        g.image(img, 0, 0);
        g.loadPixels();
        for (let i = 0; i < g.pixels.length; i += 4) {
            if (g.pixels[i + 3] > 20) {
                g.pixels[i] = 255;
                g.pixels[i + 1] = 255;
                g.pixels[i + 2] = 255;
            }
        }
        g.updatePixels();
        deathSilhouette = { src: img, gfx: g };
    }
    return deathSilhouette.gfx;
}

function drawDeathSlash(s, age) {
    if (age < 0 || age > DEATH_LO_SLASH_LIFE) {
        return;
    }
    const life = age / DEATH_LO_SLASH_LIFE;
    const grow = min(age / 60, 1);          // streak shoots out quickly
    const alpha = 1 - life;
    const angles = s.big ? [s.angle, PI - s.angle] : [s.angle]; // the last one is an X

    if (s.big) {
        push();
        noStroke();
        fill(DEATH_RED[0], DEATH_RED[1], DEATH_RED[2], 110 * alpha);
        rect(-50, -50, width + 100, height + 100);
        pop();
    }

    push();
    for (let k = 0; k < angles.length; k++) {
        const ox = -sin(angles[k]) * s.offset;
        const oy = cos(angles[k]) * s.offset;
        drawDeathStreak(DEATH_PLAYER_CENTER.x + ox, DEATH_PLAYER_CENTER.y + oy,
            angles[k], 900 * grow, s.thick * (1 - life * 0.6), alpha);
    }
    pop();
}

// Red streak pointed at both ends with a pale hot core
function drawDeathStreak(cx, cy, angle, len, thick, alpha) {
    const dx = cos(angle);
    const dy = sin(angle);
    const nx = -dy;
    const ny = dx;

    noStroke();
    fill(DEATH_RED[0], DEATH_RED[1], DEATH_RED[2], 255 * alpha);
    beginShape();
    vertex(cx - dx * len / 2, cy - dy * len / 2);
    vertex(cx + nx * thick, cy + ny * thick);
    vertex(cx + dx * len / 2, cy + dy * len / 2);
    vertex(cx - nx * thick, cy - ny * thick);
    endShape(CLOSE);

    fill(255, 170, 170, 255 * alpha);
    beginShape();
    vertex(cx - dx * len / 2, cy - dy * len / 2);
    vertex(cx + nx * thick * 0.3, cy + ny * thick * 0.3);
    vertex(cx + dx * len / 2, cy + dy * len / 2);
    vertex(cx - nx * thick * 0.3, cy - ny * thick * 0.3);
    endShape(CLOSE);
}

// ---------- Soul Beam (phase 2) ----------

function deathBeamEnd() {
    return DEATH_BEAM_START + DEATH_BEAM_DURATION;
}

function deathBeamHoldEnd() {
    return deathBeamEnd() + DEATH_BEAM_PORTAL_CLOSE;
}

// Logic only: the drawing happens in drawSoulBeam() so it can sit above everything.
// The beam hits DEATH_STATS.beamTicks times, evenly spread over its 3 seconds.
function updateSoulBeam(a, elapsed) {
    const e = a.unit;
    const n = DEATH_STATS.beamTicks;

    if (!a.ticks) {
        a.ticks = [];
        a.hits = 0;
        a.lastTick = -10000;
        deathResetTally(e);
        for (let i = 0; i < n; i++) {
            a.ticks.push(false);
        }
    }

    const interval = DEATH_BEAM_DURATION / n;
    for (let i = 0; i < n; i++) {
        const tickTime = DEATH_BEAM_START + (i + 0.5) * interval;
        if (elapsed >= tickTime && !a.ticks[i]) {
            a.ticks[i] = true;
            a.hits++;
            a.lastTick = elapsed;
            deathBeamHit(e);
            startSlimeBossShake(2);
            if (a.hits === n) {
                a.onImpact(); // banner text once the last pulse lands
            }
        }
    }

    deathBeamState = { elapsed: elapsed, lastTick: a.lastTick, from: a.from };

    if (elapsed >= deathBeamHoldEnd() + DEATH_BEAM_FADE_OUT) {
        deathBeamState = null;
        return true;
    }
    return false;
}

// green or white, flipping over time (i offsets the pattern so neighbours differ)
function deathBeamColors(i, t) {
    const green = (i + floor(t / DEATH_BEAM_SWITCH_TIME)) % 2 === 0;
    if (green) {
        return { body: DEATH_BEAM_GREEN, glow: DEATH_BEAM_GREEN_GLOW };
    }
    return { body: SOUL_WHITE, glow: SOUL_GLOW };
}

function drawSoulBeam() {
    const st = deathBeamState;
    if (!st) {
        return;
    }
    const t = st.elapsed;
    const beamEnd = deathBeamEnd();
    const holdEnd = deathBeamHoldEnd();

    // the screen goes dark
    let black;
    if (t < DEATH_BEAM_FADE_IN) {
        black = t / DEATH_BEAM_FADE_IN;
    } else if (t < holdEnd) {
        black = 1;
    } else {
        black = max(0, 1 - (t - holdEnd) / DEATH_BEAM_FADE_OUT);
    }
    push();
    noStroke();
    fill(0, 255 * black);
    rect(-50, -50, width + 100, height + 100); // oversized so screen shake can't show edges
    pop();

    // the portal opens where Death was, stays while the beam fires, then closes
    let open = constrain((t - DEATH_BEAM_PORTAL_START) / DEATH_BEAM_PORTAL_OPEN, 0, 1);
    open = open * open * (3 - 2 * open);
    if (t > beamEnd) {
        open *= max(0, 1 - (t - beamEnd) / DEATH_BEAM_PORTAL_CLOSE);
    }
    drawDeathPortal(st.from.x, st.from.y, open, t);

    // beam strength: ramps up fast, fades out at the end
    let power = 0;
    if (t >= DEATH_BEAM_START && t <= beamEnd) {
        power = min((t - DEATH_BEAM_START) / 150, 1) * min((beamEnd - t) / 250, 1);
    }
    if (power > 0) {
        drawBeamBody(st.from, DEATH_PLAYER_CENTER, t, power);
    }

    // the same white player silhouette Lights Out uses, shaking while the beam hits it
    const silhouetteAlpha = constrain((t - DEATH_LO_SILHOUETTE_START) / DEATH_LO_SILHOUETTE_FADE, 0, 1)
        * (t < holdEnd ? 1 : black);
    let hit = 0;
    if (power > 0) {
        hit = 0.4 + 0.5 * max(0, 1 - (t - st.lastTick) / 120); // extra flinch on each pulse
    }
    drawDeathSilhouette(silhouetteAlpha, hit);

    if (power > 0) {
        drawBeamImpact(DEATH_PLAYER_CENTER, t, power);
    }
}

// A swirling red portal, centred on (cx, cy). open = 0 (gone) to 1 (fully open).
function drawDeathPortal(cx, cy, open, t) {
    if (open <= 0) {
        return;
    }
    const w = 120 * open;
    const h = 180 * open;
    const pulse = 0.85 + 0.15 * sin(t * 0.012);

    push();
    translate(cx, cy);
    noStroke();
    blendMode(ADD);
    for (let k = 0; k < 5; k++) {
        fill(DEATH_RED[0], DEATH_RED[1], DEATH_RED[2], 24 * pulse);
        ellipse(0, 0, w * (1.1 + 0.25 * k), h * (1.1 + 0.2 * k));
    }
    blendMode(BLEND);

    fill(30, 0, 8);
    ellipse(0, 0, w, h);                          // dark centre

    noFill();
    for (let i = 0; i < 4; i++) {                 // spinning red arcs, alternating direction
        const s = 1 - i * 0.2;
        const spin = t * 0.005 * (i % 2 === 0 ? 1 : -1) + i * 1.3;
        stroke(DEATH_RED[0], DEATH_RED[1], DEATH_RED[2], 255 - i * 45);
        strokeWeight(max(1, 6 - i * 1.3));
        arc(0, 0, w * s, h * s, spin, spin + 1.9);
        arc(0, 0, w * s, h * s, spin + PI, spin + PI + 1.9);
    }
    stroke(255, 90, 90, 200 * pulse);
    strokeWeight(2);
    ellipse(0, 0, w * 1.02, h * 1.02);            // bright rim
    pop();
}

// One slice of the beam as a quad from distance d0 to d1 along the beam (u = direction, n = sideways)
function drawBeamQuad(from, ux, uy, nx, ny, d0, d1, w0, w1) {
    beginShape();
    vertex(from.x + ux * d0 + nx * w0 / 2, from.y + uy * d0 + ny * w0 / 2);
    vertex(from.x + ux * d1 + nx * w1 / 2, from.y + uy * d1 + ny * w1 / 2);
    vertex(from.x + ux * d1 - nx * w1 / 2, from.y + uy * d1 - ny * w1 / 2);
    vertex(from.x + ux * d0 - nx * w0 / 2, from.y + uy * d0 - ny * w0 / 2);
    endShape(CLOSE);
}

// The beam itself: green and white bands sliding out of the portal, a hot core,
// and a stream of souls riding along it (also alternating green / white)
function drawBeamBody(from, to, t, power) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = sqrt(dx * dx + dy * dy);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const segCount = 36;
    const segLen = len / segCount;

    // width at distance d: a bit thinner at the portal, a bit wobbly
    const widthAt = function (d, i) {
        return DEATH_BEAM_WIDTH * power * (0.75 + 0.25 * d / len) * (0.9 + 0.1 * sin(t * 0.03 + i));
    };

    push();
    noStroke();

    // pass 1: soft glow around the beam
    blendMode(ADD);
    for (let i = 0; i < segCount; i++) {
        const d0 = i * segLen;
        const d1 = d0 + segLen + 1;
        const green = (floor((d0 - t * 0.45) / DEATH_BEAM_BAND_LEN) & 1) === 0;
        const glow = green ? DEATH_BEAM_GREEN_GLOW : SOUL_GLOW;
        fill(glow[0], glow[1], glow[2], 45);
        drawBeamQuad(from, ux, uy, nx, ny, d0, d1, widthAt(d0, i) * 2, widthAt(d1, i + 1) * 2);
    }
    blendMode(BLEND);

    // pass 2: the bands, sliding from the portal toward the player
    for (let i = 0; i < segCount; i++) {
        const d0 = i * segLen;
        const d1 = d0 + segLen + 1;
        const green = (floor((d0 - t * 0.45) / DEATH_BEAM_BAND_LEN) & 1) === 0;
        const col = green ? DEATH_BEAM_GREEN : SOUL_WHITE;
        fill(col[0], col[1], col[2], 215);
        drawBeamQuad(from, ux, uy, nx, ny, d0, d1, widthAt(d0, i), widthAt(d1, i + 1));
    }

    // hot core down the middle
    stroke(255, 255 * power);
    strokeWeight(6 * power);
    line(from.x, from.y, to.x, to.y);
    noStroke();

    // souls streaming out of the portal along the beam
    const count = 26;
    const heading = atan2(dy, dx) + HALF_PI;
    for (let i = 0; i < count; i++) {
        const u = (t / 900 + i / count) % 1;
        const sideways = sin(u * PI * 5 + i * 1.7) * 26 * power;
        const x = from.x + dx * u + nx * sideways;
        const y = from.y + dy * u + ny * sideways;
        const size = 22 + (i * 7) % 14;
        const col = deathBeamColors(i, t);
        drawSoul(x, y, size, min(u / 0.08, 1) * power, heading, col.body, col.glow);
    }
    pop();
}

// Glow and sparks where the beam hits the player
function drawBeamImpact(to, t, power) {
    const col = deathBeamColors(0, t);
    const pulse = 0.8 + 0.2 * sin(t * 0.05);

    push();
    noStroke();
    blendMode(ADD);
    for (let k = 0; k < 4; k++) {
        fill(col.glow[0], col.glow[1], col.glow[2], 38 * power);
        ellipse(to.x, to.y, (70 + 30 * k) * pulse, (90 + 36 * k) * pulse);
    }
    blendMode(BLEND);
    for (let k = 0; k < 4; k++) {
        const angle = random(TWO_PI);
        const dist = random(10, 70);
        const c = deathBeamColors(k, t).body;
        fill(c[0], c[1], c[2], 220 * power);
        ellipse(to.x + cos(angle) * dist, to.y + sin(angle) * dist, random(3, 7));
    }
    pop();
}

// ---------- Half-HP transformation ----------

function updateDeathTransform(a, elapsed) {
    const e = a.unit;
    const rect = a.rect;
    const total = DEATH_TRANSFORM_MIST_TIME + DEATH_TRANSFORM_HOLD_TIME + DEATH_TRANSFORM_CLEAR_TIME;

    if (!a.puffs) {
        a.puffs = [];
        for (let i = 0; i < 16; i++) {
            a.puffs.push({
                ox: random(-0.45, 0.45) * rect.size,
                oy: random(0.05, 0.95) * rect.size,
                r: random(0.2, 0.34) * rect.size,
                phase: random(TWO_PI)
            });
        }
    }

    // how thick the mist is: builds up, holds, then clears
    let d;
    if (elapsed < DEATH_TRANSFORM_MIST_TIME) {
        d = pow(elapsed / DEATH_TRANSFORM_MIST_TIME, 1.5);
    } else if (elapsed < DEATH_TRANSFORM_MIST_TIME + DEATH_TRANSFORM_HOLD_TIME) {
        d = 1;
    } else {
        d = max(0, 1 - (elapsed - DEATH_TRANSFORM_MIST_TIME - DEATH_TRANSFORM_HOLD_TIME) / DEATH_TRANSFORM_CLEAR_TIME);
    }

    // the change happens while he's hidden: glowing version, dark particles surge from his feet
    if (!a.flipped && elapsed >= DEATH_TRANSFORM_MIST_TIME) {
        a.flipped = true;
        e.transformed = true;
        e.flareStart = millis();
        for (let k = 0; k < 40; k++) {
            spawnDeathParticle(rect.x + random(rect.size * 0.1, rect.size * 0.9), rect.y + rect.size - random(0, 10),
                random(-0.6, 0.6), random(-3, -0.8), random(4, 10), random(700, 1200),
                random() < 0.5 ? DEATH_GLOW_RED : DEATH_DARK, -0.01, true);
        }
    }

    // the mist cloud over his body
    push();
    noStroke();
    for (let i = 0; i < a.puffs.length; i++) {
        const p = a.puffs[i];
        const x = rect.cx + p.ox + sin(elapsed * 0.003 + p.phase) * 10;
        const y = rect.y + p.oy + cos(elapsed * 0.0025 + p.phase) * 8;
        fill(30, 12, 40, 235 * d * (0.7 + 0.3 * sin(elapsed * 0.004 + p.phase)));
        ellipse(x, y, p.r * 2, p.r * 1.7);
    }
    pop();

    // wisps swirling around him
    if (random() < 0.15 + 0.6 * d) {
        const angle = random(TWO_PI);
        const radius = rect.size * random(0.35, 0.7);
        spawnMist(rect.cx + cos(angle) * radius, rect.cy + sin(angle) * radius * 0.7 + rect.size * 0.1,
            -sin(angle) * 1.2, cos(angle) * 0.8, random(30, 60), random(700, 1100));
    }

    return elapsed >= total;
}

// ---------- Death's burst ----------

function updateDeathBurst(a, elapsed) {
    const e = a.unit;
    const rect = a.rect;
    const img = enemyImages[e.type];
    updateDeathOrbit(e); // the scythes keep circling until the burst
    e.orbitSpeedMul = 3;

    if (!a.init) {
        a.init = true;
        for (let i = 0; i < e.scytheAway.length; i++) {
            e.scytheAway[i] = true; // drawn here, since drawEnemies hides everything
        }
    }

    if (elapsed < DEATH_BURST_BUILD_TIME) {
        // shakes harder and whitens, scythes spread out, souls start leaking upward
        const t = elapsed / DEATH_BURST_BUILD_TIME;
        const jiggle = sin(elapsed * 0.12) * (2 + 8 * t);
        push();
        if (img) {
            if (deathSpriteDark(e)) {
                tint(0, 0, 0, 255); // still black if he died transformed
            }
            image(img, rect.x + jiggle, rect.y, rect.size, rect.size);
            noTint();
            blendMode(ADD);
            tint(255, 255 * t * t);
            image(img, rect.x + jiggle, rect.y, rect.size, rect.size);
            noTint();
            blendMode(BLEND);
        } else {
            noStroke();
            fill(255, 255 * t);
            rect(rect.x + jiggle, rect.y, rect.size, rect.size);
        }
        pop();

        for (let i = 0; i < e.scytheAway.length; i++) {
            const pos = getDeathScythePos(e, rect, i, 1 + 0.5 * t);
            drawScythe(pos.x, pos.y, pos.angle + HALF_PI, 1 - 0.3 * t, deathScythesDark(e));
        }

        if (random() < 0.3 + 0.6 * t) {
            spawnSoul(rect.x + random(rect.size * 0.2, rect.size * 0.8), rect.y + random(rect.size * 0.2, rect.size * 0.7),
                random(-0.4, 0.4), random(-1.8, -0.8), random(18, 28), 1400);
        }
    } else if (!a.burstDone) {
        a.burstDone = true;
        deathFlashStart = millis();
        startSlimeBossShake(9);

        // the big burst: souls shoot upward from where Death stood
        for (let k = 0; k < 70; k++) {
            spawnSoul(rect.cx + random(-rect.size * 0.3, rect.size * 0.3), rect.cy + random(-rect.size * 0.2, rect.size * 0.3),
                random(-2.2, 2.2), random(-9, -3), random(18, 34), random(1200, 1900));
        }
        // the scythes dissolve into souls too
        for (let i = 0; i < e.scytheAway.length; i++) {
            const pos = getDeathScythePos(e, rect, i, 1.5);
            for (let k = 0; k < 5; k++) {
                spawnSoul(pos.x, pos.y, random(-1, 1), random(-5, -2), random(16, 22), 1400);
            }
        }
        a.message = "Death bursts into a thousand souls!";
    }

    return elapsed >= DEATH_BURST_BUILD_TIME + DEATH_BURST_AFTER_TIME;
}

function drawDeathFlash() {
    const age = millis() - deathFlashStart;
    if (age < 0 || age > DEATH_FLASH_TIME) {
        return;
    }
    push();
    noStroke();
    fill(255, 255, 255, 200 * (1 - age / DEATH_FLASH_TIME));
    rect(-50, -50, width + 100, height + 100);
    pop();
}

// ---------- Particles ----------

function spawnDeathParticle(x, y, vx, vy, size, life, col, gravity, glow) {
    deathParticles.push({
        x: x, y: y, vx: vx, vy: vy, size: size,
        life: life, maxLife: life, col: col,
        gravity: gravity, soul: false, phase: 0, sway: 0,
        glow: glow === true, mist: false
    });
}

// A soft dark cloud puff (fades in and out)
function spawnMist(x, y, vx, vy, size, life) {
    deathParticles.push({
        x: x, y: y, vx: vx, vy: vy, size: size,
        life: life, maxLife: life, col: [30, 12, 40],
        gravity: 0, soul: false, phase: 0, sway: 0,
        glow: false, mist: true
    });
}

// A ghost that drifts upward, swaying side to side
function spawnSoul(x, y, vx, vy, size, life) {
    deathParticles.push({
        x: x, y: y, vx: vx, vy: vy, size: size,
        life: life, maxLife: life, col: SOUL_WHITE,
        gravity: -0.02, soul: true, phase: random(TWO_PI), sway: random(4, 12),
        glow: false, mist: false
    });
}

function updateAndDrawDeathParticles() {
    const dt = deltaTime / 16.67; // keeps speed the same at any frame rate
    push();
    noStroke();
    for (let i = deathParticles.length - 1; i >= 0; i--) {
        const p = deathParticles[i];
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= deltaTime;
        if (p.life <= 0) {
            deathParticles.splice(i, 1);
            continue;
        }

        const alpha = p.life / p.maxLife;
        if (p.mist) {
            const age = p.maxLife - p.life;
            fill(p.col[0], p.col[1], p.col[2], 140 * sin(PI * age / p.maxLife));
            ellipse(p.x, p.y, p.size, p.size * 0.8);
        } else if (p.soul) {
            const age = p.maxLife - p.life;
            const a = min(1, age / 150) * min(1, alpha * 2);
            drawSoul(p.x + sin(age * 0.006 + p.phase) * p.sway, p.y, p.size, a, atan2(p.vy, p.vx) + HALF_PI);
        } else {
            if (p.glow) {
                blendMode(ADD);
                fill(p.col[0], p.col[1], p.col[2], 60 * alpha);
                ellipse(p.x, p.y, p.size * 2.5, p.size * 2.5);
                blendMode(BLEND);
            }
            fill(p.col[0], p.col[1], p.col[2], 230 * alpha);
            ellipse(p.x, p.y, p.size, p.size);
        }
    }
    pop();
}