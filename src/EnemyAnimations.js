// EnemyAnimations.js: enemy attack animations (visual only).
// Uses p5 random(), not GameRNG, so animations never change the seeded gameplay rolls.
//
// playEnemyAnimation(enemyIndex, "slam", onImpact, onFinish)
//   onImpact runs the moment the attack lands (TurnSystem applies the damage there)
//   onFinish runs when the enemy is back in place (TurnSystem moves to the next turn)
// drawEnemies asks getEnemyAnimTransform(i) where to draw each enemy.
//
// Three movement styles - each attack picks one and tunes its numbers:
//   lunge - wind up, dash to the player, hit, go back home   (lunge: {...})
//   slam  - jump up over the player and slam down             (slam: {...})
//   throw - stay home and fire a projectile / wave            (launch + impactFrame)

let activeEnemyAnim = null;
let enemyParticles = [];
let screenShake = { frames: 0, total: 0, power: 0 };

// Colors [r, g, b]
const FX_DUST = [150, 120, 90];
const FX_STAR = [255, 235, 120];
const FX_WHITE = [255, 255, 255];
const FX_GOOP = [110, 200, 80];
const FX_POISON = [130, 220, 90];
const FX_ICE = [190, 235, 255];
const FX_BONE = [240, 235, 220];
const FX_BLOOD = [220, 40, 40];

// ====================== ANIMATION LIST ======================
// duration = total frames (60 = 1 second)
// lunge: windup = frames leaning back, backup = px leaned back, dash = frames to reach the player,
//        hold = frames at the player, hop = arc height of the dash, spin = rolls, jitter = buzzing
// slam:  windup, rise, hang (frames floating at the top), drop, splat (frames squashed), peak = px high
// throw: launch = frame the projectile leaves, impactFrame = frame it hits
// impactFx = effects when the attack lands, every = runs each frame, draw = draws a projectile
const ENEMY_ANIMS = {
    // ---- slimes ----
    roll: {
        duration: 60, transform: lungeTransform, impactFx: bonkFx,
        lunge: { windup: 10, backup: 15, dash: 18, hold: 6, hop: 0, spin: true, jitter: 0 }
    },
    slam: {
        duration: 75, transform: slamTransform, impactFx: slamImpactFx, shake: [22, 12],
        slam: { windup: 12, rise: 20, hang: 0, drop: 6, splat: 12, peak: 170 }
    },
    crush: {
        duration: 95, transform: slamTransform, impactFx: slamImpactFx, shake: [30, 18],
        slam: { windup: 16, rise: 24, hang: 14, drop: 5, splat: 14, peak: 230 }
    },
    goopWave: {
        duration: 58, transform: throwTransform, impactFx: goopSplashFx, every: emitGoopWave,
        launch: 12, impactFrame: 36
    },

    // ---- pig ----
    headbutt: {
        duration: 50, transform: lungeTransform, impactFx: bonkFx,
        lunge: { windup: 12, backup: 25, dash: 10, hold: 8, hop: 0, spin: false, jitter: 0 }
    },
    charge: {
        duration: 66, transform: lungeTransform, impactFx: chargeImpactFx, every: emitChargeDust,
        lunge: { windup: 22, backup: 50, dash: 9, hold: 10, hop: 0, spin: false, jitter: 0 }
    },

    // ---- rat ----
    bite: {
        duration: 46, transform: lungeTransform, impactFx: biteFx,
        lunge: { windup: 8, backup: 15, dash: 8, hold: 8, hop: 25, spin: false, jitter: 0 }
    },
    plagueBite: {
        duration: 50, transform: lungeTransform, impactFx: plagueBiteFx,
        lunge: { windup: 8, backup: 15, dash: 8, hold: 10, hop: 25, spin: false, jitter: 0 }
    },

    // ---- ice cube ----
    iceShard: {
        duration: 56, transform: throwTransform, impactFx: shatterFx, draw: drawIceShards,
        launch: 12, impactFrame: 34
    },
    frostTouch: {
        duration: 56, transform: lungeTransform, impactFx: frostFx,
        lunge: { windup: 10, backup: 10, dash: 14, hold: 12, hop: 0, spin: false, jitter: 0 }
    },

    // ---- skeleton ----
    boneSwipe: {
        duration: 52, transform: lungeTransform, impactFx: swipeFx,
        lunge: { windup: 10, backup: 20, dash: 10, hold: 10, hop: 0, spin: false, jitter: 0 }
    },
    boneThrow: {
        duration: 56, transform: throwTransform, impactFx: boneHitFx, draw: drawThrownBone,
        launch: 12, impactFrame: 34
    },

    // ---- bee swarm ----
    sting: {
        duration: 56, transform: lungeTransform, impactFx: stingFx,
        lunge: { windup: 8, backup: 10, dash: 14, hold: 10, hop: 20, spin: false, jitter: 6 }
    }
};

