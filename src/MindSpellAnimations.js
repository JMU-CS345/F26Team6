// MindSpellAnimations.js: visual-only effects for the mind mage's spells.
// Load this AFTER SpellAnimations.js. It adds its entries to SPELL_ANIMS at the
// bottom, so the "animation" names in MindSpells.js find them automatically.
// Uses p5 random() (not GameRNG), same as the other animation files.
//
// Mind's effects need particles with their own colors (and numbers), so this file keeps
// its own small particle list on each cast (anim.dots). That means NO edits to the
// particle code in SpellAnimations.js.
//
// Two optional hooks live outside this file (see the notes in the chat):
//   - getMageDashOffset(): Quick Attack moves the mage sprite; Battlefield.js adds this
//     offset when it draws the mage.
//   - mindBrainShake(): screen shake for the rare spell, for getSpellShake.

const MIND_PURPLE = [190, 120, 255];
const MIND_PINK = [255, 150, 220];
const MIND_BRIGHT_PURPLE = [225, 160, 255];
const MIND_RED = [255, 70, 70];
const MIND_GREEN = [90, 255, 140];

// ====================== SHARED HELPERS ======================
function mindEaseOut(t) {
    return 1 - (1 - t) * (1 - t);
}

// Adds a particle to this cast's own list.
// Fields: x, y, vx, vy, life, size, col [r,g,b], alpha, and optionally
// drag, ay, grow, add (glow blending), text (draws that text instead of a dot), rot, spin
function mindAddDot(anim, p) {
    if (anim.dots === undefined) anim.dots = [];
    if (p.drag === undefined) p.drag = 1;
    if (p.ay === undefined) p.ay = 0;
    if (p.grow === undefined) p.grow = 0;
    if (p.alpha === undefined) p.alpha = 160;
    if (p.rot === undefined) p.rot = 0;
    if (p.spin === undefined) p.spin = 0;
    p.maxLife = p.life;
    anim.dots.push(p);
}

