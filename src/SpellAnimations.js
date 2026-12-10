// SpellAnimations.js: visual-only spell effects.
// Uses p5 random(), not GameRNG, so animations never change the seeded gameplay rolls.

let spellParticles = [];
let activeSpellAnim = null;
let activeWeaponAnim = null;

// ====================== POSITIONS ======================
// Matched to Battlefield.js: mage drawn at (120, 180) at 120x120,
// enemy i drawn at (450 + i*130, 200) at 90x90 (small) or 160x160 (big)
const MAGE_X = 120;
const MAGE_Y = 180;
const MAGE_SIZE = 120;
const PLAYER_FEET_OFFSET = 60;   // body center -> bottom of the mage sprite

function getPlayerCastPoint() {
    // right side of the mage, around hand height
    return { x: MAGE_X + MAGE_SIZE - 15, y: MAGE_Y + 55 };
}

function getPlayerBodyPoint() {
    return { x: MAGE_X + MAGE_SIZE / 2, y: MAGE_Y + MAGE_SIZE / 2 };
}

// Center of enemy i plus its size (same math as drawEnemies)
function getEnemyPoint(index) {
    if (
        index < 0 ||
        index >= battleEnemies.length ||
        battleEnemies[index] === undefined
    ) {
        return null;
    }

    const e = battleEnemies[index];

    const size =
        e.size === "big"
            ? 160
            : 90;

    const x =
        450 + index * 130;

    return {
        x: x + size / 2,
        y: 200 + size / 2,
        size: size
    };

}

// "one" = the targeted enemy, "all" = every living enemy
function getAnimTargetPoints(targets) {
    const points = [];
    if (targets === "one") {
        getTargetEnemy();   // keeps targetIndex pointing at a living enemy
        if (targetIndex >= 0 && targetIndex < battleEnemies.length && !isDead(battleEnemies[targetIndex])) {
            points.push(getEnemyPoint(targetIndex));
        }
        return points;
    }
    for (let i = 0; i < battleEnemies.length; i++) {
        if (isDead(battleEnemies[i])) continue;
        points.push(getEnemyPoint(i));
    }
    return points;
}

// ====================== ANIMATION LIST ======================
// duration     = frames the effect is active
// tail         = extra frames so the last particles can land before damage is applied
// needsTargets = skip the animation if there are no living enemies
// emit         = spawns particles each frame
// back / front = extra drawing behind / in front of the particles (null = none)
const SPELL_ANIMS = {
    fireball: { duration: 22, tail: 20, needsTargets: true, emit: emitFireball, back: null, front: drawFireballCore },
    flamethrower: { duration: 75, tail: 15, needsTargets: true, emit: emitFlamethrower, back: null, front: drawHandGlow },
    burn: { duration: 50, tail: 20, needsTargets: true, emit: emitBurn, back: drawBurnGlow, front: null },
    blaze: { duration: 50, tail: 20, needsTargets: true, emit: emitBlaze, back: drawBlazeGlow, front: null },
    flice: { duration: 90, tail: 20, needsTargets: true, emit: emitFlice, back: null, front: drawFliceHandGlow },
    fireheal: { duration: 60, tail: 15, needsTargets: false, emit: emitFireHeal, back: drawHealGlow, front: drawPushRing },
    annihilation: { duration: 180, tail: 55, needsTargets: true, emit: emitAnnihilation, back: drawAnnihilationPortal, front: drawAnnihilationFront },
    acidsplash: {
        duration: 20,
        tail: 15,
        needsTargets: true,
        emit: emitAcidSplash,
        back: null,
        front: null
    },
}

// ====================== START / CHECK ======================
// onFinish runs once the animation is done (used to apply damage and end the turn)
function playSpellAnimation(type, from, targetPoints, onFinish) {
    const def = SPELL_ANIMS[type];
    if (def === undefined || (def.needsTargets && targetPoints.length === 0)) {
        if (onFinish) onFinish();
        return;
    }
    activeSpellAnim = {
        type: type,
        def: def,
        frame: 0,
        from: from,
        targets: targetPoints,
        onFinish: onFinish
    };
}

