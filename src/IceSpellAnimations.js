// IceSpellAnimations.js: visual-only effects for the ice mage's spells.
// Load this AFTER SpellAnimations.js. It adds its entries to SPELL_ANIMS at the
// bottom, so the "animation" names in IceSpells.js find them automatically.
// Uses p5 random() (not GameRNG), same as the fire animations.
//
// No edits to SpellAnimations.js are required. Optional: Christmas Came Early has a
// screen shake (iceCrashShake) you can hook into getSpellShake.
//
// Every function here starts with "ice" (or is named after its spell) so nothing
// clashes with the fire animation code, which already has emitBlizzard.

// ====================== SHARED HELPERS ======================
function iceEaseOut(t) {
    return 1 - (1 - t) * (1 - t);
}

// Straight or arcing flight from the mage's hand to the first target.
// arc = how many pixels it rises at the top of the flight (0 = straight line)
function iceShotPos(anim, arc) {
    const t = Math.min(1, anim.frame / anim.def.duration);
    const from = anim.from;
    const to = anim.targets[0];
    return {
        x: lerp(from.x, to.x, t),
        y: lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * arc
    };
}

// Snow and frost flying outward from a point
function iceBurst(point, count, minSpeed, maxSpeed) {
    for (let i = 0; i < count; i++) {
        const angle = random(0, Math.PI * 2);
        const speed = random(minSpeed, maxSpeed);
        addParticle({
            kind: (i % 3 === 0) ? "frost" : "snow",
            x: point.x + random(-6, 6), y: point.y + random(-6, 6),
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 0.92, ay: 0.05,
            life: Math.floor(random(18, 32)), size: random(3, 7)
        });
    }
}

// Dust and pebbles thrown up where a boulder hits or breaks
function iceDust(x, y, count) {
    for (let i = 0; i < count; i++) {
        addParticle({
            kind: "smoke", x: x + random(-8, 8), y: y + random(-4, 4),
            vx: random(-2, 2), vy: random(-2.5, -0.8), ay: 0.08, drag: 0.95,
            life: Math.floor(random(20, 32)), size: random(6, 11), grow: 0.3
        });
    }
    for (let i = 0; i < Math.ceil(count * 0.7); i++) {
        addParticle({
            kind: "snow", x: x + random(-6, 6), y: y,
            vx: random(-3, 3), vy: random(-4, -1.5), ay: 0.2,
            life: Math.floor(random(18, 30)), size: random(2, 4)
        });
    }
}

// ====================== ICE SHARD ======================
// An icicle flies straight from the mage's hand and shatters on the enemy.
function emitIceShard(anim) {
    const pos = iceShotPos(anim, 0);
    for (let i = 0; i < 2; i++) {
        addParticle({
            kind: "snow", x: pos.x + random(-3, 3), y: pos.y + random(-3, 3),
            vx: random(-0.6, 0.6), vy: random(-0.6, 0.6), ay: 0.03,
            life: Math.floor(random(10, 16)), size: random(2, 5)
        });
    }
    if (anim.frame === anim.def.duration - 1) {
        iceBurst(anim.targets[0], 18, 1.5, 4.5);
    }
}

function drawIceShardFront(anim) {
    if (anim.frame >= anim.def.duration) return;   // gone once it hits
    const pos = iceShotPos(anim, 0);
    const to = anim.targets[0];
    const angle = Math.atan2(to.y - anim.from.y, to.x - anim.from.x);

    push();
    translate(pos.x, pos.y);
    rotate(angle);
    noStroke();
    fill(150, 205, 255, 110);                 // cold glow
    ellipse(0, 0, 56, 20);
    fill(190, 230, 255);                      // the icicle, point first
    triangle(24, 0, -16, -6, -16, 6);
    fill(255, 255, 255, 220);                 // bright upper edge
    triangle(24, 0, -14, -6, -14, 0);
    pop();
}