function mindUpdateDots(anim) {
    if (anim.dots === undefined) return;
    for (let i = anim.dots.length - 1; i >= 0; i--) {
        const p = anim.dots[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.ay;
        p.x += p.vx;
        p.y += p.vy;
        p.size += p.grow;
        p.rot += p.spin;
        p.life--;
        if (p.life <= 0 || p.size < 0.5) anim.dots.splice(i, 1);
    }
}

function mindDrawDots(anim) {
    if (anim.dots === undefined) return;
    push();
    noStroke();
    for (let i = 0; i < anim.dots.length; i++) {
        const p = anim.dots[i];
        const t = 1 - p.life / p.maxLife;   // 0 = just spawned, 1 = about to die
        blendMode(p.add ? ADD : BLEND);
        fill(p.col[0], p.col[1], p.col[2], p.alpha * (1 - t));
        if (p.text !== undefined) {
            push();
            translate(p.x, p.y);
            rotate(p.rot);
            textAlign(CENTER, CENTER);
            textStyle(BOLD);
            textSize(p.size);
            text(p.text, 0, 0);
            pop();
        } else {
            circle(p.x, p.y, p.size);
        }
    }
    blendMode(BLEND);
    pop();
}

// Every front hook ends with this so the particles sit on top
function mindDotsLayer(anim) {
    mindUpdateDots(anim);
    mindDrawDots(anim);
}

// Dots flying outward from a point
function mindBurst(anim, point, count, minSpeed, maxSpeed, col, alpha) {
    for (let i = 0; i < count; i++) {
        const angle = random(0, Math.PI * 2);
        const speed = random(minSpeed, maxSpeed);
        mindAddDot(anim, {
            x: point.x + random(-5, 5), y: point.y + random(-5, 5),
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 0.93,
            life: Math.floor(random(16, 28)), size: random(4, 9), col: col, alpha: alpha, add: true
        });
    }
}

function mindDrawHandGlow(point, strength, col) {
    push();
    noStroke();
    blendMode(ADD);
    fill(col[0], col[1], col[2], 90 * strength);
    circle(point.x, point.y, random(26, 38));
    fill(255, 255, 255, 150 * strength);
    circle(point.x, point.y, random(10, 16));
    pop();
}

// The player's current sprite (set up in getPlayerSprite), or null if there isn't one yet
function mindPlayerSprite() {
    if (typeof getPlayerSprite === "function") {
        const img = getPlayerSprite();
        if (img && img.width > 1) return img;
    }
    return null;
}

// A purple-tinted, see-through copy of the mage (a plain silhouette if there's no sprite)
function mindDrawMageShape(x, y, size, alpha) {
    const img = mindPlayerSprite();
    push();
    if (img !== null) {
        tint(215, 190, 255, alpha);
        image(img, x, y, size, size);
        noTint();
    } else {
        noStroke();
        fill(190, 150, 255, alpha);
        circle(x + size / 2, y + size * 0.28, size * 0.3);
        ellipse(x + size / 2, y + size * 0.65, size * 0.5, size * 0.6);
    }
    pop();
}

// ====================== MIND BLAST / WEAK BLAST / DISRUPT ======================
// Three see-through rings fly from the hand to the enemy, growing as they go.
// Weak Blast is the same effect (the spell's targets decide how many enemies get rings).
// Disrupt is the same effect in red: the color comes from the "color" field in SPELL_ANIMS.
const MIND_WAVE_RINGS = 3;
const MIND_WAVE_GAP = 9;       // frames between rings
const MIND_WAVE_FLIGHT = 32;   // frames for one ring to reach its enemy (slower so it is easy to follow)

function mindWaveColor(anim) {
    return anim.def.color || MIND_BRIGHT_PURPLE;
}

function emitMindWave(anim) {
    const f = anim.frame;
    const col = mindWaveColor(anim);

    for (let j = 0; j < anim.targets.length; j++) {
        const target = anim.targets[j];
        for (let k = 0; k < MIND_WAVE_RINGS; k++) {
            const t = (f - k * MIND_WAVE_GAP) / MIND_WAVE_FLIGHT;

            // faint dots trailing each ring
            if (t >= 0 && t < 1) {
                mindAddDot(anim, {
                    x: lerp(anim.from.x, target.x, t) + random(-4, 4),
                    y: lerp(anim.from.y, target.y, t) + random(-4, 4),
                    vx: random(-0.4, 0.4), vy: random(-0.4, 0.4),
                    life: 12, size: random(4, 7), col: col, alpha: 170, add: true
                });
            }

            // each ring bursts as it lands (the last one biggest)
            if (f === k * MIND_WAVE_GAP + MIND_WAVE_FLIGHT - 1) {
                mindBurst(anim, target, k === MIND_WAVE_RINGS - 1 ? 18 : 6, 1.5, 5, col, 210);
            }
        }
    }
}

function drawMindWaveFront(anim) {
    const f = anim.frame;
    const col = mindWaveColor(anim);

    if (f < 20) mindDrawHandGlow(anim.from, 1 - f / 20, col);

    for (let j = 0; j < anim.targets.length; j++) {
        const target = anim.targets[j];
        const angle = Math.atan2(target.y - anim.from.y, target.x - anim.from.x);
        const maxR = Math.min(44, target.size * 0.5);

        for (let k = 0; k < MIND_WAVE_RINGS; k++) {
            const t = (f - k * MIND_WAVE_GAP) / MIND_WAVE_FLIGHT;
            if (t < 0 || t >= 1) continue;

            const r = lerp(8, maxR, t);   // grows as it travels
            push();
            translate(lerp(anim.from.x, target.x, t), lerp(anim.from.y, target.y, t));
            rotate(angle);                // the ring faces the way it is travelling
            noFill();
            blendMode(ADD);                                    // glows brighter against the background
            stroke(col[0], col[1], col[2], 110);
            strokeWeight(14);
            ellipse(0, 0, r * 0.5, r * 2);     // soft outer glow
            stroke(col[0], col[1], col[2], 230);
            strokeWeight(5);
            ellipse(0, 0, r * 0.5, r * 2);     // the ring itself
            stroke(255, 255, 255, 190);
            strokeWeight(1.5);
            ellipse(0, 0, r * 0.5, r * 2);     // bright core line
            noStroke();
            fill(col[0], col[1], col[2], 60);
            ellipse(0, 0, r * 0.5, r * 2);
            pop();
        }
    }
    mindDotsLayer(anim);
}

// ====================== SYPHON ======================
// A red beam locks onto the enemy and green particles stream out of it to the mage.
function mindBeamPoints(from, to, frame, grow) {
    const pts = [];
    const n = 22;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 0; i <= n; i++) {
        const wobble = Math.sin(frame * 0.45 + i * 0.7) * 3 * Math.sin((i / n) * Math.PI);   // shimmers, pinned at both ends
        const u = (i / n) * grow;
        pts.push({
            x: lerp(from.x, to.x, u) + nx * wobble,
            y: lerp(from.y, to.y, u) + ny * wobble
        });
    }
    return pts;
}