function isSpellAnimationPlaying() {
    return activeSpellAnim !== null;
}

// Call every frame from drawBattleScreen
function updateAndDrawSpellAnimations() {
    updateSpellParticles();
    drawSpellParticles();
    updateWeaponAnimation();

    if (activeSpellAnim !== null) {
        const anim = activeSpellAnim;
        if (anim.frame < anim.def.duration) {
            anim.def.emit(anim);
        }
        anim.frame++;

        if (anim.frame >= anim.def.duration + anim.def.tail) {
            activeSpellAnim = null;
            if (anim.onFinish) anim.onFinish();
        }
    }
}

// ====================== SHARED HELPERS ======================
function addParticle(p) {
    if (p.ay === undefined) p.ay = 0;       // vertical pull each frame (negative = rises)
    if (p.drag === undefined) p.drag = 1;   // 1 = no slowdown, 0.9 = slows quickly
    if (p.grow === undefined) p.grow = 0;   // size change per frame
    p.maxLife = p.life;
    spellParticles.push(p);
}

// 0 -> 1 -> 0 over the animation's duration (swells up, then dies down)
function animStrength(anim) {
    const t = Math.min(1, anim.frame / anim.def.duration);
    return Math.sin(t * Math.PI);
}

function feetOf(point, offset) {
    return { x: point.x, y: point.y + offset };
}

// white-hot -> yellow-orange -> orange-red -> dark red
function flameColor(t) {
    if (t < 0.3) return lerpColor(color(255, 250, 210), color(255, 190, 60), t / 0.3);
    if (t < 0.7) return lerpColor(color(255, 190, 60), color(230, 80, 20), (t - 0.3) / 0.4);
    return lerpColor(color(230, 80, 20), color(120, 20, 10), (t - 0.7) / 0.3);
}

// ====================== FIREBALL ======================
function getFireballPos(anim) {
    const t = Math.min(1, anim.frame / anim.def.duration);
    const from = anim.from;
    const to = anim.targets[0];
    return {
        x: lerp(from.x, to.x, t),
        y: lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 30   // slight arc
    };
}

function emitFireball(anim) {
    const pos = getFireballPos(anim);

    // trail behind the ball
    for (let i = 0; i < 4; i++) {
        addParticle({
            kind: "flame", x: pos.x + random(-4, 4), y: pos.y + random(-4, 4),
            vx: random(-1, 1), vy: random(-1, 1), ay: -0.05,
            life: Math.floor(random(10, 18)), size: random(8, 13), grow: -0.3
        });
    }

    // impact burst on the last frame
    if (anim.frame === anim.def.duration - 1) {
        const hit = anim.targets[0];
        for (let i = 0; i < 35; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(2, 6);
            addParticle({
                kind: "flame", x: hit.x, y: hit.y,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ay: -0.1, drag: 0.94,
                life: Math.floor(random(15, 26)), size: random(8, 14), grow: 0.5, smokes: true
            });
        }
    }
}

function emitAcidSplash(anim) {

    if (anim.frame === 0) {

        const hit = anim.targets[0];

        for (let i = 0; i < 40; i++) {

            const angle = random(0, Math.PI * 2);
            const speed = random(2, 6);

            addParticle({
                kind: "acid",

                x: hit.x,
                y: hit.y,

                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,

                drag: 0.93,

                life: Math.floor(random(15, 30)),

                size: random(6, 12),

                grow: -0.1
            });
        }
    }
}

function drawFireballCore(anim) {
    if (anim.frame >= anim.def.duration) return;   // gone once it hits
    const pos = getFireballPos(anim);
    blendMode(ADD);
    fill(255, 140, 40, 110);
    circle(pos.x, pos.y, 36);
    fill(255, 210, 110, 200);
    circle(pos.x, pos.y, 22);
    fill(255, 255, 230);
    circle(pos.x, pos.y, 11);
    blendMode(BLEND);
}