// ====================== FREEZE HEAL ======================
// Green healing sparkles rise around the mage (same look as the fire heal, without the flames)
function emitFreezeHeal(anim) {
    const body = getPlayerBodyPoint();
    for (let i = 0; i < 4; i++) {
        addParticle({
            kind: "heal",
            x: body.x + random(-35, 35), y: body.y + random(-10, 55),
            vx: random(-0.3, 0.3), vy: random(-2.5, -1), drag: 0.98,
            life: Math.floor(random(30, 45)), size: random(4, 8), plus: random() < 0.25
        });
    }
}

function drawFreezeHealGlow(anim) {
    const a = animStrength(anim);
    const body = getPlayerBodyPoint();
    blendMode(ADD);
    fill(60, 255, 120, 70 * a);
    ellipse(body.x, body.y, 120, 170);
    fill(150, 255, 170, 60 * a);
    ellipse(body.x, body.y, 70, 110);
    blendMode(BLEND);
}

// ====================== BLIZZARD ======================
// Snow blows across the whole screen, with icy mist over every enemy.
function emitBlizzardStorm(anim) {
    const strength = animStrength(anim);
    const count = Math.floor(4 + strength * 9);
    for (let i = 0; i < count; i++) {
        addParticle({
            kind: "snow", x: random(0, width + 300), y: random(-30, -5),
            vx: random(-4, -2), vy: random(6, 9),
            life: Math.floor(random(80, 110)), size: random(3, 8)
        });
    }

    for (let i = 0; i < anim.targets.length; i++) {
        const e = anim.targets[i];
        if (random() < 0.5) {
            addParticle({
                kind: "frost",
                x: e.x + random(-e.size / 2, e.size / 2), y: e.y + random(-e.size / 2, e.size / 2),
                vx: random(-1, 1), vy: random(-1, 0),
                life: Math.floor(random(20, 32)), size: random(8, 14), grow: 0.6
            });
        }
        if (anim.frame === anim.def.duration - 1) {
            iceBurst(e, 14, 1.5, 4);
        }
    }
}

// Faint blue wash over the whole screen while it storms
function drawBlizzardTint(anim) {
    const a = animStrength(anim);
    fill(170, 215, 255, 45 * a);
    rect(0, 0, width, height);
}

// ====================== AVALANCHE ======================
// Boulders roll in from the right edge, across the enemies, leaving small
// impacts on the ground, and break apart before they reach the mage.
const ICE_BOULDER_SIZES = [26, 20, 30, 22];   // radius of each boulder (also sets the count)
const ICE_BOULDER_GAP = 12;                   // frames between boulders
const ICE_BOULDER_FLIGHT = 55;                // frames for one boulder to roll across

// Ground line and start/end x, worked out once per cast
function iceAvalancheLane(anim) {
    if (anim.lane !== undefined) return anim.lane;
    let feet = 0;
    let leftmost = Infinity;
    for (let i = 0; i < anim.targets.length; i++) {
        const t = anim.targets[i];
        feet += t.y + t.size / 2;
        leftmost = Math.min(leftmost, t.x - t.size / 2);
    }
    anim.lane = {
        groundY: feet / anim.targets.length,
        startX: width + 60,
        endX: Math.max(330, leftmost - 40)   // never rolls into the mage
    };
    return anim.lane;
}

// x of boulder j on a given frame, or null if it isn't rolling then
function iceBoulderX(anim, j, frame) {
    const t = (frame - j * ICE_BOULDER_GAP) / ICE_BOULDER_FLIGHT;
    if (t < 0 || t > 1) return null;
    const lane = iceAvalancheLane(anim);
    return lerp(lane.startX, lane.endX, t);
}

