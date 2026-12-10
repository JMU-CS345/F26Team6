const attackMenuOptions = ["Attack", "Block", "Magic", "Item"];

function drawAttackMenu() {
    if (!isPlayerTurn()) return;
    if (isSpellAnimationPlaying()) return;   // no menu while a spell is going off
    // Block is instant: it ends the turn by itself
    if (gameState.battleMenu === "block") {
        playerBlock();
        return;
    }

    if (gameState.battleMenu === "attack") {

        if (activeWeaponAnim === null) {

            playWeaponAnimation(
                function () {
                    playerUseBasicAttack(DEFAULT_ATTACK);
                },
                null
            );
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

    if (gameState.battleMenu.startsWith("useItem:")) {

        const itemId =
            gameState.battleMenu.substring(8);

        useItem(itemId);

        gameState.battleMenu = "main";

        return;
    }

    // --- box art ---
    const showMain = gameState.battleMenu === "main";
    let boxX = 50, boxY, boxW, boxH;
    if (showMain) {
        boxW = 170;
        boxH = boxW * battleSubmenu.height / battleSubmenu.width;
        boxY = 552 - boxH;                       // bottom edge stays at 552
        image(battleSubmenu, boxX, boxY, boxW, boxH);
    } else {
        boxW = 330;
        boxH = boxW * battleSubmenuExpanded.height / battleSubmenuExpanded.width;
        boxY = 552 - boxH;
        image(battleSubmenuExpanded, boxX, boxY, boxW, boxH);
    }
    fill(255);

    const top = boxY + 14;                       // first row, just inside the border
    const rowH = showMain ? (boxH - 28) / 4 : 36;

    // list rows: the selector arrow draws just left of listX, the text starts a bit after it
    const listX = 96;
    const listW = 190;
    const textX = 100;

    if (gameState.battleMenu === "main") {
        // labels are part of the art now, so only the click zones remain
        for (let i = 0; i < attackMenuOptions.length; i++) {
            manageScreenButton(boxX, top + i * rowH, boxW, rowH,
                gameState, "battleMenu", "main",
                attackMenuOptions[i].toLowerCase());
        }
    } else if (gameState.battleMenu === "attack") {
        for (let i = 0; i < basicAttacks.length; i++) {
            const name = basicAttacks[i].name;
            text(name, textX, top + i * rowH + 9);
            manageScreenButton(listX, top + i * rowH, listW, rowH,
                gameState, "battleMenu", "attack",
                "use:" + name);
        }
        text("< Back", boxX + boxW - 70, 530);
        manageScreenButton(boxX + boxW - 90, 510, 80, 30,
            gameState, "battleMenu", "attack", "main");
    } else if (gameState.battleMenu === "magic") {
        const spells = getEquippedSpells();
        for (let i = 0; i < spells.length; i++) {
            const name = spells[i];
            const spell = getSpell(name);
            const rowY = top + i * rowH;

            push();
            fill(canCastSpell(name).ok ? 255 : 120);
            text(spell.name, textX, rowY + 2);
            textSize(10);
            text(spell.mana_cost + " MP   " + spell.hp_cost + " HP", textX + 10, rowY + 22);
            pop();

            manageScreenButton(listX, rowY, listW, rowH,
                gameState, "battleMenu", "magic",
                "cast:" + name);
        }
        text("< Back", boxX + boxW - 70, 530);
        manageScreenButton(boxX + boxW - 90, 510, 80, 30,
            gameState, "battleMenu", "magic", "main");

        drawSpellMessage(55, 390);   // "Not enough mana!" just above the box
    } else if (gameState.battleMenu === "item") {

        const items = Inventory.list("item");

        for (let i = 0; i < items.length; i++) {
            const itemId = items[i];
            const item = ITEMS[itemId];

            text(
                "> " +
                item.name +
                " (" +
                Inventory.count(itemId) +
                ")",
                75,
                top + i * rowH + 22
            );

            manageScreenButton(
                50,
                top + i * rowH,
                150,
                rowH,
                gameState,
                "battleMenu",
                "item",
                "useItem:" + itemId
            );
        }

        text("< Back", 225, 530);

        manageScreenButton(
            210,
            510,
            80,
            30,
            gameState,
            "battleMenu",
            "item",
            "main"
        );
    } else {
        text("< Back", boxX + boxW - 70, 530);

        for (let i = 0; i < attackMenuOptions.length; i++) {
            manageScreenButton(
                boxX + boxW - 90,
                510,
                80,
                30,
                gameState,
                "battleMenu",
                attackMenuOptions[i].toLowerCase(),
                "main"
            );
        }

        drawSpellMessage(55, boxY - 10);
    }

}

function playerBlock() {
    player.isBlocking = true;
    endPlayerTurn("You brace yourself!");
}