// ====================== FLAMETHROWER ======================
// Where a stream is aimed this frame: sweeps from the first enemy to the last and back.
// reverse = true sweeps the opposite way (Flice's blizzard crosses the fire).
function getSweepAim(anim, reverse) {
    const first = anim.targets[0];
    const last = anim.targets[anim.targets.length - 1];
    const progress = anim.frame / anim.def.duration;
    let sweep = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
    if (reverse) sweep = 1 - sweep;
    return { x: lerp(first.x, last.x, sweep), y: lerp(first.y, last.y, sweep) };
}

function emitFlamethrower(anim) {
    const from = anim.from;
    const duration = anim.def.duration;
    const aim = getSweepAim(anim, false);

    const baseAngle = Math.atan2(aim.y - from.y, aim.x - from.x);
    const distance = dist(from.x, from.y, aim.x, aim.y) + 30;

    // Ramp up at the start, taper at the end
    let count = 8;
    if (anim.frame < 8) count = 3;
    if (anim.frame > duration - 10) count = 3;

    for (let i = 0; i < count; i++) {
        const angle = baseAngle + random(-0.15, 0.15);
        const speed = random(10, 14);
        const life = Math.max(5, Math.floor(distance / speed + random(-3, 6)));
        addParticle({
            kind: "flame", x: from.x + random(-3, 3), y: from.y + random(-3, 3),
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ay: -0.08,
            life: life, size: random(6, 10), grow: random(0.8, 1.4), smokes: true
        });
    }
}

function drawHandGlow(anim) {
    if (anim.frame >= anim.def.duration) return;
    const from = anim.from;
    blendMode(ADD);
    fill(255, 200, 80, 90);
    circle(from.x, from.y, random(28, 40));
    fill(255, 250, 220, 160);
    circle(from.x, from.y, random(12, 18));
    blendMode(BLEND);
}

// ====================== BURN / BLAZE (eruptions) ======================
function getEnemyFeetPoints(anim) {
    const points = [];
    for (let i = 0; i < anim.targets.length; i++) {
        const t = anim.targets[i];
        points.push({ x: t.x, y: t.y + t.size / 2 });
    }
    return points;
}

function getBlazePoints(anim) {
    const points = getEnemyFeetPoints(anim);
    points.push(feetOf(getPlayerBodyPoint(), PLAYER_FEET_OFFSET));   // Blaze also burns you
    return points;
}

function emitEruption(anim, points) {
    const strength = animStrength(anim);
    const count = Math.floor(2 + strength * 6);
    for (let p = 0; p < points.length; p++) {
        for (let i = 0; i < count; i++) {
            addParticle({
                kind: "flame", x: points[p].x + random(-30, 30), y: points[p].y + random(-4, 4),
                vx: random(-0.6, 0.6), vy: random(-5, -2.5) * (0.6 + strength), ay: -0.12,
                life: Math.floor(random(15, 28)), size: random(8, 14), grow: 0.4, smokes: true
            });
        }
    }
}

function drawGroundGlow(anim, points) {
    const strength = animStrength(anim);
    blendMode(ADD);
    for (let i = 0; i < points.length; i++) {
        fill(255, 110, 30, 130 * strength);
        ellipse(points[i].x, points[i].y, 100, 24);
        fill(255, 200, 90, 120 * strength);
        ellipse(points[i].x, points[i].y, 60, 12);
    }
    blendMode(BLEND);
}

function emitBurn(anim) { emitEruption(anim, getEnemyFeetPoints(anim)); }
function emitBlaze(anim) { emitEruption(anim, getBlazePoints(anim)); }
function drawBurnGlow(anim) { drawGroundGlow(anim, getEnemyFeetPoints(anim)); }
function drawBlazeGlow(anim) { drawGroundGlow(anim, getBlazePoints(anim)); }