function emitAvalanche(anim) {
    if (anim.craters === undefined) anim.craters = [];
    const f = anim.frame;
    const lane = iceAvalancheLane(anim);

    for (let j = 0; j < ICE_BOULDER_SIZES.length; j++) {
        const r = ICE_BOULDER_SIZES[j];
        const x = iceBoulderX(anim, j, f);
        if (x === null) continue;

        // dust trailing behind the boulder (it rolls left, so the dust drifts right)
        addParticle({
            kind: "smoke", x: x + r, y: lane.groundY - random(2, 10),
            vx: random(1, 3), vy: random(-1, -0.3), drag: 0.95,
            life: Math.floor(random(14, 22)), size: random(8, 12), grow: 0.4
        });

        // small impact on the ground as it rolls over each enemy
        const prev = iceBoulderX(anim, j, f - 1);
        if (prev !== null) {
            for (let i = 0; i < anim.targets.length; i++) {
                const e = anim.targets[i];
                if (prev > e.x && x <= e.x) {
                    const footY = e.y + e.size / 2;
                    anim.craters.push({ x: e.x, y: footY, frame: f });
                    iceDust(e.x, footY, 8);
                }
            }
        }

        // breaks apart at the end of its roll
        if (f === j * ICE_BOULDER_GAP + ICE_BOULDER_FLIGHT) {
            iceDust(lane.endX, lane.groundY - r, 14);
        }
    }
}

// Small craters left in the ground, fading out
function drawAvalancheCraters(anim) {
    if (anim.craters === undefined) return;
    const total = anim.def.duration + anim.def.tail;
    const closing = Math.min(1, (total - anim.frame) / 12);
    for (let i = 0; i < anim.craters.length; i++) {
        const c = anim.craters[i];
        const fade = Math.max(0, Math.min(closing, 1 - (anim.frame - c.frame) / 70));
        noStroke();
        fill(50, 40, 40, 150 * fade);
        ellipse(c.x, c.y, 38, 9);
        fill(110, 100, 105, 200 * fade);    // a few pebbles
        circle(c.x - 15, c.y + 2, 5);
        circle(c.x + 11, c.y + 3, 4);
        circle(c.x + 2, c.y - 2, 4);
    }
}

function drawAvalancheFront(anim) {
    const lane = iceAvalancheLane(anim);
    for (let j = 0; j < ICE_BOULDER_SIZES.length; j++) {
        const x = iceBoulderX(anim, j, anim.frame);
        if (x === null) continue;
        const r = ICE_BOULDER_SIZES[j];
        const spin = -(lane.startX - x) / r;    // rolls left without slipping

        push();
        translate(x, lane.groundY - r);
        rotate(spin);
        noStroke();
        fill(95, 95, 105);
        circle(0, 0, r * 2);
        fill(70, 70, 80);                       // dark spots so the roll is visible
        circle(r * 0.5, 0, r * 0.5);
        circle(-r * 0.2, r * 0.5, r * 0.4);
        circle(-r * 0.15, -r * 0.55, r * 0.35);
        fill(235, 245, 255);                    // snowy patch
        circle(r * 0.1, -r * 0.1, r * 0.5);
        pop();
    }
}

// ====================== SNOWBALL FIGHT ======================
// One snowball in a high arc to the enemy, bursting into snow.
function emitSnowballFight(anim) {
    const pos = iceShotPos(anim, 40);
    for (let i = 0; i < 2; i++) {
        addParticle({
            kind: "snow", x: pos.x + random(-4, 4), y: pos.y + random(-4, 4),
            vx: random(-0.8, 0.8), vy: random(-0.5, 1), ay: 0.04,
            life: Math.floor(random(10, 18)), size: random(3, 6)
        });
    }
    if (anim.frame === anim.def.duration - 1) {
        iceBurst(anim.targets[0], 28, 2, 6);
    }
}

function drawSnowballFront(anim) {
    if (anim.frame >= anim.def.duration) return;
    const pos = iceShotPos(anim, 40);
    noStroke();
    fill(185, 215, 245);
    circle(pos.x, pos.y, 22);
    fill(255);
    circle(pos.x - 2, pos.y - 2, 15);
}

// ====================== DEEP FREEZE ======================
// A block of ice grows up around the enemy, holds, then shatters.
const ICE_BLOCK_GROW = 22;   // frames for the block to form

