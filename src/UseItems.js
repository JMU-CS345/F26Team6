function useItem(itemId) {
    if (!Inventory.remove(itemId)) {
        return false;
    }

    switch (itemId) {

        case "healthPotion":
            heal(player, 50);
            endPlayerTurn("You used a Health Potion and healed 50 HP!");
            return true;

        case "manaPotion":
            restoreMana(30); // adjust to your mana system
            endPlayerTurn("You used a Mana Potion and restored 30 MP!");
            return true;

        case "acidFlask": {

            playSpellAnimation(
                "acidsplash",
                getPlayerCastPoint(),
                getAnimTargetPoints("one"),

                function () {

                    const target =
                        getTargetEnemy();

                    if (target !== null) {
                        damage(target, 100);
                    }

                    endPlayerTurn(
                        "You threw an Acid Flask!"
                    );
                }
            );

            return true;
        
    }

        case "bomb": {
        const target = getTargetEnemy();
        if (target !== null) {
            damage(target, 50);
            endPlayerTurn(
                "You threw a Bomb at " +
                target.name +
                " for 50 damage!"
            );
        }
        return true;
    }

        case "fairyBottle":
    heal(player, 100);
    endPlayerTurn(
        "You used a Fairy in a Bottle and healed 100 HP!"
    );
    return true;

        case "strangeOrb": {
        const target = getTargetEnemy();

        heal(player, 200);

        if (target !== null) {
            damage(target, 100);
        }

        endPlayerTurn(
            "The Strange Orb healed you and blasted an enemy!"
        );

        return true;
    }
}

return false;
}