// ====================== FLICE (flamethrower + blizzard) ======================
// Fire and ice pour out of the hand together: the flamethrower sweeps one way,
// a blizzard stream sweeps the other, so they cross over the enemies.
function emitFlice(anim) {
    emitFlamethrower(anim);
    emitBlizzard(anim);

    // frosty burst on every enemy as the spell finishes
    if (anim.frame === anim.def.duration - 1) {
        for (let t = 0; t < anim.targets.length; t++) {
            const hit = anim.targets[t];
            for (let i = 0; i < 20; i++) {
                const angle = random(0, Math.PI * 2);
                const speed = random(1.5, 4);
                addParticle({
                    kind: "snow", x: hit.x + random(-10, 10), y: hit.y + random(-10, 10),
                    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 0.93, ay: 0.04,
                    life: Math.floor(random(20, 35)), size: random(3, 6)
                });
            }
        }
    }
}

function emitBlizzard(anim) {
    const from = { x: anim.from.x, y: anim.from.y + 6 };   // just under the fire
    const duration = anim.def.duration;
    const aim = getSweepAim(anim, true);

    const baseAngle = Math.atan2(aim.y - from.y, aim.x - from.x);
    const distance = dist(from.x, from.y, aim.x, aim.y) + 30;

    // Ramp up at the start, taper at the end (same as the fire)
    let count = 6;
    if (anim.frame < 8) count = 2;
    if (anim.frame > duration - 10) count = 2;

    for (let i = 0; i < count; i++) {
        const angle = baseAngle + random(-0.22, 0.22);   // a bit wider and messier than the fire
        const speed = random(9, 12);
        const life = Math.max(5, Math.floor(distance / speed + random(-3, 6)));

        // snowflakes
        addParticle({
            kind: "snow", x: from.x + random(-3, 3), y: from.y + random(-3, 3),
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed + random(-0.5, 0.5), ay: 0.03,
            life: life, size: random(3, 7)
        });

        // icy mist that swells as it travels
        if (random() < 0.5) {
            addParticle({
                kind: "frost", x: from.x, y: from.y,
                vx: Math.cos(angle) * speed * 0.9, vy: Math.sin(angle) * speed * 0.9,
                life: life, size: random(6, 10), grow: random(0.8, 1.3)
            });
        }
    }
}

// Hand glows orange and icy blue while both streams pour out
function drawFliceHandGlow(anim) {
    if (anim.frame >= anim.def.duration) return;
    const from = anim.from;
    blendMode(ADD);
    fill(255, 200, 80, 80);
    circle(from.x, from.y - 3, random(26, 36));
    fill(120, 200, 255, 90);
    circle(from.x, from.y + 6, random(24, 34));
    fill(255, 255, 255, 150);
    circle(from.x, from.y, random(10, 16));
    blendMode(BLEND);
}

// ====================== FIRE HEAL ======================
function emitFireHeal(anim) {
    const body = getPlayerBodyPoint();

    // 1. push the fire away: flames flung outward
    if (anim.frame < 14) {
        for (let i = 0; i < 10; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(5, 8);
            addParticle({
                kind: "flame",
                x: body.x + Math.cos(angle) * 20, y: body.y + Math.sin(angle) * 20,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 0.92, ay: -0.04,
                life: Math.floor(random(18, 26)), size: random(10, 15), grow: 0.3
            });
        }
    }

    // 2. green healing rising over the mage
    if (anim.frame >= 15) {
        for (let i = 0; i < 3; i++) {
            addParticle({
                kind: "heal",
                x: body.x + random(-35, 35), y: body.y + random(-10, 55),
                vx: random(-0.3, 0.3), vy: random(-2.5, -1), drag: 0.98,
                life: Math.floor(random(30, 45)), size: random(4, 8), plus: random() < 0.25
            });
        }
    }
}

function drawPushRing(anim) {
    if (anim.frame >= 22) return;
    const body = getPlayerBodyPoint();
    const t = anim.frame / 22;
    blendMode(ADD);
    noFill();
    stroke(255, 170, 60, 220 * (1 - t));
    strokeWeight(6 * (1 - t) + 1);
    circle(body.x, body.y, 40 + t * 220);
    noStroke();
    blendMode(BLEND);
}