function emitDeepFreeze(anim) {
    const e = anim.targets[0];
    const f = anim.frame;

    // mist rising from the base while the ice forms
    if (f < ICE_BLOCK_GROW + 10) {
        for (let i = 0; i < 3; i++) {
            addParticle({
                kind: "frost",
                x: e.x + random(-e.size / 2 - 10, e.size / 2 + 10), y: e.y + e.size / 2 + random(-4, 4),
                vx: random(-0.5, 0.5), vy: random(-1.8, -0.6),
                life: Math.floor(random(18, 30)), size: random(8, 14), grow: 0.4
            });
        }
    }
    if (f === ICE_BLOCK_GROW) iceBurst(e, 24, 1.5, 4.5);                    // crystals pop as it locks in
    if (f === anim.def.duration - 1) iceBurst(e, 36, 2.5, 7);               // shatters
}

function drawDeepFreezeFront(anim) {
    if (anim.frame >= anim.def.duration) return;
    const e = anim.targets[0];
    const grow = iceEaseOut(Math.min(1, anim.frame / ICE_BLOCK_GROW));
    const fade = Math.min(1, (anim.def.duration - anim.frame) / 8);   // dims just before the shatter

    const w = e.size + 24;
    const h = (e.size + 28) * grow;
    const x = e.x - w / 2;
    const y = (e.y + e.size / 2 + 10) - h;   // grows upward from the ground

    push();
    rectMode(CORNER);
    noStroke();
    fill(150, 210, 255, 140 * fade);                 // the block
    rect(x, y, w, h, 10);
    fill(255, 255, 255, 70 * fade);                  // light streak across it
    quad(x + w * 0.15, y + h, x + w * 0.3, y + h, x + w * 0.75, y, x + w * 0.6, y);
    noFill();
    stroke(220, 245, 255, 220 * fade);               // bright edge
    strokeWeight(3);
    rect(x, y, w, h, 10);
    pop();
}

// ====================== CHRISTMAS CAME EARLY ======================
// Santa's sleigh dives in from above the screen, crashes into the enemy battlefield
// and blows up in one big fireball. Wreckage and presents tumble out and the ground
// burns. A little toxic green and some icy shards hide in the blast for Poison and Frost.
//
// Timeline in frames (60 fps):
//   0 - 62     sleigh dives in, trailing smoke and flames
//   62         crash: one explosion covering the enemies + shockwave + screen shake
//   62 - 112   wreckage and presents tumble out, the ground burns
const ICE_CRASH_FRAME = 62;

const ICE_PRESENT_COLORS = [
    [60, 210, 100],    // green
    [80, 160, 255],    // blue
    [235, 65, 55]      // red
];

// Where the sleigh lands: an oval covering every enemy (worked out once per cast)
function iceCrashSite(anim) {
    if (anim.crash !== undefined) return anim.crash;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let feet = 0;
    for (let i = 0; i < anim.targets.length; i++) {
        const t = anim.targets[i];
        minX = Math.min(minX, t.x - t.size / 2);
        maxX = Math.max(maxX, t.x + t.size / 2);
        minY = Math.min(minY, t.y - t.size / 2);
        maxY = Math.max(maxY, t.y + t.size / 2);
        feet += t.y + t.size / 2;
    }
    anim.crash = {
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
        rx: Math.max(110, (maxX - minX) / 2 + 30),
        ry: Math.max(90, (maxY - minY) / 2 + 25),
        groundY: feet / anim.targets.length
    };
    return anim.crash;
}

// Sleigh position: starts high above the mage's side of the screen, passes high over
// the mage, then plunges steeper and steeper into the enemies.
function iceSleighPos(anim, frame) {
    const site = iceCrashSite(anim);
    const t = Math.max(0, Math.min(1, frame / ICE_CRASH_FRAME));
    const startX = site.x - 560;
    const startY = -120;
    return {
        x: lerp(startX, site.x, Math.pow(t, 1.2)),
        y: lerp(startY, site.y, Math.pow(t, 2.2))
    };
}

// Nose points along the direction it is travelling
function iceSleighAngle(anim, frame) {
    const a = iceSleighPos(anim, frame);
    const b = iceSleighPos(anim, frame + 1);
    return Math.atan2(b.y - a.y, b.x - a.x);
}

