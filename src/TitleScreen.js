function drawTitleScreen() {

    image(titleBg, 0, 0, width, height);

    // TITLE: the image is a square with the logo in the middle, so keep it square
    const titleSize = 450;
    image(title, 175, -100, titleSize, titleSize);

    // All three buttons share the same center line (x = 400, same as before)
    const centerX = 400;
    const btnW = 240;

    // START BUTTON
    const startH = btnW * startButton.height / startButton.width;
    const startX = centerX - btnW / 2;
    const startY = 220;
    image(startButton, startX, startY, btnW, startH);

    manageScreenButton(
        startX,
        startY,
        btnW,
        startH,
        gameState,
        "screen",
        "title",
        "mageSelect"
    );

    // OPTIONS BUTTON
    const optH = btnW * optionsButton.height / optionsButton.width;
    const optX = centerX - btnW / 2;
    const optY = startY + startH + 25;
    image(optionsButton, optX, optY, btnW, optH);

    manageScreenButton(
        optX,
        optY,
        btnW,
        optH,
        gameState,
        "screen",
        "title",
        "options"
    );

    // DIFFICULTY BUTTON (still drawn in code)
    const diffW = btnW;
    const diffH = 45;
    const diffX = centerX - diffW / 2;
    const diffY = optY + optH + 25;

    if (gameState.selectedTitle === 2) {
        drawKeyboardHighlight(
            diffX,
            diffY,
            diffW,
            diffH
        );
    }

    push();

    fill(40);
    rect(diffX, diffY, diffW, diffH);

    fill(255);
    textAlign(CENTER, CENTER);
    textSize(20);
    text("DIFFICULTY", centerX, diffY + diffH / 2);

    pop();

    manageScreenButton(
        diffX,
        diffY,
        diffW,
        diffH,
        gameState,
        "screen",
        "title",
        "difficulty"
    );
}