function drawHealGlow(anim) {
    if (anim.frame < 15) return;
    const total = anim.def.duration + anim.def.tail - 15;
    const t = Math.min(1, (anim.frame - 15) / total);
    const a = Math.sin(t * Math.PI);
    const body = getPlayerBodyPoint();
    blendMode(ADD);
    fill(60, 255, 120, 70 * a);
    ellipse(body.x, body.y, 120, 170);
    fill(150, 255, 170, 60 * a);
    ellipse(body.x, body.y, 70, 110);
    blendMode(BLEND);
}

// ====================== ANNIHILATION ======================
// A green portal opens above the mage, fires one fireball at each enemy,
// charges a huge fireball, and launches it into ONE massive explosion over the enemies.
//
// Timeline in frames (60 fps):
//   0 - 30    portal opens
//   40 - 110  volley: one fireball per enemy, staggered
//   100 - 150 huge fireball charges inside the portal
//   150 - 175 huge fireball flies at the enemies (portal closes behind it)
//   175       impact: one big explosion + shockwave + screen shake
//   175 - 235 explosion fades (tail)
const ANNI = {
    portalSize: 46,       // portal radius once fully open
    portalOpenEnd: 30,
    portalCloseStart: 160,
    portalCloseLen: 15,
    volleyStart: 40,
    volleyWindow: 50,     // all volley fireballs launch inside this many frames
    boltFlight: 20,       // frames for one volley fireball to reach its enemy
    chargeStart: 100,
    launch: 150,
    impact: 175
};

function anniEaseOut(t) {
    return 1 - (1 - t) * (1 - t);
}

// Portal floats above the mage's head
function getPortalPoint() {
    return { x: MAGE_X + MAGE_SIZE / 2, y: MAGE_Y - 55 };
}

function getPortalRadius(frame) {
    if (frame < ANNI.portalOpenEnd) return ANNI.portalSize * anniEaseOut(frame / ANNI.portalOpenEnd);
    if (frame < ANNI.portalCloseStart) return ANNI.portalSize;
    const t = (frame - ANNI.portalCloseStart) / ANNI.portalCloseLen;
    return t >= 1 ? 0 : ANNI.portalSize * (1 - t);
}

// One oval that covers every enemy and nothing else (worked out once per cast)
function getAnniBlast(anim) {
    if (anim.blast !== undefined) return anim.blast;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < anim.targets.length; i++) {
        const t = anim.targets[i];
        minX = Math.min(minX, t.x - t.size / 2);
        maxX = Math.max(maxX, t.x + t.size / 2);
        minY = Math.min(minY, t.y - t.size / 2);
        maxY = Math.max(maxY, t.y + t.size / 2);
    }
    const rx = Math.max(110, (maxX - minX) / 2 + 30);
    const ry = Math.max(90, (maxY - minY) / 2 + 25);
    anim.blast = { x: (minX + maxX) / 2, y: (minY + maxY) / 2, rx: rx, ry: ry };
    return anim.blast;
}

// Frame the i-th volley fireball leaves the portal
function getAnniBoltStart(anim, i) {
    const n = anim.targets.length;
    const spacing = n > 1 ? Math.min(16, ANNI.volleyWindow / (n - 1)) : 0;
    return Math.round(ANNI.volleyStart + i * spacing);
}

// Position of the i-th volley fireball, or null if it isn't in the air this frame
function getAnniBoltPos(anim, i) {
    const t = (anim.frame - getAnniBoltStart(anim, i)) / ANNI.boltFlight;
    if (t < 0 || t >= 1) return null;
    const from = getPortalPoint();
    const to = anim.targets[i];
    return {
        x: lerp(from.x, to.x, t),
        y: lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 40   // arcs up out of the portal
    };
}