function iceDrawPresent(x, y, col, s) {
    push();
    translate(x, y);
    scale(s);
    rectMode(CORNER);
    noStroke();
    fill(col[0], col[1], col[2]);
    rect(-13, -11, 26, 22, 3);                 // box
    fill(255, 255, 255, 210);
    rect(-2.5, -11, 5, 22);                    // ribbon
    rect(-13, -2.5, 26, 5);
    fill(255, 235, 120);
    circle(-5, -14, 9);                        // bow
    circle(5, -14, 9);
    pop();
}

// Santa's sleigh, facing right (angle 0). Drawn with the nose along the flight path.
function iceDrawSleigh(x, y, angle) {
    push();
    translate(x, y);
    rotate(angle);
    scale(1.3);
    rectMode(CORNER);

    // golden runner with a curl at the front
    noFill();
    stroke(235, 195, 70);
    strokeWeight(3);
    line(-36, 15, 28, 15);
    arc(28, 9, 12, 12, -HALF_PI, HALF_PI);
    strokeWeight(2);
    line(-18, 12, -18, 15);
    line(14, 12, 14, 15);
    noStroke();

    // body
    fill(205, 40, 40);
    quad(-38, -6, 30, -6, 22, 12, -30, 12);
    fill(235, 195, 70);
    rect(-38, -8, 70, 4, 2);

    // sack of presents
    fill(125, 85, 48);
    ellipse(-24, -14, 26, 22);
    fill(60, 210, 100);
    rect(-32, -30, 9, 9);
    fill(80, 160, 255);
    rect(-22, -32, 9, 9);
    fill(235, 65, 55);
    rect(-14, -27, 8, 8);

    // Santa
    fill(205, 40, 40);
    ellipse(2, -12, 16, 16);          // coat
    fill(250, 215, 185);
    circle(4, -24, 11);               // face
    fill(255);
    ellipse(6, -20, 9, 8);            // beard
    fill(205, 40, 40);
    triangle(-1, -27, 10, -27, -7, -36);   // hat
    fill(255);
    rect(-1, -29, 12, 3, 1);          // hat trim
    circle(-7, -36, 5);               // pompom
    pop();
}

// Wreckage: planks and gold runner pieces, plus presents from the sack
function iceCrashStart(anim) {
    const site = iceCrashSite(anim);
    anim.debris = [];

    const pieces = [
        "plank", "plank", "plank", "plank", "plank", "plank", "runner", "runner", "runner",
        "present", "present", "present", "present", "present", "present"
    ];
    for (let i = 0; i < pieces.length; i++) {
        const angle = random(-Math.PI * 0.95, -Math.PI * 0.05);   // fans out upward
        const speed = random(5, 11);
        anim.debris.push({
            type: pieces[i], k: i % 3,
            x: site.x + random(-30, 30), y: site.y + random(-20, 20),
            vx: Math.cos(angle) * speed * 0.55, vy: Math.sin(angle) * speed,
            rot: random(0, Math.PI * 2), vr: random(-0.4, 0.4),
            groundY: site.groundY + random(-15, 15), life: 50
        });
    }

    // the green and icy parts of the blast (Poison and Frost)
    for (let i = 0; i < 36; i++) {
        addParticle({
            kind: "portal",
            x: site.x + random(-site.rx, site.rx) * 0.8, y: site.y + random(-site.ry, site.ry) * 0.8,
            vx: random(-1, 1), vy: random(-2, -0.5), drag: 0.97,
            life: Math.floor(random(30, 45)), size: random(5, 9)
        });
    }
    iceBurst(site, 30, 2, 7);
}

