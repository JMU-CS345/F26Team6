const attackMenuOptions = ["Attack", "Magic", "Block", "Item"];

function drawAttackMenu() {
    if (!isPlayerTurn()) return;
    if (isSpellAnimationPlaying()) return;   // no menu while a spell is going off
    // Block is instant: it ends the turn by itself
    if (gameState.battleMenu === "block") {
        playerBlock();
        return;
    }

    // A basic attack was picked: use it through the turn system, which ends the turn
    if (gameState.battleMenu.startsWith("use:")) {
        const attack = getBasicAttack(gameState.battleMenu.substring(4));
        if (attack !== null) {
            playerUseBasicAttack(attack);
        } else {
            gameState.battleMenu = "main";
        }
        return;
    }

    // A spell was picked: cast it (ends the turn), or go back to the list if it can't be cast
    if (gameState.battleMenu.startsWith("cast:")) {
        const cast = playerCastSpell(gameState.battleMenu.substring(5));
        if (!cast) {
            gameState.battleMenu = "magic";
        } else {
            return;
        }
    }

    // the one big box, always drawn
    fill(40);
    rect(50, 400, 250, 150);
    fill(255);

    const top = 405;   // first row starts just inside the box
    const rowH = 36;   // 4 rows x 36 = 144, fits in the 150px box

    if (gameState.battleMenu === "main") {
        // the 4 options
        for (let i = 0; i < attackMenuOptions.length; i++) {
            text("> " + attackMenuOptions[i], 75, top + i * rowH + 22);
            manageScreenButton(50, top + i * rowH, 150, rowH,
                gameState, "battleMenu", "main",
                attackMenuOptions[i].toLowerCase());
        }
    } else if (gameState.battleMenu === "attack") {
        // the 4 basic attacks
        for (let i = 0; i < basicAttacks.length; i++) {
            const name = basicAttacks[i].name;
            text("> " + name, 75, top + i * rowH + 22);
            manageScreenButton(50, top + i * rowH, 150, rowH,
                gameState, "battleMenu", "attack",
                "use:" + name);
        }
        text("< Back", 225, 530);
        manageScreenButton(210, 510, 80, 30,
            gameState, "battleMenu", "attack", "main");
    } else if (gameState.battleMenu === "magic") {
        // the equipped spells (first 4 for now)
        const spells = getEquippedSpells();
        for (let i = 0; i < spells.length; i++) {
            const name = spells[i];
            const spell = getSpell(name);
            const rowY = top + i * rowH;

            push();
            fill(canCastSpell(name).ok ? 255 : 120);   // grey if you can't afford it
            text("> " + spell.name, 75, rowY + 18);
            textSize(10);
            text(spell.mana_cost + " MP   " + spell.hp_cost + " HP", 85, rowY + 31);
            pop();

            manageScreenButton(50, rowY, 150, rowH,
                gameState, "battleMenu", "magic",
                "cast:" + name);
        }
        text("< Back", 225, 530);
        manageScreenButton(210, 510, 80, 30,
            gameState, "battleMenu", "magic", "main");

        drawSpellMessage(55, 390);   // "Not enough mana!" just above the box
    }
    else {
        // blank box: put the sub-menu content here later
        text("< Back", 225, 530);
        for (let i = 0; i < attackMenuOptions.length; i++) {
            manageScreenButton(210, 510, 80, 30,
                gameState, "battleMenu", attackMenuOptions[i].toLowerCase(),
                "main");
        }
    }
}

function playerBlock() {
    player.isBlocking = true;
    endPlayerTurn("You brace yourself!");
}