function emitSyphon(anim) {
    const f = anim.frame;
    if (f < 8 || f >= anim.def.duration - 6) return;

    const to = anim.targets[0];
    const body = getPlayerBodyPoint();
    for (let i = 0; i < 3; i++) {
        const sx = to.x + random(-to.size / 3, to.size / 3);
        const sy = to.y + random(-to.size / 3, to.size / 3);
        const life = Math.floor(random(24, 32));
        const isPlus = random() < 0.25;
        mindAddDot(anim, {
            x: sx, y: sy,
            vx: (body.x - sx) / life, vy: (body.y - sy) / life,   // drifts to the mage
            life: life, size: isPlus ? random(12, 18) : random(5, 9),
            col: MIND_GREEN, alpha: 230, add: !isPlus, text: isPlus ? "+" : undefined
        });
    }
}

function drawSyphonFront(anim) {
    const f = anim.frame;
    const d = anim.def.duration;

    if (f < d) {
        const grow = mindEaseOut(Math.min(1, f / 8));          // the beam shoots out
        const fade = Math.max(0, Math.min(1, (d - f) / 10));   // and fades at the end
        const to = anim.targets[0];
        const pts = mindBeamPoints(anim.from, to, f, grow);

        push();
        blendMode(ADD);
        noFill();
        const layers = [
            { w: 16, a: 35, c: [255, 50, 50] },
            { w: 9, a: 80, c: [255, 60, 60] },
            { w: 3, a: 255, c: [255, 170, 170] }
        ];
        for (let l = 0; l < layers.length; l++) {
            stroke(layers[l].c[0], layers[l].c[1], layers[l].c[2], layers[l].a * fade);
            strokeWeight(layers[l].w);
            beginShape();
            for (let i = 0; i < pts.length; i++) vertex(pts[i].x, pts[i].y);
            endShape();
        }

        // glow where the beam is attached
        if (grow >= 1) {
            noStroke();
            fill(255, 60, 60, 90 * fade);
            circle(to.x, to.y, random(40, 56));
        }

        // green glow on the mage once the drain reaches it
        if (f >= 18) {
            const body = getPlayerBodyPoint();
            noStroke();
            fill(60, 255, 120, 60 * fade);
            ellipse(body.x, body.y, 120, 170);
        }
        pop();

        mindDrawHandGlow(anim.from, fade, [255, 80, 80]);
    }
    mindDotsLayer(anim);
}

// ====================== POWER OF THE MIND ======================
// A small glowing ring appears around every enemy, pulses, then fades.
function emitPowerOfTheMind(anim) {
    for (let i = 0; i < anim.targets.length; i++) {
        const e = anim.targets[i];
        const angle = random(0, Math.PI * 2);
        const r = e.size * 0.62;
        mindAddDot(anim, {
            x: e.x + Math.cos(angle) * r, y: e.y + Math.sin(angle) * r,
            vx: Math.cos(angle) * 0.6, vy: Math.sin(angle) * 0.6 - 0.3,
            life: 16, size: random(3, 6), col: MIND_PURPLE, alpha: 200, add: true
        });
    }
}

function drawPowerOfTheMindFront(anim) {
    const f = anim.frame;
    const d = anim.def.duration;

    if (f < d) {
        const appear = mindEaseOut(Math.min(1, f / 14));
        const fade = Math.max(0, Math.min(1, (d - f) / 10));
        const a = appear * fade;

        for (let i = 0; i < anim.targets.length; i++) {
            const e = anim.targets[i];
            const r = e.size * 0.62 * (0.4 + 0.6 * appear) * (1 + 0.05 * Math.sin(f * 0.35));

            push();
            noFill();
            blendMode(ADD);
            stroke(190, 120, 255, 90 * a);
            strokeWeight(12);
            ellipse(e.x, e.y, r * 2, r * 2);              // soft glow
            stroke(235, 200, 255, 220 * a);
            strokeWeight(3);
            ellipse(e.x, e.y, r * 2, r * 2);              // the ring
            noStroke();
            fill(255, 255, 255, 220 * a);
            for (let k = 0; k < 3; k++) {                 // three lights circling the ring
                const ang = f * 0.12 + k * (Math.PI * 2 / 3);
                circle(e.x + Math.cos(ang) * r, e.y + Math.sin(ang) * r, 7);
            }
            pop();
        }
    }
    mindDotsLayer(anim);
}