function iceUpdateDebris(anim) {
    if (anim.debris === undefined) return;
    for (let i = anim.debris.length - 1; i >= 0; i--) {
        const d = anim.debris[i];
        d.vy += 0.4;
        d.x += d.vx;
        d.y += d.vy;
        d.rot += d.vr;

        // lands and slides to a stop
        if (d.y >= d.groundY && d.vy > 0) {
            d.y = d.groundY;
            d.vy = 0;
            d.vx *= 0.5;
            d.vr *= 0.5;
        }

        // burning and smoking
        if (random() < 0.4) {
            addParticle({
                kind: "flame", x: d.x + random(-5, 5), y: d.y + random(-5, 5),
                vx: random(-0.5, 0.5), vy: random(-1.5, -0.5), ay: -0.05,
                life: Math.floor(random(10, 16)), size: random(6, 10), grow: -0.25, smokes: true
            });
        }

        d.life--;
        if (d.life <= 0) {
            iceDust(d.x, d.y, 3);     // burns away in a puff
            anim.debris.splice(i, 1);
        }
    }
}

function emitChristmas(anim) {
    const f = anim.frame;

    // 1. The sleigh dives in, burning harder the closer it gets
    if (f < ICE_CRASH_FRAME) {
        const p = iceSleighPos(anim, f);
        const a = iceSleighAngle(anim, f);
        const tail = { x: p.x - Math.cos(a) * 32, y: p.y - Math.sin(a) * 32 };
        const flames = 1 + Math.floor((f / ICE_CRASH_FRAME) * 3);
        for (let i = 0; i < flames; i++) {
            addParticle({
                kind: "flame", x: tail.x + random(-5, 5), y: tail.y + random(-5, 5),
                vx: -Math.cos(a) * random(1, 2.5) + random(-0.6, 0.6),
                vy: -Math.sin(a) * random(1, 2.5) + random(-0.6, 0.6),
                life: Math.floor(random(12, 20)), size: random(8, 14), grow: -0.3, smokes: true
            });
        }
        addParticle({
            kind: "smoke", x: tail.x, y: tail.y,
            vx: random(-0.5, 0.5), vy: random(-0.8, 0), drag: 0.96,
            life: 30, size: random(8, 12), grow: 0.5
        });
        addParticle({
            kind: "snow", x: tail.x + random(-6, 6), y: tail.y + random(-6, 6),
            vx: random(-0.5, 0.5), vy: random(0, 0.8),
            life: 20, size: random(2, 4)
        });
    }

    // 2. The crash: one big explosion covering the enemies
    if (f === ICE_CRASH_FRAME) iceCrashStart(anim);
    if (f >= ICE_CRASH_FRAME && f < ICE_CRASH_FRAME + 5) {
        const site = iceCrashSite(anim);
        const count = f === ICE_CRASH_FRAME ? 220 : 30;   // big burst, then a few frames of extra fire
        for (let i = 0; i < count; i++) {
            const angle = random(0, Math.PI * 2);
            // with drag 0.93 a particle travels about speed * 14 px, so this fills the blast oval
            const speed = random(0.15, 1) / 14;
            addParticle({
                kind: "flame",
                x: site.x + random(-15, 15), y: site.y + random(-15, 15),
                vx: Math.cos(angle) * speed * site.rx, vy: Math.sin(angle) * speed * site.ry,
                ay: -0.06, drag: 0.93,
                life: Math.floor(random(30, 50)), size: random(18, 34), grow: 0.5, smokes: true
            });
        }
    }

    // 3. Fires keep burning at every enemy's feet, dying down as the effect ends
    if (f >= ICE_CRASH_FRAME + 5) {
        emitEruption(anim, getEnemyFeetPoints(anim));
    }

    // 4. Wreckage and presents tumbling around
    iceUpdateDebris(anim);
}

// Ground glow under the enemies after the crash
function drawChristmasGlow(anim) {
    const e = anim.frame - ICE_CRASH_FRAME;
    if (e < 0) return;
    const strength = Math.max(0, 1 - e / 60);
    if (strength <= 0) return;

    blendMode(ADD);
    for (let i = 0; i < anim.targets.length; i++) {
        const t = anim.targets[i];
        const y = t.y + t.size / 2;
        fill(255, 110, 30, 130 * strength);
        ellipse(t.x, y, 100, 24);
        fill(255, 200, 90, 120 * strength);
        ellipse(t.x, y, 60, 12);
    }
    blendMode(BLEND);
}