// ====================== START / CHECK ======================
function playEnemyAnimation(enemyIndex, type, onImpact, onFinish) {
    const def = ENEMY_ANIMS[type];
    if (def === undefined) {
        // unknown animation: just do the attack with no animation
        console.warn("No enemy animation called '" + type + "'");
        if (onImpact) onImpact();
        if (onFinish) onFinish();
        return;
    }
    activeEnemyAnim = {
        index: enemyIndex,
        type: type,
        def: def,
        frame: 0,
        impactFrame: getImpactFrame(def),
        onImpact: onImpact,
        onFinish: onFinish
    };
}

// The frame the attack lands, worked out from the movement numbers
function getImpactFrame(def) {
    if (def.lunge) return def.lunge.windup + def.lunge.dash;
    if (def.slam) return def.slam.windup + def.slam.rise + def.slam.hang + def.slam.drop;
    return def.impactFrame;
}

function isEnemyAnimationPlaying() {
    return activeEnemyAnim !== null;
}

// Call once per frame at the top of drawBattleScreen
function updateEnemyAnimations() {
    if (activeEnemyAnim !== null) {
        const anim = activeEnemyAnim;

        if (anim.def.every) anim.def.every(anim);

        if (anim.frame === anim.impactFrame) {
            if (anim.def.impactFx) anim.def.impactFx(anim);
            if (anim.onImpact) anim.onImpact();
        }

        anim.frame++;
        if (anim.frame >= anim.def.duration) {
            activeEnemyAnim = null;
            if (anim.onFinish) anim.onFinish();
        }
    }

    updateEnemyParticles();
    if (screenShake.frames > 0) screenShake.frames--;
}

// ====================== POSITIONS ======================
// Bottom-center of enemy i where it normally stands (same math as drawEnemies)
function getEnemyHome(index) {
    const e = battleEnemies[index];
    const size = e.size === "big" ? 160 : 90;
    const x = 450 + index * 130;
    return { x: x + size / 2, y: 200 + size, size: size };
}

// Bottom-center of the mage (the floor the player stands on)
function getPlayerFloorPoint() {
    return { x: MAGE_X + MAGE_SIZE / 2, y: MAGE_Y + MAGE_SIZE };
}

function getPlayerCenter() {
    return { x: MAGE_X + MAGE_SIZE / 2, y: MAGE_Y + MAGE_SIZE / 2 };
}

// Where a melee enemy's feet stop when it reaches the player (overlapping a little)
function getMeleeStop(home) {
    return { x: MAGE_X + MAGE_SIZE + home.size / 2 - 25, y: MAGE_Y + MAGE_SIZE };
}

// Where melee hits land on the player (their right side, chest height)
function getMeleeHitPoint() {
    return { x: MAGE_X + MAGE_SIZE - 20, y: MAGE_Y + MAGE_SIZE / 2 };
}

// Projectiles start at the enemy's front (left) edge, halfway up
function getProjectileFrom(anim) {
    const home = getEnemyHome(anim.index);
    return { x: home.x - home.size / 2, y: home.y - home.size / 2 };
}

