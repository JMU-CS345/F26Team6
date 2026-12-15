// How far the battle UI (attack menu, player HP bar, player mana bar) is moved down.
// Declared once here; health.js and mana.js use it too. Don't declare it again elsewhere.
const UI_SHIFT_Y = 30;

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

    // the one big box, always drawn
 
    // --- box art ---
    const showMain = gameState.battleMenu === "main";
    let boxX = 50, boxY, boxW, boxH;
    if (showMain) {
        boxW = 170;
        boxH = boxW * battleSubmenu.height / battleSubmenu.width;
        boxY = 552 + UI_SHIFT_Y - boxH;          // bottom edge stays at 552 (+ shift)
        image(battleSubmenu, boxX, boxY, boxW, boxH);
    } else {
        boxW = 330;
        boxH = boxW * battleSubmenuExpanded.height / battleSubmenuExpanded.width;
        boxY = 552 + UI_SHIFT_Y - boxH;
        image(battleSubmenuExpanded, boxX, boxY, boxW, boxH);
    }
    fill(255);

    const top = boxY + 14;                       // first row, just inside the border
    const rowH = showMain ? (boxH - 28) / 4 : 36;

    // list rows: the selector arrow draws just left of listX, the text starts a bit after it
    const listX = 96;
    const listW = 190;
    const textX = 100;

    // "< Back" button position (shared by every submenu)
    const backTextY = 530 + UI_SHIFT_Y;
    const backBtnY = 510 + UI_SHIFT_Y;

    if (gameState.battleMenu === "main") {
        // labels are part of the art now, so only the click zones remain
        for (let i = 0; i < attackMenuOptions.length; i++) {
            manageScreenButton(boxX, top + i * rowH, boxW, rowH,
                gameState, "battleMenu", "main",
                attackMenuOptions[i].toLowerCase());
        }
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
        text("< Back", boxX + boxW - 70, backTextY);
        manageScreenButton(boxX + boxW - 90, backBtnY, 80, 30,
            gameState, "battleMenu", "magic", "main");

        drawSpellMessage(55, boxY - 10);   // "Not enough mana!" just above the box
    } else if (gameState.battleMenu === "item") {

    const items = Inventory.list("item");

    for (let i = 0; i < items.length; i++) {

        const itemId = items[i];
        const item = ITEMS[itemId];

        const rowY = top + i * rowH;

        text(
            item.name +
            " (" +
            Inventory.count(itemId) +
            ")",
            textX,
            rowY + 2
        );

        manageScreenButton(
            listX,
            rowY,
            listW,
            rowH,
            gameState,
            "battleMenu",
            "item",
            "useItem:" + itemId
        );
    }

    text("< Back", boxX + boxW - 70, backTextY);

manageScreenButton(boxX + boxW - 90, backBtnY, 80, 30,
    gameState, "battleMenu", "item", "main");
} else {
    text("< Back", boxX + boxW - 70, backTextY);

    for (let i = 0; i < attackMenuOptions.length; i++) {
        manageScreenButton(boxX + boxW - 90, backBtnY, 80, 30,
            gameState, "battleMenu",
            attackMenuOptions[i].toLowerCase(), "main");
    }

    drawSpellMessage(55, boxY - 10);
}
    
}

function playerBlock() {
    player.isBlocking = true;
    endPlayerTurn("You brace yourself!");
}