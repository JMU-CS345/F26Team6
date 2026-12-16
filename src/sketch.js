let fireMageImg;
let startButton;
let optionsButton;
let battleSubmenuCursor;
let shopBg;
let titleBg;
let title;
let rng;
let currentFight = null;
let battleEnemies = [];
let lastBattleReward = 0;
let enemyTargetCursor;
let enemyImages = {};
let ratEnemy;
let smallSlimeEnemy;
let mediumSlimeEnemy;
let iceCubeEnemy;
let beeSwarmEnemy;
let skeletonEnemy;
let pigEnemy;
let blockSlimeEnemy;
let SlimeMound;
let MediumSlimeMound;
let FinalSlime;
let battleBg;
let acidFlaskImage;
let weaponImages = {};
let iceMageImg;
let mindMageImg;
let battleSubmenu;
let battleSubmenuExpanded;
let jabName;
let kickName;
let guardName;
let fireballName;
let blizzardName;
let confusionName;
let hpInfobar;
let lvlInfobar;
let magInfobar;
let ultInfobar;
let rewardBg;
let rewardBgWithText;
let reward2Coins;
let reward5Coins;
let reward8Coins;
let reward12Coins;
let goldSprite;
let cathedralbg;

const BATTLES_PER_SHOP = 2;

let gameState = {
    screen: "title",
    battleMenu: "main",
    optionsMenu: "main",
    battlesWon: 0
};

function preload() {
    cathedralbg = loadImage("assets_NEW/cathedral_bg.png")
    fireMageImg = loadImage("assets/firemage_default.png");
    goldSprite = loadImage("assets_NEW/reward_12_coins.png")
    iceMageImg = loadImage("assets_NEW/icemage_default_NEW.png");
    mindMageImg = loadImage("assets_NEW/mindmage_default_NEW.png");
    shopBg = loadImage("assets_NEW/seller_bg.png");
    ratEnemy = loadImage("assets_NEW/rat_enemy_NEW.png");
    smallSlimeEnemy = loadImage("assets_NEW/small_slime_enemy_NEW.png");
    mediumSlimeEnemy = loadImage("assets_NEW/medium_slime_enemy_NEW.png");
    iceCubeEnemy = loadImage("assets_NEW/ice_cubes_enemy_NEW.png");
    beeSwarmEnemy = loadImage("assets_NEW/bee_swarm_enemy_NEW.png");
    skeletonEnemy = loadImage("assets_NEW/skelly_enemy_NEW.png");
    pigEnemy = loadImage("assets_NEW/pig_enemy_NEW.png");
    blockSlimeEnemy = loadImage("assets_NEW/block_slime_enemy_NEW.png");
    title = loadImage("assets_NEW/magequest-title_NEW.png");
    SlimeMound = loadImage("assets_NEW/slime_mound_boss.png");
    MediumSlimeMound = loadImage("assets_NEW/slime_mound_boss.png");
    FinalSlime = loadImage("assets_NEW/slime_mound_boss.png");
    acidFlaskImage = loadImage("assets_NEW/acidFlask.png");

weaponImages = {
    sword: loadImage("assets_NEW/sword.png"),
    axe: loadImage("assets_NEW/axe.png"),
    hammer: loadImage("assets_NEW/hammer.png"),
    scythe: loadImage("assets_NEW/scythe.png"),
    boomerang: loadImage("assets_NEW/boomerang.png"),
    ballAndChain: loadImage("assets_NEW/ballAndChain.png")
};
    startButton = loadImage("assets_NEW/start_button_NEW.png");
    optionsButton = loadImage("assets_NEW/options_button_NEW.png");
    battleSubmenuCursor = loadImage("assets_NEW/battle_submenu_cursor_NEW.png");
    enemyTargetCursor = loadImage("assets_NEW/enemy_target_cursor_NEW.png");
    titleBg = loadImage("assets_NEW/title_bg_NEW.png");
    battleBg = loadImage("assets_NEW/prison_bg_NEW.png");

    battleSubmenu = loadImage("assets_NEW/battle_submenu_NEW.png");
    battleSubmenuExpanded = loadImage("assets_NEW/battle_submenu_expanded_NEW.png");

    jabName = loadImage("assets_NEW/jab_attack_name_NEW.png");
    kickName = loadImage("assets_NEW/kick_attack_name_NEW.png");
    guardName = loadImage("assets_NEW/guard_def_name_NEW.png");
    fireballName = loadImage("assets_NEW/fireball_mag_name_NEW.png");
    blizzardName = loadImage("assets_NEW/blizzard_mag_name_NEW.png");
    confusionName = loadImage("assets_NEW/confusion_mag_name_NEW.png");

    hpInfobar = loadImage("assets_NEW/hp_infobar_NEW.png");
    lvlInfobar = loadImage("assets_NEW/lvl_infobar_NEW.png");
    magInfobar = loadImage("assets_NEW/mag_infobar_NEW.png");
    ultInfobar = loadImage("assets_NEW/ult_infobar_NEW.png");

    rewardBg = loadImage("assets_NEW/reward_bg.png");
    rewardBgWithText = loadImage("assets_NEW/reward_bg_with_text.png");
    reward2Coins = loadImage("assets_NEW/reward_2_coins.png");
    reward5Coins = loadImage("assets_NEW/reward_5_coins.png");
    reward8Coins = loadImage("assets_NEW/reward_8_coins.png");
    reward12Coins = loadImage("assets_NEW/reward_12_coins.png");

    enemyImages = {
        "rat": ratEnemy,
        "slime": smallSlimeEnemy,
        "medium-slime": mediumSlimeEnemy,
        "ice-cube": iceCubeEnemy,
        "bee-swarm": beeSwarmEnemy,
        "skeleton": skeletonEnemy,
        "pig": pigEnemy,
        "block-slime": blockSlimeEnemy,
        "slime-boss-mound": SlimeMound,
        "slime-boss-medium": MediumSlimeMound,
        "slime-boss-small": FinalSlime,
    };

    loadDeathBossImages();   // adds "death-boss" to enemyImages + the scythe image (must come after the object above)
}