// How drawEnemies should draw enemy i this frame
// dx/dy = offset from home, sx/sy = stretch (from the feet), rot = rotation (around the middle)
function getEnemyAnimTransform(index) {
    if (activeEnemyAnim !== null && activeEnemyAnim.index === index) {
        const t = activeEnemyAnim.def.transform(activeEnemyAnim);
        if (t.rot === undefined) t.rot = 0;
        return t;
    }
    return { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0 };
}

// ====================== MOVEMENT: LUNGE ======================
// lean back -> dash to the player -> hit -> go home
function lungeTransform(anim) {
    const L = anim.def.lunge;
    const f = anim.frame;
    const home = getEnemyHome(anim.index);
    const stop = getMeleeStop(home);
    const backX = home.x + L.backup;   // leaning away from the player
    const a = L.windup;
    const b = a + L.dash;
    const c = b + L.hold;

    let x = home.x;
    let y = home.y;
    let sx = 1;
    let sy = 1;

    if (f < a) {
        const t = f / a;
        x = lerp(home.x, backX, t);
        sx = 1 - 0.1 * t;
        sy = 1 + 0.08 * t;
    } else if (f < b) {
        const t = (f - a) / L.dash;
        const e = t * t;   // speeds up into the hit
        x = lerp(backX, stop.x, e);
        y = lerp(home.y, stop.y, e) - Math.sin(t * Math.PI) * L.hop;
        sx = 1.15;
        sy = 0.9;
    } else if (f < c) {
        const t = (f - b) / L.hold;
        x = stop.x;
        y = stop.y;
        sx = lerp(0.8, 1, t);   // squished from the hit, recovering
        sy = lerp(1.15, 1, t);
    } else {
        const t = (f - c) / (anim.def.duration - c);
        x = lerp(stop.x, home.x, t);
        y = lerp(stop.y, home.y, t) - Math.sin(t * Math.PI) * 20;   // little hop home
    }

    if (L.jitter > 0) {
        x += random(-L.jitter, L.jitter);
        y += random(-L.jitter, L.jitter);
    }

    let rot = 0;
    if (L.spin) {
        rot = (x - home.x) / (home.size / 2);   // rolls the right amount for the distance moved
        sx = 1;
        sy = 1;
    }

    return { dx: x - home.x, dy: y - home.y, sx: sx, sy: sy, rot: rot };
}

// ====================== MOVEMENT: SLAM ======================
// squash -> leap over the player -> (hang) -> slam down -> splat -> hop home
function slamTransform(anim) {
    const S = anim.def.slam;
    const f = anim.frame;
    const home = getEnemyHome(anim.index);
    const land = getPlayerFloorPoint();
    const a = S.windup;
    const b = a + S.rise;
    const c = b + S.hang;
    const d = c + S.drop;
    const e = d + S.splat;

    let x = home.x;
    let y = home.y;
    let sx = 1;
    let sy = 1;

    if (f < a) {
        const t = f / a;
        sx = 1 + 0.25 * t;
        sy = 1 - 0.3 * t;
    } else if (f < b) {
        const t = (f - a) / S.rise;
        const ease = 1 - (1 - t) * (1 - t);   // fast launch, slows at the top
        x = lerp(home.x, land.x, ease);
        y = lerp(home.y, land.y - S.peak, ease);
        sx = 1 - 0.15 * (1 - t);
        sy = 1 + 0.2 * (1 - t);
    } else if (f < c) {
        x = land.x;
        y = land.y - S.peak + Math.sin((f - b) * 0.8) * 3;   // wobbling in the air
        sx = 1.05;
        sy = 0.95;
    } else if (f < d) {
        const t = (f - c) / S.drop;
        x = land.x;
        y = lerp(land.y - S.peak, land.y, t * t);   // speeds up into the ground
        sx = 0.8;
        sy = 1.3;
    } else if (f < e) {
        const t = (f - d) / S.splat;
        x = land.x;
        y = land.y;
        sx = lerp(1.5, 1, t);
        sy = lerp(0.55, 1, t);
    } else {
        const t = (f - e) / (anim.def.duration - e);
        x = lerp(land.x, home.x, t);
        y = lerp(land.y, home.y, t) - Math.sin(t * Math.PI) * 60;
    }

    return { dx: x - home.x, dy: y - home.y, sx: sx, sy: sy };
}