// The huge fireball: charging in the portal, then flying. null when it doesn't exist.
function getAnniBigBall(anim) {
    const f = anim.frame;
    if (f < ANNI.chargeStart || f >= ANNI.impact) return null;
    const portal = getPortalPoint();
    if (f < ANNI.launch) {
        const t = (f - ANNI.chargeStart) / (ANNI.launch - ANNI.chargeStart);
        return { x: portal.x, y: portal.y, size: 10 + 60 * t };
    }
    const blast = getAnniBlast(anim);
    const t = (f - ANNI.launch) / (ANNI.impact - ANNI.launch);
    return {
        x: lerp(portal.x, blast.x, t),
        y: lerp(portal.y, blast.y, t) - Math.sin(t * Math.PI) * 60,
        size: 70 + 30 * t
    };
}

function emitAnnihilation(anim) {
    const f = anim.frame;
    const portal = getPortalPoint();
    const r = getPortalRadius(f);

    // 1. Portal: green sparks swirling around the rim
    if (r > 2) {
        for (let i = 0; i < 6; i++) {
            const angle = random(0, Math.PI * 2);
            const swirl = random(2, 3.5);
            addParticle({
                kind: "portal",
                x: portal.x + Math.cos(angle) * r, y: portal.y + Math.sin(angle) * r,
                vx: -Math.sin(angle) * swirl - Math.cos(angle) * 0.4,   // around the rim, slightly inward
                vy: Math.cos(angle) * swirl - Math.sin(angle) * 0.4,
                life: Math.floor(random(14, 22)), size: random(4, 8), grow: -0.15
            });
        }
    }

    // 2. Volley: one fireball per enemy
    for (let i = 0; i < anim.targets.length; i++) {
        const pos = getAnniBoltPos(anim, i);
        if (pos !== null) {
            for (let k = 0; k < 3; k++) {
                addParticle({
                    kind: "flame", x: pos.x + random(-4, 4), y: pos.y + random(-4, 4),
                    vx: random(-1, 1), vy: random(-1, 1), ay: -0.05,
                    life: Math.floor(random(10, 16)), size: random(7, 11), grow: -0.3
                });
            }
        }
        // small puff when it lands (the BIG explosion comes at the end)
        if (f === getAnniBoltStart(anim, i) + ANNI.boltFlight - 1) {
            const hit = anim.targets[i];
            for (let k = 0; k < 14; k++) {
                const angle = random(0, Math.PI * 2);
                const speed = random(1.5, 4);
                addParticle({
                    kind: "flame", x: hit.x, y: hit.y,
                    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ay: -0.08, drag: 0.93,
                    life: Math.floor(random(12, 20)), size: random(7, 11), grow: 0.3, smokes: true
                });
            }
        }
    }

    // 3. Charge: flames get sucked into the portal
    if (f >= ANNI.chargeStart && f < ANNI.launch) {
        for (let i = 0; i < 6; i++) {
            const angle = random(0, Math.PI * 2);
            const d = random(70, 110);
            addParticle({
                kind: "flame",
                x: portal.x + Math.cos(angle) * d, y: portal.y + Math.sin(angle) * d,
                vx: -Math.cos(angle) * d / 12, vy: -Math.sin(angle) * d / 12,
                life: 12, size: random(6, 10), grow: 0.2
            });
        }
    }

    // 4. Huge fireball trail while it flies
    const ball = getAnniBigBall(anim);
    if (ball !== null && f >= ANNI.launch) {
        for (let i = 0; i < 8; i++) {
            addParticle({
                kind: "flame",
                x: ball.x + random(-ball.size / 3, ball.size / 3), y: ball.y + random(-ball.size / 3, ball.size / 3),
                vx: random(-1.5, 1.5), vy: random(-1.5, 1.5), ay: -0.06,
                life: Math.floor(random(14, 22)), size: random(14, 22), grow: -0.4, smokes: true
            });
        }
    }

    // 5. Impact: ONE explosion covering all the enemies
    if (f >= ANNI.impact) {
        const blast = getAnniBlast(anim);
        const count = f === ANNI.impact ? 220 : 30;   // big burst, then a few frames of extra fire
        for (let i = 0; i < count; i++) {
            const angle = random(0, Math.PI * 2);
            // with drag 0.93 a particle travels about speed * 14 px, so this fills the blast oval
            const speed = random(0.15, 1) / 14;
            addParticle({
                kind: "flame",
                x: blast.x + random(-15, 15), y: blast.y + random(-15, 15),
                vx: Math.cos(angle) * speed * blast.rx, vy: Math.sin(angle) * speed * blast.ry, ay: -0.06, drag: 0.93,
                life: Math.floor(random(30, 50)), size: random(18, 34), grow: 0.5, smokes: true
            });
        }
    }
}

