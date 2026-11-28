// SpellAnimations.js: visual-only spell effects.
// Uses p5 random(), not GameRNG, so animations never change the seeded gameplay rolls.

let spellParticles = [];
let activeSpellAnim = null;

// ====================== POSITIONS ======================
// Matched to Battlefield.js: mage drawn at (120, 180) at 120x120,
// enemy i drawn at (450 + i*130, 200) at 90x90 (small) or 160x160 (big)
const MAGE_X = 120;
const MAGE_Y = 180;
const MAGE_SIZE = 120;
const PLAYER_FEET_OFFSET = 60;   // body center -> bottom of the mage sprite
const ICE_PADDING = 12;          // extra room around each enemy inside the Flice ice dome

function getPlayerCastPoint() {
    // right side of the mage, around hand height
    return { x: MAGE_X + MAGE_SIZE - 15, y: MAGE_Y + 55 };
}

function getPlayerBodyPoint() {
    return { x: MAGE_X + MAGE_SIZE / 2, y: MAGE_Y + MAGE_SIZE / 2 };
}

// Center of enemy i plus its size (same math as drawEnemies)
function getEnemyPoint(index) {
    const e = battleEnemies[index];
    const size = e.size === "big" ? 160 : 90;
    const x = 450 + index * 130;
    return { x: x + size / 2, y: 200 + size / 2, size: size };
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
    flice: { duration: 90, tail: 25, needsTargets: true, emit: emitFlice, back: drawIceDomes, front: drawHandGlow },
    fireheal: { duration: 60, tail: 15, needsTargets: false, emit: emitFireHeal, back: drawHealGlow, front: drawPushRing }
};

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
function emitFlamethrower(anim) {
    const from = anim.from;
    const first = anim.targets[0];
    const last = anim.targets[anim.targets.length - 1];
    const duration = anim.def.duration;

    // Sweep the aim from the first enemy to the last and back
    const progress = anim.frame / duration;
    const sweep = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2;
    const aimX = lerp(first.x, last.x, sweep);
    const aimY = lerp(first.y, last.y, sweep);

    const baseAngle = Math.atan2(aimY - from.y, aimX - from.x);
    const distance = dist(from.x, from.y, aimX, aimY) + 30;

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

// ====================== FLICE (flamethrower + ice dome blizzard) ======================
// Dome shape for one enemy: sits on the floor under it, tall enough to cover the sprite
function getDome(t) {
    return {
        x: t.x,
        baseY: t.y + t.size / 2,           // the floor under the enemy
        rx: t.size / 2 + ICE_PADDING * 2,  // half-width
        ry: t.size + ICE_PADDING           // height
    };
}

function emitFlice(anim) {
    emitFlamethrower(anim);

    // snow only once the dome has started forming, and stop just before the end
    if (anim.frame < 20 || anim.frame > anim.def.duration - 10) return;

    for (let t = 0; t < anim.targets.length; t++) {
        const dome = getDome(anim.targets[t]);
        const swirlX = dome.x;
        const swirlY = dome.baseY - dome.ry * 0.45;   // middle of the dome

        for (let i = 0; i < 3; i++) {
            // random spot inside the dome
            const a = random(Math.PI, Math.PI * 2);
            const r = Math.sqrt(random()) * 0.85;
            const x = dome.x + Math.cos(a) * dome.rx * r;
            const y = dome.baseY + Math.sin(a) * dome.ry * r;

            // swirl around the middle of the dome
            const ang = Math.atan2(y - swirlY, x - swirlX);
            const speed = random(2, 3.5);

            addParticle({
                kind: "snow", x: x, y: y,
                vx: -Math.sin(ang) * speed + random(-0.5, 0.5),
                vy: Math.cos(ang) * speed + random(-0.5, 0.5),
                life: Math.floor(random(25, 45)), size: random(2.5, 5),
                dome: dome   // keeps this snowflake trapped inside
            });
        }
    }
}

// Bounce a snowflake off the dome walls and floor so it stays inside
function keepInsideDome(p) {
    const d = p.dome;

    if (p.y > d.baseY) {
        p.y = d.baseY;
        p.vy = -Math.abs(p.vy);
    }

    const nx = (p.x - d.x) / d.rx;
    const ny = (p.y - d.baseY) / d.ry;
    const n = nx * nx + ny * ny;
    if (n > 1) {
        const k = 0.98 / Math.sqrt(n);   // pull back just inside the wall
        p.x = d.x + nx * k * d.rx;
        p.y = d.baseY + ny * k * d.ry;
        p.vx = -p.vx * 0.8 + random(-0.5, 0.5);
        p.vy = -p.vy * 0.8 + random(-0.5, 0.5);
    }
}

// Ice fades in, holds, then melts away during the tail
function getIceAlpha(anim) {
    const d = anim.def.duration;
    if (anim.frame < 20) return 0;
    if (anim.frame < 45) return (anim.frame - 20) / 25;
    if (anim.frame < d) return 1;
    return Math.max(0, 1 - (anim.frame - d) / anim.def.tail);
}

function drawIceDomes(anim) {
    const a = getIceAlpha(anim);
    if (a <= 0) return;

    // the dome rises out of the ground as it forms
    const grow = Math.max(0, Math.min(1, (anim.frame - 20) / 25));

    for (let i = 0; i < anim.targets.length; i++) {
        const d = getDome(anim.targets[i]);
        const ry = d.ry * grow;

        // frosty patch on the floor
        noStroke();
        fill(220, 240, 255, 90 * a);
        ellipse(d.x, d.baseY, d.rx * 2, 18);

        // dome glass
        fill(170, 220, 255, 80 * a);
        stroke(230, 250, 255, 230 * a);
        strokeWeight(2);
        arc(d.x, d.baseY, d.rx * 2, ry * 2, Math.PI, Math.PI * 2, CHORD);

        // faint inner rim
        noFill();
        stroke(255, 255, 255, 90 * a);
        strokeWeight(1);
        arc(d.x, d.baseY, d.rx * 1.7, ry * 1.7, Math.PI, Math.PI * 2);

        // shine streak on the upper left
        stroke(255, 255, 255, 200 * a);
        strokeWeight(4);
        arc(d.x, d.baseY, d.rx * 1.5, ry * 1.6, Math.PI * 1.15, Math.PI * 1.4);

        noStroke();
    }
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

// ====================== PARTICLES ======================
function updateSpellParticles() {
    for (let i = spellParticles.length - 1; i >= 0; i--) {
        const p = spellParticles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.ay;
        p.x += p.vx;
        p.y += p.vy;
        if (p.dome) keepInsideDome(p);   // Flice snow stays inside its dome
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

    // Normal blending: smoke and snow
    for (let i = 0; i < spellParticles.length; i++) {
        const p = spellParticles[i];
        const t = 1 - p.life / p.maxLife;   // 0 = just spawned, 1 = about to die
        if (p.kind === "smoke") {
            fill(60, 50, 50, 120 * (1 - t));
            circle(p.x, p.y, p.size);
        } else if (p.kind === "snow") {
            fill(235, 245, 255, 230 * (1 - t));
            circle(p.x, p.y, p.size);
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