// ====================== IMAGERY ======================
// A see-through copy of the mage fades in right in front of the enemy, then bursts
// into semi-clear particles that wash over it.
const MIND_IMAGERY_EXPLODE = 40;

// Where the copy stands: just in front of the enemy, feet level with the enemy's feet
function mindCopyRect(anim) {
    const t = anim.targets[0];
    return { x: t.x - t.size / 2 - 40 - MAGE_SIZE, y: (t.y + t.size / 2) - MAGE_SIZE, w: MAGE_SIZE, h: MAGE_SIZE };
}

function emitImagery(anim) {
    const f = anim.frame;
    const r = mindCopyRect(anim);

    // shimmer rising off the copy while it stands there
    if (f < MIND_IMAGERY_EXPLODE && f % 2 === 0) {
        mindAddDot(anim, {
            x: r.x + random(10, r.w - 10), y: r.y + random(20, r.h - 10),
            vx: random(-0.3, 0.3), vy: random(-1.2, -0.4),
            life: 18, size: random(3, 6), col: MIND_PURPLE, alpha: 120, add: true
        });
    }

    // the copy bursts into semi-clear particles, thrown toward the enemy
    if (f === MIND_IMAGERY_EXPLODE) {
        const palette = [[200, 170, 255], [235, 225, 255], [190, 130, 255], [255, 190, 235]];
        for (let i = 0; i < 90; i++) {
            mindAddDot(anim, {
                x: r.x + random(15, r.w - 15), y: r.y + random(10, r.h - 5),
                vx: random(0.5, 6) + random(-1.5, 1.5), vy: random(-3, 3), drag: 0.96, ay: 0.02,
                life: Math.floor(random(24, 40)), size: random(5, 12), grow: -0.1,
                col: palette[Math.floor(random(0, palette.length))], alpha: 120
            });
        }
    }
}

function drawImageryFront(anim) {
    const f = anim.frame;
    const r = mindCopyRect(anim);

    if (f < MIND_IMAGERY_EXPLODE) {
        const alpha = 150 * mindEaseOut(Math.min(1, f / 14));
        const bob = Math.sin(f * 0.3) * 2;

        push();
        noStroke();
        blendMode(ADD);
        fill(190, 120, 255, alpha * 0.3);
        ellipse(r.x + r.w / 2, r.y + r.h / 2 + bob, r.w * 1.1, r.h * 1.25);   // faint aura
        pop();

        mindDrawMageShape(r.x, r.y + bob, r.w, alpha);
    }

    // flash + ring as it bursts
    const e = f - MIND_IMAGERY_EXPLODE;
    if (e >= 0 && e < 10) {
        const t = e / 10;
        push();
        blendMode(ADD);
        noStroke();
        fill(255, 255, 255, 130 * (1 - t));
        ellipse(r.x + r.w / 2, r.y + r.h / 2, 120 + t * 90, 140 + t * 90);
        noFill();
        stroke(220, 190, 255, 200 * (1 - t));
        strokeWeight(5 * (1 - t) + 1);
        ellipse(r.x + r.w / 2, r.y + r.h / 2, 80 + t * 220, 80 + t * 220);
        pop();
    }
    mindDotsLayer(anim);
}

// ====================== QUICK ATTACK ======================
// The mage rears back, dashes into the enemy, hits it, and slides back home.
//   0 - 8    lean back
//   8 - 16   dash
//   16       hit
//   16 - 20  stays on the enemy
//   20 - 32  returns
const MIND_DASH_HIT = 16;

// How far the mage sprite is moved from its home spot on a given frame.
// Battlefield.js adds this when it draws the mage (see getMageDashOffset).
function mindDashOffsetAt(anim, f) {
    if (f < 0) return { x: 0, y: 0 };
    const to = anim.targets[0];
    const dx = (to.x - to.size / 2 + 15) - (MAGE_X + MAGE_SIZE);     // right edge ends up on the enemy
    const dy = ((to.y + to.size / 2) - (MAGE_Y + MAGE_SIZE)) * 0.8;  // feet end up near the enemy's feet

    if (f < 8) return { x: -10 * mindEaseOut(f / 8), y: 0 };
    if (f < 16) {
        const t = mindEaseOut((f - 8) / 8);
        return { x: lerp(-10, dx, t), y: dy * t };
    }
    if (f < 20) return { x: dx, y: dy };
    if (f < 32) {
        const t = (f - 20) / 12;
        const u = t * t * (3 - 2 * t);
        return { x: lerp(dx, 0, u), y: lerp(dy, 0, u) };
    }
    return { x: 0, y: 0 };
}