// Portal disc, drawn behind the particles
function drawAnnihilationPortal(anim) {
    const r = getPortalRadius(anim.frame);
    if (r <= 1) return;
    const p = getPortalPoint();
    const pulse = 1 + 0.08 * Math.sin(anim.frame * 0.3);

    fill(5, 25, 12, 220);                 // dark center
    circle(p.x, p.y, r * 1.7);

    blendMode(ADD);
    fill(40, 200, 90, 70);                // outer glow
    circle(p.x, p.y, r * 2.6 * pulse);
    noFill();
    stroke(120, 255, 160, 200);           // bright rim
    strokeWeight(4);
    circle(p.x, p.y, r * 2);
    noStroke();
    blendMode(BLEND);
}

// Fireball cores, the huge fireball, and the explosion flash + shockwave
function drawAnnihilationFront(anim) {
    blendMode(ADD);

    // volley fireball cores
    for (let i = 0; i < anim.targets.length; i++) {
        const pos = getAnniBoltPos(anim, i);
        if (pos === null) continue;
        fill(255, 140, 40, 110);
        circle(pos.x, pos.y, 30);
        fill(255, 230, 150, 220);
        circle(pos.x, pos.y, 14);
    }

    // huge fireball
    const ball = getAnniBigBall(anim);
    if (ball !== null) {
        const flicker = random(0.95, 1.05);
        fill(255, 100, 20, 90);
        circle(ball.x, ball.y, ball.size * 1.6 * flicker);
        fill(255, 170, 60, 160);
        circle(ball.x, ball.y, ball.size * flicker);
        fill(255, 250, 220, 230);
        circle(ball.x, ball.y, ball.size * 0.5);
    }

    // explosion: swells to cover the enemies in ~10 frames, then fades
    const e = anim.frame - ANNI.impact;
    if (e >= 0 && e < 40) {
        const blast = getAnniBlast(anim);
        const grow = anniEaseOut(Math.min(1, e / 10));
        const fade = 1 - e / 40;
        fill(255, 110, 30, 150 * fade);
        ellipse(blast.x, blast.y, blast.rx * 2 * grow, blast.ry * 2 * grow);
        fill(255, 210, 110, 190 * fade);
        ellipse(blast.x, blast.y, blast.rx * 1.3 * grow, blast.ry * 1.3 * grow);
        fill(255, 255, 235, 255 * fade * fade);
        ellipse(blast.x, blast.y, blast.rx * 0.6 * grow, blast.ry * 0.6 * grow);

        // shockwave ring
        if (e < 25) {
            const t = e / 25;
            noFill();
            stroke(255, 220, 150, 230 * (1 - t));
            strokeWeight(10 * (1 - t) + 2);
            const ring = 0.3 + 0.85 * t;
            ellipse(blast.x, blast.y, blast.rx * 2 * ring, blast.ry * 2 * ring);
            noStroke();
        }
    }

    blendMode(BLEND);
}

// Screen shake offset. Call at the very top of drawBattleScreen:
//   const shake = getSpellShake();
//   translate(shake.x, shake.y);
function getSpellShake() {
    const anim = activeSpellAnim;
    if (anim === null || anim.type !== "annihilation") return { x: 0, y: 0 };
    const f = anim.frame;
    let amp = 0;
    if (f >= ANNI.launch && f < ANNI.impact) amp = 2;                                   // rumble as it flies
    else if (f >= ANNI.impact) amp = 14 * Math.max(0, 1 - (f - ANNI.impact) / 35);    // big hit, settles
    return { x: random(-amp, amp), y: random(-amp, amp) };
}

