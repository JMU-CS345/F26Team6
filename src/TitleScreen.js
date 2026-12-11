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

    // CONTINUE BUTTON (still drawn in code). Greyed out and not clickable until a save exists.
    const contW = btnW;
    const contH = 45;
    const contX = centerX - contW / 2;
    const contY = optY + optH + 25;
    const canContinue = hasSave();

    push();

    fill(canContinue ? 40 : 25);
    rect(contX, contY, contW, contH);

    fill(canContinue ? 255 : 90);
    textAlign(CENTER, CENTER);
    textSize(20);
    text("CONTINUE", centerX, contY + contH / 2);

    pop();

    if (canContinue) {
        manageScreenButton(
            contX,
            contY,
            contW,
            contH,
            gameState,
            "screen",
            "title",
            "continueLoad"
        );
    }
}