function setup() {
    createCanvas(1000, 600);
    rng = new GameRNG();
    loadItemImages();
    PlayerSpells.reset(getPlayerMage());
    Gold.add(1000); //however much starting gold
}

function getPlayerSprite() {
    if (PlayerStats.mage === "ice") return iceMageImg;
    if (PlayerStats.mage === "mind" && mindMageImg) return mindMageImg;
    return fireMageImg;   // fire, and the fallback
}

function startBattle() {
    gameState.bossShopPending = false;   // a real fight is starting, so the special shop is over
    currentFight = generateFightForNumber(rng, gameState.battlesWon + 1);
    battleEnemies = createEnemiesForAnyFight(currentFight);
    gameState.battleMenu = "main";

    resetBattleMana();
    player.statuses = [];
    for (let i = 0; i < battleEnemies.length; i++) {
        battleEnemies[i].statuses = [];
    }
    startBattleRounds(battleEnemies, rng);
}

function endBattle() {
    const wasSlimeBoss = currentFight !== null && currentFight.fightType === "slimeMound";
    lastBattleReward = awardFightGold(rng, currentFight);
    currentFight = null;
    battleEnemies = [];

    gameState.battlesWon++;
    if (wasSlimeBoss) {
        gameState.bossShopPending = true;    // special shop (shows Save)
        gameState.bossShopRedirect = true;   // one-shot: send the next battle to the shop instead
        gameState.bossesDefeated = (gameState.bossesDefeated || []).concat("slimeMound");
    }
    gameState.screen = "victory";
}

function keyPressed() {
    // Left / Right arrows change which enemy you're targeting (only on your turn)
    if (gameState.screen === "battle" && isPlayerTurn()) {
        if (keyCode === LEFT_ARROW) cycleTarget(-1);
        if (keyCode === RIGHT_ARROW) cycleTarget(1);
    }

    if (key === "1") playSpellAnimation("mindblast", getPlayerCastPoint(), getAnimTargetPoints("one"), null);
    if (key === "2") playSpellAnimation("syphon", getPlayerCastPoint(), getAnimTargetPoints("all"), null);
    if (key === "3") playSpellAnimation("weakblast", getPlayerCastPoint(), getAnimTargetPoints("all"), null);
    if (key === "4") playSpellAnimation("powerofthemind", getPlayerCastPoint(), getAnimTargetPoints("all"), null);
    if (key === "5") playSpellAnimation("imagery", getPlayerCastPoint(), getAnimTargetPoints("all"), null);
    if (key === "6") playSpellAnimation("disrupt", getPlayerCastPoint(), getAnimTargetPoints("all"), null);
    if (key === "7") playSpellAnimation("quickattack", getPlayerCastPoint(), getAnimTargetPoints("all"), null);
    if (key === "8") playSpellAnimation("mind", getPlayerCastPoint(), getAnimTargetPoints("all"), null);

}

function draw() {

    // after a boss kill, the next stop is the special shop (one-shot: the shop turns this off)
    if (gameState.bossShopRedirect && gameState.screen === "battle") {
        gameState.screen = "shop";
    }

    if (gameState.screen === "title") {
        drawTitleScreen();
    }

    else if (gameState.screen === "battle") {
        if (currentFight === null) startBattle();
        drawBattleScreen();
        drawGoldCounter(); //puts gold on screen
    }

    else if (gameState.screen === "options") {
        drawOptionsScreen();
    }
    else if (gameState.screen === "continueLoad") {
        loadGame();
    }

    else if (gameState.screen === "victory") {
        drawVictoryScreen();
    }

    else if (gameState.screen === "shop") {
        drawShopScreen();
        drawGoldCounter(); //puts gold on screen
    }
    else if (gameState.screen === "mageSelect") {
        drawMageSelectScreen();
    }
    drawGoldCounter(); //puts gold on screen
}