// ====================== PARTICLES ======================
function updateSpellParticles() {
    for (let i = spellParticles.length - 1; i >= 0; i--) {
        const p = spellParticles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.ay;
        p.x += p.vx;
        p.y += p.vy;
        p.size += p.grow;
        p.life--;
        if (p.size < 0.5) p.life = 0;

        if (p.life <= 0) {
            // some dying flames leave smoke behind
            if (p.smokes && random() < 0.3) {
                addParticle({
                    kind: "smoke", x: p.x, y: p.y,
                    vx: random(-0.5, 0.5), vy: random(-1.5, -0.5), drag: 0.95,
                    life: 40, size: p.size * 0.8, grow: 0.5
                });
            }
            spellParticles.splice(i, 1);
        }
    }
}

function drawSpellParticles() {
    push();
    noStroke();

    const anim = activeSpellAnim;
    if (anim !== null && anim.def.back !== null) anim.def.back(anim);

    // Normal blending: smoke, snow and frost mist
    for (let i = 0; i < spellParticles.length; i++) {
        const p = spellParticles[i];
        const t = 1 - p.life / p.maxLife;   // 0 = just spawned, 1 = about to die
        if (p.kind === "smoke") {
            fill(60, 50, 50, 120 * (1 - t));
            circle(p.x, p.y, p.size);
        } else if (p.kind === "snow") {
            fill(235, 245, 255, 230 * (1 - t));
            circle(p.x, p.y, p.size);
        } else if (p.kind === "frost") {
            fill(170, 215, 255, 110 * (1 - t));
            circle(p.x, p.y, p.size);
        } else if (p.kind === "spark") {
            fill(p.col[0], p.col[1], p.col[2], 235 * (1 - t * t));
            circle(p.x, p.y, p.size);
        } else if (p.kind === "acid") {

            fill(
                100,
                255,
                80,
                180 * (1 - t)
            );

            circle(
                p.x,
                p.y,
                p.size
            );
        }
    }

    // Additive blending so overlapping fire and healing light glow
    blendMode(ADD);
    rectMode(CENTER);
    for (let i = 0; i < spellParticles.length; i++) {
        const p = spellParticles[i];
        const t = 1 - p.life / p.maxLife;
        if (p.kind === "flame") {
            const c = flameColor(t);
            c.setAlpha(200 * (1 - t * 0.8));
            fill(c);
            circle(p.x, p.y, p.size);
        } else if (p.kind === "portal") {
            fill(90, 255, 140, 220 * (1 - t));
            circle(p.x, p.y, p.size);
        } else if (p.kind === "heal") {
            fill(90, 255, 130, 230 * (1 - t));
            if (p.plus) {
                rect(p.x, p.y, p.size * 2.2, p.size * 0.7);
                rect(p.x, p.y, p.size * 0.7, p.size * 2.2);
            } else {
                circle(p.x, p.y, p.size);
            }
        }
    }
    rectMode(CORNER);
    blendMode(BLEND);

    if (anim !== null && anim.def.front !== null) anim.def.front(anim);

    pop();
}

function playWeaponAnimation(onImpact, onFinish) {

    const weaponId =
        PlayerStats.equipment.weapon;

    activeWeaponAnim = {

        weaponId: weaponId,
        frame: 0,
        duration: weaponId === "boomerang" ? 40 : 20,
        onImpact: onImpact,
        onFinish: onFinish,
        impactDone: false
    };
}
function updateWeaponAnimation() {

    if (activeWeaponAnim === null) {
        return;
    }

    const anim =
        activeWeaponAnim;

    const impactFrame =
        anim.weaponId === "boomerang"
            ? 20
            : 10;

    if (
        !anim.impactDone &&
        anim.frame >= impactFrame
    ) {

        anim.impactDone = true;

        if (anim.onImpact) {
            anim.onImpact();
        }

        startScreenShake(8, 4);
    }

    anim.frame++;

    if (
        anim.frame >=
        anim.duration
    ) {

        if (anim.onFinish) {
            anim.onFinish();
        }

        activeWeaponAnim = null;
    }
}