// ====================== MOVEMENT: THROW ======================
// stays home: leans back, thrusts forward as it fires, settles
function throwTransform(anim) {
    const L = anim.def.launch;
    const f = anim.frame;
    let dx = 0;
    let sx = 1;
    let sy = 1;

    if (f < L) {
        const t = f / L;
        dx = 12 * t;
        sx = 1 - 0.08 * t;
        sy = 1 + 0.08 * t;
    } else if (f < L + 6) {
        const t = (f - L) / 6;
        dx = lerp(12, -14, t);
        sx = 1.1;
        sy = 0.92;
    } else if (f < L + 20) {
        const t = (f - L - 6) / 14;
        dx = lerp(-14, 0, t);
        sx = lerp(1.1, 1, t);
        sy = lerp(0.92, 1, t);
    }

    return { dx: dx, dy: 0, sx: sx, sy: sy };
}

// ====================== PROJECTILES ======================
// 0 -> 1 while the projectile is flying, null when it isn't
function getProjectileT(anim) {
    const L = anim.def.launch;
    if (anim.frame < L || anim.frame >= anim.impactFrame) return null;
    return (anim.frame - L) / (anim.impactFrame - L);
}

// Three ice shards that converge on the player
function drawIceShards(anim) {
    const t = getProjectileT(anim);
    if (t === null) return;
    const from = getProjectileFrom(anim);
    const to = getPlayerCenter();
    const angle = Math.atan2(to.y - from.y, to.x - from.x);

    for (let s = 0; s < 3; s++) {
        const spread = (s - 1) * 16 * (1 - t);
        const x = lerp(from.x, to.x, t);
        const y = lerp(from.y, to.y, t) + spread;
        push();
        translate(x, y);
        rotate(angle);
        noStroke();
        fill(190, 235, 255, 90);
        rect(-26, -2, 16, 4);   // frosty trail
        stroke(255);
        strokeWeight(1);
        fill(190, 235, 255);
        triangle(12, 0, -10, -5, -10, 5);
        pop();
    }
}

// A spinning bone thrown in an arc
function drawThrownBone(anim) {
    const t = getProjectileT(anim);
    if (t === null) return;
    const from = getProjectileFrom(anim);
    const to = getPlayerCenter();
    const x = lerp(from.x, to.x, t);
    const y = lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 50;

    push();
    translate(x, y);
    rotate(t * Math.PI * 6);
    noStroke();
    fill(FX_BONE[0], FX_BONE[1], FX_BONE[2]);
    rect(-14, -3, 28, 6, 2);
    circle(-14, -4, 8);
    circle(-14, 4, 8);
    circle(14, -4, 8);
    circle(14, 4, 8);
    pop();
}

// ====================== EVERY-FRAME EFFECTS ======================
// A wave of goop rolling along the ground from the slime to the player
function emitGoopWave(anim) {
    const L = anim.def.launch;
    if (anim.frame < L || anim.frame >= anim.impactFrame) return;
    const t = (anim.frame - L) / (anim.impactFrame - L);
    const home = getEnemyHome(anim.index);
    const floor = getPlayerFloorPoint();
    const x = lerp(home.x - home.size / 2, floor.x + 30, t);
    const y = lerp(home.y, floor.y, t);

    for (let i = 0; i < 5; i++) {
        addFx({
            kind: "dot", x: x + random(-10, 10), y: y,
            vx: random(-1.5, 0.5), vy: random(-5, -2), ay: 0.35,
            life: Math.floor(random(18, 28)), size: random(8, 15), col: FX_GOOP, floorY: y
        });
    }
}