// Call from Battlefield.js when drawing the mage:  const dash = getMageDashOffset();
function getMageDashOffset() {
    const anim = activeSpellAnim;

    if (anim !== null && anim.type === "quickattack") {
        return mindDashOffsetAt(anim, anim.frame);
    }

    const weapon = activeWeaponAnim;

    if (weapon !== null && weapon.weaponId !== "boomerang") {
        const swing = Math.sin((weapon.frame / weapon.duration) * Math.PI);

        return { x: swing * 70, y: 0 };
    }

    return { x: 0, y: 0 };
}

function emitQuickAttack(anim) {
    if (anim.frame === MIND_DASH_HIT) {
        const to = anim.targets[0];
        const hit = { x: to.x - to.size / 2 + 8, y: to.y };
        mindBurst(anim, hit, 16, 2, 7, [255, 255, 255], 220);
        mindBurst(anim, hit, 14, 2, 6, MIND_PURPLE, 200);
    }
}

function drawQuickAttackFront(anim) {
    const f = anim.frame;

    // see-through afterimages trailing the dash
    if (f >= 8 && f < 24) {
        for (let k = 1; k <= 3; k++) {
            const off = mindDashOffsetAt(anim, f - k * 2);
            mindDrawMageShape(MAGE_X + off.x, MAGE_Y + off.y, MAGE_SIZE, 110 - k * 28);
        }
    }

    // speed lines while rushing forward
    if (f >= 8 && f < 17) {
        const off = mindDashOffsetAt(anim, f);
        push();
        stroke(255, 255, 255, 170);
        strokeWeight(2);
        for (let i = 0; i < 4; i++) {
            const ly = MAGE_Y + off.y + 40 + i * 18 + random(-3, 3);
            const lx = MAGE_X + off.x + 10;
            line(lx - random(30, 60), ly, lx, ly);
        }
        pop();
    }

    // impact flash
    const e = f - MIND_DASH_HIT;
    if (e >= 0 && e < 8) {
        const to = anim.targets[0];
        const t = e / 8;
        push();
        blendMode(ADD);
        noStroke();
        fill(255, 255, 255, 200 * (1 - t));
        circle(to.x - to.size / 2 + 8, to.y, 30 + t * 60);
        fill(190, 120, 255, 140 * (1 - t));
        circle(to.x - to.size / 2 + 8, to.y, 50 + t * 90);
        pop();
    }
    mindDotsLayer(anim);
}

// ====================== MIND (the rare spell) ======================
// A brain fades in over the enemy, throbs faster and faster, then explodes into
// numbers that shoot all across the screen.
//   0 - 40    numbers rain in and pile up where the brain will be
//   34 - 56   the brain forms out of the pile
//   56 - 80   it charges: throbbing, sparks pulled in
//   80        explosion: the whole pile and the brain burst into numbers across the screen
const MIND_PILE_END = 40;        // last frame new numbers start falling
const MIND_BRAIN_START = 34;     // brain starts fading in
const MIND_BRAIN_FULL = 56;      // brain fully formed, charging starts
const MIND_BRAIN_EXPLODE = 80;
const MIND_SYMBOLS = ["+", "-", "×", "÷", "=", "%", "π"];
const MIND_NUMBER_COLORS = [[210, 150, 255], [255, 150, 220], [255, 255, 255], [150, 220, 255]];

function mindBrainPos(anim) {
    const t = anim.targets[0];
    return { x: t.x, y: Math.max(110, t.y - t.size / 2 - 55) };
}

function mindRandomChar() {
    if (random() < 0.75) return String(Math.floor(random(0, 10)));
    return MIND_SYMBOLS[Math.floor(random(0, MIND_SYMBOLS.length))];
}

