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
let iceMageImg;
let mindMageImg;

const BATTLES_PER_SHOP = 2;

let gameState = {
    screen: "title",
    battleMenu: "main",
    optionsMenu: "main",
    battlesWon: 0
};

function preload() {
    fireMageImg = loadImage("assets/firemage_default.png");
    iceMageImg = loadImage("assets_New/icemage_default_NEW.png");
    mindMageImg = loadImage("assets_New/mindmage_default_NEW.png")
    shopBg = loadImage("assets_NEW/seller_bg.png");
    ratEnemy = loadImage("assets/rat_enemy.png");
    smallSlimeEnemy = loadImage("assets/small_slime_enemy.png");
    mediumSlimeEnemy = loadImage("assets/medium_slime_enemy.png");
    iceCubeEnemy = loadImage("assets/ice_cubes_enemy.png");
    beeSwarmEnemy = loadImage("assets/bee_swarm_enemy.png");
    skeletonEnemy = loadImage("assets/skelly_enemy.png");
    pigEnemy = loadImage("assets/pig_enemy.png");
    blockSlimeEnemy = loadImage("assets/block_slime_enemy.png");
    title = loadImage("assets/magequest-title.png");
    SlimeMound = loadImage("assets/SlimeMound.png");
    MediumSlimeMound = loadImage("assets/MediumSlimeMound.png");
    FinalSlime = loadImage("assets/FinalSlime.png");
    startButton = loadImage("assets/start_button.png");
    optionsButton = loadImage("assets/options_button.png");
    battleSubmenuCursor = loadImage("assets/battle_submenu_cursor.png");
    enemyTargetCursor = loadImage("assets/enemy_target_cursor.png");
    titleBg = loadImage("assets/title_bg.png");
    battleBg = loadImage("assets/prison_bg.png");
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
}

function setup() {
    createCanvas(1000, 600);
    rng = new GameRNG();
    loadItemImages();
    PlayerSpells.reset(getPlayerMage());
    Gold.add(10000); //however much starting gold
}

function getPlayerSprite() {
    if (PlayerStats.mage === "ice") return iceMageImg;
    if (PlayerStats.mage === "mind" && mindMageImg) return mindMageImg;
    return fireMageImg;   // fire, and the fallback
}

function startBattle() {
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
    lastBattleReward = awardFightGold(rng, currentFight);
    currentFight = null;
    battleEnemies = [];

    gameState.battlesWon++;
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

    if (gameState.screen === "title") {
        drawTitleScreen();
    }

    else if (gameState.screen === "battle") {
        if (currentFight === null) startBattle();
        drawBattleScreen();
    }

    else if (gameState.screen === "options") {
        drawOptionsScreen();
    }
    else if (gameState.screen === "difficulty") {
        drawDifficultyScreen();
    }

    else if (gameState.screen === "victory") {
        drawVictoryScreen();
    }

    else if (gameState.screen === "shop") {
        drawShopScreen();
    }
    else if (gameState.screen === "mageSelect") {
        drawMageSelectScreen();
    }
    drawGoldCounter(); //puts gold on screen
}