// Dust kicked up behind the pig: pawing the ground, then running
function emitChargeDust(anim) {
    const L = anim.def.lunge;
    const f = anim.frame;
    const pawing = f < L.windup && f % 4 === 0;
    const running = f >= L.windup && f < L.windup + L.dash;
    if (!pawing && !running) return;

    const home = getEnemyHome(anim.index);
    const tr = getEnemyAnimTransform(anim.index);
    const x = home.x + tr.dx + home.size * 0.3;   // behind the pig (it faces left)
    const y = home.y + tr.dy;
    const count = running ? 4 : 2;

    for (let i = 0; i < count; i++) {
        addFx({
            kind: "dot", x: x + random(-8, 8), y: y - random(0, 8),
            vx: random(1, 3), vy: random(-1.2, -0.2), drag: 0.94,
            life: Math.floor(random(20, 32)), size: random(10, 18), grow: 0.5, col: FX_DUST, alpha: 140
        });
    }
}

// ====================== IMPACT EFFECTS ======================
// Generic bonk: stars + a white pop (roll, headbutt)
function bonkFx(anim) {
    const p = getMeleeHitPoint();
    startScreenShake(10, 5);
    addFx({ kind: "ring", x: p.x, y: p.y, life: 14, size: 20, grow: 6, col: FX_WHITE, flat: 1 });
    burst(p.x, p.y, 14, { speed: [3, 6], size: [4, 7], life: [14, 22], col: FX_STAR });
}

function chargeImpactFx(anim) {
    bonkFx(anim);
    startScreenShake(18, 9);
    const g = getPlayerFloorPoint();
    burst(g.x + 30, g.y - 5, 16, { speed: [1, 4], size: [12, 22], life: [25, 40], col: FX_DUST, alpha: 140, grow: 0.5, lift: -1 });
}

function biteFx(anim) {
    const p = getMeleeHitPoint();
    startScreenShake(6, 3);
    for (let i = 0; i < 3; i++) {
        const ox = (i - 1) * 12;
        addFx({ kind: "slash", x: p.x + ox - 14, y: p.y - 18, x2: p.x + ox + 10, y2: p.y + 18, life: 18, size: 5, col: FX_WHITE });
    }
    burst(p.x, p.y, 8, { speed: [2, 4], size: [3, 6], life: [12, 20], col: FX_BLOOD, ay: 0.2 });
}

function plagueBiteFx(anim) {
    biteFx(anim);
    const p = getMeleeHitPoint();
    poisonPuff(p.x, p.y, 14);
}

function frostFx(anim) {
    const p = getMeleeHitPoint();
    const g = getPlayerFloorPoint();
    startScreenShake(6, 3);
    addFx({ kind: "ring", x: p.x, y: p.y, life: 18, size: 20, grow: 8, col: FX_ICE, flat: 1 });
    burst(p.x, p.y, 18, { speed: [2, 5], size: [3, 6], life: [18, 30], col: FX_WHITE });
    burst(p.x, p.y, 6, { kind: "chunk", speed: [2, 4], size: [5, 9], life: [25, 35], col: FX_ICE, ay: 0.3, floorY: g.y, bounce: 0.3 });
}

function swipeFx(anim) {
    const p = getMeleeHitPoint();
    startScreenShake(8, 4);
    addFx({ kind: "arc", x: p.x, y: p.y, life: 14, size: 90, grow: 2, col: FX_WHITE });
    burst(p.x, p.y, 8, { speed: [2, 5], size: [3, 5], life: [10, 18], col: FX_STAR });
}

function boneHitFx(anim) {
    bonkFx(anim);
    const p = getPlayerCenter();
    const g = getPlayerFloorPoint();
    burst(p.x, p.y, 6, { kind: "chunk", speed: [2, 4], size: [5, 8], life: [30, 40], col: FX_BONE, ay: 0.35, floorY: g.y, bounce: 0.3 });
}

function shatterFx(anim) {
    const p = getPlayerCenter();
    const g = getPlayerFloorPoint();
    startScreenShake(8, 4);
    burst(p.x, p.y, 14, { kind: "chunk", speed: [2, 6], size: [4, 9], life: [30, 40], col: FX_ICE, ay: 0.35, floorY: g.y, bounce: 0.3 });
    burst(p.x, p.y, 10, { speed: [2, 4], size: [3, 5], life: [14, 22], col: FX_WHITE });
}