// A cartoon brain, drawn in a 100 x 100 space and scaled to size
function mindDrawBrain(x, y, size, glow) {
    push();
    translate(x, y);
    scale(size / 100);
    rectMode(CORNER);
    noStroke();

    // soft glow behind it
    blendMode(ADD);
    fill(190, 100, 255, 60 * glow);
    circle(0, 0, 170);
    fill(255, 150, 220, 50 * glow);
    circle(0, 0, 120);
    blendMode(BLEND);

    // brain stem
    fill(205, 120, 155);
    rect(-7, 26, 14, 26, 5);

    // the two halves
    fill(238, 150, 185);
    ellipse(-27, -2, 64, 68);
    ellipse(27, -2, 64, 68);

    // lighter bumps
    fill(248, 178, 208);
    circle(-40, -14, 24);
    circle(-20, -28, 26);
    circle(-36, 12, 24);
    circle(-14, 10, 22);
    circle(40, -14, 24);
    circle(20, -28, 26);
    circle(36, 12, 24);
    circle(14, 10, 22);

    // fold lines
    noFill();
    stroke(185, 90, 135);
    strokeWeight(2.5);
    bezier(0, -36, -5, -14, 5, 8, 0, 34);          // between the halves
    bezier(-48, -8, -38, -22, -28, 0, -18, -14);
    bezier(-44, 10, -34, 0, -24, 16, -12, 6);
    bezier(48, -8, 38, -22, 28, 0, 18, -14);
    bezier(44, 10, 34, 0, 24, 16, 12, 6);
    pop();
}

function emitMindBrain(anim) {
    const f = anim.frame;
    const b = mindBrainPos(anim);

    // the pile: numbers fall in from above and settle in a brain-sized heap
    if (anim.pile === undefined) anim.pile = [];
    if (f < MIND_PILE_END) {
        for (let i = 0; i < 3; i++) {
            const tx = b.x + random(-55, 55);
            const ty = b.y + random(-45, 45) * random(0.4, 1);
            anim.pile.push({
                sx: tx + random(-80, 80), sy: random(-60, 0),
                tx: tx, ty: ty, born: f, flight: Math.floor(random(10, 16)),
                ch: mindRandomChar(), size: random(14, 24), rot: random(-0.6, 0.6),
                col: MIND_NUMBER_COLORS[Math.floor(random(0, 4))]
            });
        }
    }

    // charging: sparks get pulled into the brain
    if (f >= MIND_BRAIN_FULL && f < MIND_BRAIN_EXPLODE) {
        for (let i = 0; i < 3; i++) {
            const angle = random(0, Math.PI * 2);
            const dist = random(60, 90);
            mindAddDot(anim, {
                x: b.x + Math.cos(angle) * dist, y: b.y + Math.sin(angle) * dist,
                vx: -Math.cos(angle) * dist / 14, vy: -Math.sin(angle) * dist / 14,
                life: 14, size: random(3, 6), col: MIND_PURPLE, alpha: 200, add: true
            });
        }
    }

    // the explosion: the pile itself blasts apart, plus extra numbers, across the whole screen
    if (f === MIND_BRAIN_EXPLODE) {
        for (let i = 0; i < anim.pile.length; i++) {
            const g = anim.pile[i];
            const angle = Math.atan2(g.ty - b.y, g.tx - b.x) + random(-0.5, 0.5);
            const speed = random(8, 20);
            mindAddDot(anim, {
                x: g.tx, y: g.ty,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 0.995,
                life: Math.floor(random(50, 64)), size: g.size * 1.4,
                col: g.col, alpha: 235, text: g.ch, rot: g.rot, spin: random(-0.15, 0.15)
            });
        }
        anim.pile = [];
        for (let i = 0; i < 60; i++) {
            const angle = random(0, Math.PI * 2);
            const speed = random(8, 20);
            mindAddDot(anim, {
                x: b.x, y: b.y,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 0.995,
                life: Math.floor(random(50, 64)), size: random(14, 34),
                col: MIND_NUMBER_COLORS[Math.floor(random(0, 4))], alpha: 235,
                text: mindRandomChar(), rot: random(0, Math.PI * 2), spin: random(-0.15, 0.15)
            });
        }
        mindBurst(anim, b, 40, 3, 12, MIND_PINK, 200);
    }
}