function drawChristmasFront(anim) {
    const f = anim.frame;

    // the sleigh, until it hits
    if (f < ICE_CRASH_FRAME) {
        const p = iceSleighPos(anim, f);
        iceDrawSleigh(p.x, p.y, iceSleighAngle(anim, f) + Math.sin(f * 0.6) * 0.08);
    }

    // wreckage and presents
    if (anim.debris !== undefined) {
        for (let i = 0; i < anim.debris.length; i++) {
            const d = anim.debris[i];
            push();
            translate(d.x, d.y);
            rotate(d.rot);
            rectMode(CORNER);
            noStroke();
            if (d.type === "plank") {
                fill(120, 75, 40);
                rect(-9, -2.5, 18, 5);
            } else if (d.type === "runner") {
                noFill();
                stroke(235, 195, 70);
                strokeWeight(3);
                line(-11, 0, 11, 0);
                noStroke();
            } else {
                iceDrawPresent(0, 0, ICE_PRESENT_COLORS[d.k], 0.8);
            }
            pop();
        }
    }

    // explosion flash + shockwave
    const e = f - ICE_CRASH_FRAME;
    if (e >= 0 && e < 40) {
        const site = iceCrashSite(anim);
        const grow = iceEaseOut(Math.min(1, e / 10));
        const fade = 1 - e / 40;

        blendMode(ADD);
        fill(255, 110, 30, 150 * fade);
        ellipse(site.x, site.y, site.rx * 2 * grow, site.ry * 2 * grow);
        fill(255, 210, 110, 190 * fade);
        ellipse(site.x, site.y, site.rx * 1.3 * grow, site.ry * 1.3 * grow);
        fill(255, 255, 235, 255 * fade * fade);
        ellipse(site.x, site.y, site.rx * 0.6 * grow, site.ry * 0.6 * grow);

        if (e < 25) {
            const t = e / 25;
            noFill();
            stroke(255, 220, 150, 230 * (1 - t));
            strokeWeight(10 * (1 - t) + 2);
            const ring = 0.3 + 0.85 * t;
            ellipse(site.x, site.y, site.rx * 2 * ring, site.ry * 2 * ring);
            noStroke();
        }
        blendMode(BLEND);
    }
}

// Screen shake: a rumble as it falls, then a big hit that settles.
// Optional: hook it into getSpellShake (see the note in the chat).
function iceCrashShake(anim) {
    const e = anim.frame - ICE_CRASH_FRAME;
    let amp = 0;
    if (e >= 0) amp = 12 * Math.max(0, 1 - e / 30);
    else if (anim.frame > ICE_CRASH_FRAME - 20) amp = 1.5;
    return { x: random(-amp, amp), y: random(-amp, amp) };
}

// ====================== REGISTER ======================
// The keys match the "animation" names in IceSpells.js
SPELL_ANIMS.iceshard = { duration: 22, tail: 15, needsTargets: true, emit: emitIceShard, back: null, front: drawIceShardFront };
SPELL_ANIMS.freezeheal = { duration: 50, tail: 20, needsTargets: false, emit: emitFreezeHeal, back: drawFreezeHealGlow, front: null };
SPELL_ANIMS.blizzard = { duration: 80, tail: 35, needsTargets: true, emit: emitBlizzardStorm, back: drawBlizzardTint, front: null };
SPELL_ANIMS.avalanche = { duration: 95, tail: 35, needsTargets: true, emit: emitAvalanche, back: drawAvalancheCraters, front: drawAvalancheFront };
SPELL_ANIMS.snowballfight = { duration: 28, tail: 18, needsTargets: true, emit: emitSnowballFight, back: null, front: drawSnowballFront };
SPELL_ANIMS.deepfreeze = { duration: 45, tail: 12, needsTargets: true, emit: emitDeepFreeze, back: null, front: drawDeepFreezeFront };
SPELL_ANIMS.christmas = { duration: 115, tail: 45, needsTargets: true, emit: emitChristmas, back: drawChristmasGlow, front: drawChristmasFront };