function goopSplashFx(anim) {
    const p = getPlayerCenter();
    const g = getPlayerFloorPoint();
    startScreenShake(8, 4);
    burst(p.x, p.y, 24, { speed: [2, 6], size: [8, 14], life: [25, 35], col: FX_GOOP, ay: 0.3, floorY: g.y });
    poisonPuff(p.x, p.y, 8);
}

function stingFx(anim) {
    const p = getMeleeHitPoint();
    startScreenShake(4, 2);
    burst(p.x, p.y, 8, { speed: [2, 4], size: [3, 5], life: [10, 16], col: FX_BLOOD });
    burst(p.x, p.y, 6, { speed: [2, 4], size: [3, 5], life: [10, 16], col: FX_STAR });
    poisonPuff(p.x, p.y, 6);
}

// Slam and crush: shockwave, cracks, dust and bouncing rocks (crush is bigger)
function slamImpactFx(anim) {
    const ground = getPlayerFloorPoint();
    const shake = anim.def.shake;
    startScreenShake(shake[0], shake[1]);

    addFx({ kind: "ring", x: ground.x, y: ground.y, life: 20, size: 40, grow: 14, col: [120, 90, 60], flat: 0.25 });

    for (let c = 0; c < 6; c++) {
        const dir = c < 3 ? -1 : 1;
        const points = [{ x: ground.x, y: ground.y }];
        let px = ground.x;
        let py = ground.y;
        for (let s = 0; s < 4; s++) {
            px += dir * random(12, 26);
            py += random(-6, 6);
            points.push({ x: px, y: py });
        }
        addFx({ kind: "crack", x: 0, y: 0, life: 50, size: 1, points: points, col: [60, 40, 25] });
    }

    for (let i = 0; i < 24; i++) {
        const dir = random() < 0.5 ? -1 : 1;
        addFx({
            kind: "dot", x: ground.x + random(-20, 20), y: ground.y - random(0, 10),
            vx: dir * random(2, 7), vy: random(-1.5, -0.2), drag: 0.93,
            life: Math.floor(random(30, 50)), size: random(14, 26), grow: 0.6, col: FX_DUST, alpha: 140
        });
    }

    burst(ground.x, ground.y - 5, shake[1], {
        kind: "chunk", speed: [3, 7], size: [4, 8], life: [40, 40], col: [110, 80, 55],
        ay: 0.45, floorY: ground.y, bounce: 0.4, lift: -3
    });
}

// ====================== SCREEN SHAKE ======================
function startScreenShake(frames, power) {
    screenShake.frames = frames;
    screenShake.total = frames;
    screenShake.power = power;
}

// Call right after background() inside a push(); everything drawn after it shakes
function applyScreenShake() {
    if (screenShake.frames <= 0) return;
    const strength = screenShake.power * (screenShake.frames / screenShake.total);   // dies down
    translate(random(-strength, strength), random(-strength * 0.6, strength * 0.6));
}

// ====================== PARTICLES ======================
function addFx(p) {
    if (p.vx === undefined) p.vx = 0;
    if (p.vy === undefined) p.vy = 0;
    if (p.ay === undefined) p.ay = 0;       // gravity (positive = falls)
    if (p.drag === undefined) p.drag = 1;   // 1 = no slowdown
    if (p.grow === undefined) p.grow = 0;
    if (p.alpha === undefined) p.alpha = 230;
    if (p.rot === undefined) p.rot = 0;
    if (p.spin === undefined) p.spin = 0;
    p.maxLife = p.life;
    enemyParticles.push(p);
}

// Spray of particles in every direction from (x, y)
function burst(x, y, count, o) {
    for (let i = 0; i < count; i++) {
        const angle = random(0, Math.PI * 2);
        const speed = random(o.speed[0], o.speed[1]);
        addFx({
            kind: o.kind || "dot",
            x: x + random(-4, 4), y: y + random(-4, 4),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed + (o.lift || 0),
            ay: o.ay || 0, drag: o.drag || 0.92, grow: o.grow || 0,
            life: Math.floor(random(o.life[0], o.life[1] + 1)),
            size: random(o.size[0], o.size[1]),
            col: o.col, alpha: o.alpha || 230,
            rot: random(0, Math.PI * 2),
            spin: o.kind === "chunk" ? random(-0.3, 0.3) : 0,
            floorY: o.floorY, bounce: o.bounce
        });
    }
}