function drawMindBrainFront(anim) {
    const f = anim.frame;
    const b = mindBrainPos(anim);

    if (f < MIND_BRAIN_EXPLODE) {
        const formed = mindEaseOut(Math.max(0, Math.min(1, (f - MIND_BRAIN_START) / (MIND_BRAIN_FULL - MIND_BRAIN_START))));
        const charge = Math.max(0, (f - MIND_BRAIN_FULL) / (MIND_BRAIN_EXPLODE - MIND_BRAIN_FULL));   // 0 -> 1 as it charges

        // the pile of numbers: lands, then dims behind the brain as it forms
        if (anim.pile !== undefined) {
            push();
            noStroke();
            textAlign(CENTER, CENTER);
            textStyle(BOLD);
            for (let i = 0; i < anim.pile.length; i++) {
                const g = anim.pile[i];
                const t = Math.max(0, Math.min(1, (f - g.born) / g.flight));
                const e = mindEaseOut(t);
                const jitter = charge * 2;     // the pile trembles before it blows
                fill(g.col[0], g.col[1], g.col[2], 235 * Math.min(1, t * 2) * (1 - 0.6 * formed));
                push();
                translate(lerp(g.sx, g.tx, e) + random(-jitter, jitter), lerp(g.sy, g.ty, e) + random(-jitter, jitter));
                rotate(g.rot);
                textSize(g.size);
                text(g.ch, 0, 0);
                pop();
            }
            pop();
        }

        if (formed > 0) {
            const pulse = 1 + Math.sin(f * (0.25 + charge * 0.5)) * (0.03 + charge * 0.1);
            push();
            drawingContext.globalAlpha = formed;
            mindDrawBrain(b.x, b.y, 92 * (0.5 + 0.5 * formed) * pulse, 0.6 + charge * 0.8);
            pop();
        }
    }

    // flash and a big shockwave ring
    const e = f - MIND_BRAIN_EXPLODE;
    if (e >= 0 && e < 28) {
        push();
        blendMode(ADD);
        if (e < 12) {
            const t = e / 12;
            noStroke();
            fill(255, 255, 255, 220 * (1 - t));
            circle(b.x, b.y, 80 + t * 220);
            fill(220, 150, 255, 160 * (1 - t));
            circle(b.x, b.y, 140 + t * 320);
        }
        const t2 = e / 28;
        noFill();
        stroke(220, 170, 255, 200 * (1 - t2));
        strokeWeight(8 * (1 - t2) + 2);
        circle(b.x, b.y, 40 + t2 * 640);
        pop();
    }
    mindDotsLayer(anim);
}

// Screen shake for the rare spell: a rumble that builds, then a big hit that settles.
// Optional: hook it into getSpellShake (see the note in the chat).
function mindBrainShake(anim) {
    const e = anim.frame - MIND_BRAIN_EXPLODE;
    let amp = 0;
    if (e >= 0) amp = 12 * Math.max(0, 1 - e / 30);
    else if (anim.frame > MIND_BRAIN_FULL) amp = ((anim.frame - MIND_BRAIN_FULL) / (MIND_BRAIN_EXPLODE - MIND_BRAIN_FULL)) * 1.5;
    return { x: random(-amp, amp), y: random(-amp, amp) };
}

// ====================== REGISTER ======================
// The keys match the "animation" names in MindSpells.js
SPELL_ANIMS.mindblast = { duration: 48, tail: 30, needsTargets: true, emit: emitMindWave, back: null, front: drawMindWaveFront, color: MIND_BRIGHT_PURPLE };
SPELL_ANIMS.weakblast = { duration: 48, tail: 30, needsTargets: true, emit: emitMindWave, back: null, front: drawMindWaveFront, color: MIND_BRIGHT_PURPLE };
SPELL_ANIMS.disrupt = { duration: 48, tail: 30, needsTargets: true, emit: emitMindWave, back: null, front: drawMindWaveFront, color: MIND_RED };
SPELL_ANIMS.syphon = { duration: 60, tail: 30, needsTargets: true, emit: emitSyphon, back: null, front: drawSyphonFront };
SPELL_ANIMS.powerofthemind = { duration: 60, tail: 18, needsTargets: true, emit: emitPowerOfTheMind, back: null, front: drawPowerOfTheMindFront };
SPELL_ANIMS.imagery = { duration: 46, tail: 40, needsTargets: true, emit: emitImagery, back: null, front: drawImageryFront };
SPELL_ANIMS.quickattack = { duration: 34, tail: 12, needsTargets: true, emit: emitQuickAttack, back: null, front: drawQuickAttackFront };
SPELL_ANIMS.mind = { duration: 84, tail: 66, needsTargets: true, emit: emitMindBrain, back: null, front: drawMindBrainFront };