function poisonPuff(x, y, count) {
    burst(x, y, count, { speed: [0.5, 2], size: [10, 18], life: [25, 40], col: FX_POISON, alpha: 150, grow: 0.5, lift: -0.8, drag: 0.94 });
}

function updateEnemyParticles() {
    for (let i = enemyParticles.length - 1; i >= 0; i--) {
        const p = enemyParticles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.ay;
        p.x += p.vx;
        p.y += p.vy;
        p.size += p.grow;
        p.rot += p.spin;
        p.life--;

        // land on (or bounce off) the floor
        if (p.floorY !== undefined && p.y > p.floorY) {
            p.y = p.floorY;
            p.vy *= -(p.bounce || 0);
            p.vx *= 0.7;
            p.spin *= 0.5;
        }

        if (p.life <= 0 || p.size <= 0) enemyParticles.splice(i, 1);
    }
}

// Call in drawBattleScreen right after drawEnemies
function drawEnemyAnimationEffects() {
    push();

    // 1. ground marks: rings and cracks
    for (let i = 0; i < enemyParticles.length; i++) {
        const p = enemyParticles[i];
        const t = 1 - p.life / p.maxLife;   // 0 = new, 1 = about to vanish
        if (p.kind === "ring") {
            noFill();
            stroke(p.col[0], p.col[1], p.col[2], 220 * (1 - t));
            strokeWeight(3);
            ellipse(p.x, p.y, p.size, p.size * p.flat);
        } else if (p.kind === "crack") {
            stroke(p.col[0], p.col[1], p.col[2], 230 * (1 - t));
            strokeWeight(3);
            for (let s = 0; s < p.points.length - 1; s++) {
                line(p.points[s].x, p.points[s].y, p.points[s + 1].x, p.points[s + 1].y);
            }
        }
    }

    // 2. chunks (rocks, ice, bone bits)
    noStroke();
    rectMode(CENTER);
    for (let i = 0; i < enemyParticles.length; i++) {
        const p = enemyParticles[i];
        if (p.kind !== "chunk") continue;
        const t = 1 - p.life / p.maxLife;
        push();
        translate(p.x, p.y);
        rotate(p.rot);
        fill(p.col[0], p.col[1], p.col[2], p.alpha * Math.min(1, (1 - t) * 3));   // fades only at the end
        rect(0, 0, p.size, p.size * 0.7);
        pop();
    }
    rectMode(CORNER);

    // 3. dots (dust, goop, stars, snow, poison)
    for (let i = 0; i < enemyParticles.length; i++) {
        const p = enemyParticles[i];
        if (p.kind !== "dot") continue;
        const t = 1 - p.life / p.maxLife;
        fill(p.col[0], p.col[1], p.col[2], p.alpha * (1 - t));
        circle(p.x, p.y, p.size);
    }

    // 4. slashes and swipe arcs
    for (let i = 0; i < enemyParticles.length; i++) {
        const p = enemyParticles[i];
        const t = 1 - p.life / p.maxLife;
        if (p.kind === "slash") {
            const g = Math.min(1, t * 4);   // draws itself in quickly, then fades
            stroke(p.col[0], p.col[1], p.col[2], 255 * (1 - t));
            strokeWeight(p.size * (1 - t) + 1);
            line(p.x, p.y, lerp(p.x, p.x2, g), lerp(p.y, p.y2, g));
        } else if (p.kind === "arc") {
            noFill();
            stroke(p.col[0], p.col[1], p.col[2], 255 * (1 - t));
            strokeWeight(8 * (1 - t) + 1);
            arc(p.x, p.y, p.size, p.size, -Math.PI * 0.9 + t * 0.6, Math.PI * 0.1 + t * 0.6);
        }
    }
    noStroke();

    // 5. projectiles
    if (activeEnemyAnim !== null && activeEnemyAnim.def.draw) {
        activeEnemyAnim.def.draw(activeEnemyAnim);
    }

    pop();
}