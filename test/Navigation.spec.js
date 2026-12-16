describe("Navigation, buttons and mage select", () => {
  describe("cycleTarget", () => {
    beforeEach(() => {
      battleEnemies = [makeUnit({ name: "A" }), makeUnit({ name: "B" }), makeUnit({ name: "C" })];
      targetIndex = 0;
    });

    it("moves right and left", () => {
      cycleTarget(1);
      expect(targetIndex).toBe(1);
      cycleTarget(-1);
      expect(targetIndex).toBe(0);
    });

    it("wraps around both ends", () => {
      cycleTarget(-1);
      expect(targetIndex).toBe(2);
      cycleTarget(1);
      expect(targetIndex).toBe(0);
    });

    it("skips dead enemies", () => {
      battleEnemies[1].hp = 0;
      cycleTarget(1);
      expect(targetIndex).toBe(2);
    });

    it("stays put if everyone else is dead", () => {
      battleEnemies[1].hp = 0;
      battleEnemies[2].hp = 0;
      cycleTarget(1);
      expect(targetIndex).toBe(0);
    });

    it("does nothing with no enemies", () => {
      battleEnemies = [];
      cycleTarget(1);
      expect(targetIndex).toBe(0);
    });
  });

  describe("navigateMenu", () => {
    it("UP moves up, DOWN moves down", () => {
      keyCode = UP_ARROW;
      expect(navigateMenu(2, 3)).toBe(1);
      keyCode = DOWN_ARROW;
      expect(navigateMenu(2, 3)).toBe(3);
    });

    it("can't go past the top or bottom", () => {
      keyCode = UP_ARROW;
      expect(navigateMenu(0, 3)).toBe(0);
      keyCode = DOWN_ARROW;
      expect(navigateMenu(3, 3)).toBe(3);
    });

    it("other keys leave the selection alone", () => {
      keyCode = 65;   // "A"
      expect(navigateMenu(1, 3)).toBe(1);
    });
  });

  describe("getEnemyDrawSize", () => {
    it("draws big enemies bigger than small ones", () => {
      expect(getEnemyDrawSize({ size: "big" })).toBe(160);
      expect(getEnemyDrawSize({ size: "small" })).toBe(90);
    });
  });

  describe("manageScreenButton", () => {
    let state;

    beforeEach(() => {
      state = { screen: "title" };
      window._btnClickTimer = -1000;
      window._btnKeyboardActive = false;
      window._btnIndex = 0;
      window._btnList = [];
      window._btnPrev = [];
      window._btnFrame = -1;
      frameCount = 1;
    });

    function clickAt(x, y) {
      mouseIsPressed = true;
      mouseX = x;
      mouseY = y;
    }

    it("a click inside the button changes the screen", () => {
      clickAt(150, 120);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      expect(state.screen).toBe("options");
    });

    it("a click on the button's edge still counts", () => {
      clickAt(100, 150);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      expect(state.screen).toBe("options");
    });

    it("a click outside the button does nothing", () => {
      clickAt(50, 50);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      expect(state.screen).toBe("title");
    });

    it("does nothing when you're not on its screen", () => {
      state.screen = "shop";
      clickAt(150, 120);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      expect(state.screen).toBe("shop");
    });

    it("ignores a second click within 250ms (so one click can't press two buttons)", () => {
      clickAt(150, 120);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      state.screen = "title";
      advanceTime(100);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      expect(state.screen).toBe("title");
      advanceTime(200);
      manageScreenButton(100, 100, 100, 50, state, "screen", "title", "options");
      expect(state.screen).toBe("options");
    });

    it("registers each button drawn this frame for keyboard navigation", () => {
      manageScreenButton(0, 0, 10, 10, state, "screen", "title", "a");
      manageScreenButton(0, 20, 10, 10, state, "screen", "title", "b");
      expect(window._btnList.map(b => b.targetScreen)).toEqual(["a", "b"]);
    });

    describe("keyboard", () => {
      function press(key) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: key }));
      }

      beforeEach(() => {
        // frame 1 draws two buttons, frame 2 makes them the navigable list
        manageScreenButton(0, 0, 10, 10, state, "screen", "title", "options");
        manageScreenButton(0, 20, 10, 10, state, "screen", "title", "mageSelect");
        frameCount = 2;
        manageScreenButton(0, 0, 10, 10, state, "screen", "title", "options");
        manageScreenButton(0, 20, 10, 10, state, "screen", "title", "mageSelect");
      });

      it("first arrow press shows the selector on the first button", () => {
        press("ArrowDown");
        expect(window._btnKeyboardActive).toBe(true);
        expect(window._btnIndex).toBe(0);
      });

      it("arrows move the selector and wrap around", () => {
        press("ArrowDown");
        press("ArrowDown");
        expect(window._btnIndex).toBe(1);
        press("ArrowDown");
        expect(window._btnIndex).toBe(0);
        press("ArrowUp");
        expect(window._btnIndex).toBe(1);
      });

      it("Enter activates the selected button", () => {
        press("ArrowDown");
        press("ArrowDown");
        press("Enter");
        expect(state.screen).toBe("mageSelect");
      });

      it("Enter does nothing before an arrow key turns the selector on", () => {
        press("Enter");
        expect(state.screen).toBe("title");
      });

      it("keys are ignored if no buttons were drawn this frame", () => {
        frameCount = 3;
        press("ArrowDown");
        press("Enter");
        expect(state.screen).toBe("title");
      });
    });
  });

  describe("mage select", () => {
    it("MAGE_CHOICES covers every mage that has stats and spells", () => {
      for (const choice of MAGE_CHOICES) {
        expect(MAGE_BASE_STATS[choice.id]).withContext(choice.id).toBeDefined();
        expect(STARTING_SPELLS[choice.id]).withContext(choice.id).toBeDefined();
      }
    });

    it("cards are laid out left to right without overlapping, centered on screen", () => {
      const rects = MAGE_CHOICES.map((c, i) => mageCardRect(i));
      for (let i = 1; i < rects.length; i++) {
        expect(rects[i].x).toBeGreaterThanOrEqual(rects[i - 1].x + rects[i - 1].w);
      }
      const left = rects[0].x;
      const right = width - (rects[rects.length - 1].x + rects[rects.length - 1].w);
      expect(left).toBeCloseTo(right, 5);
    });

    it("startRunAsMage sets the mage, resets gear and spells, and starts the battle", () => {
      Inventory.add("sword");
      PlayerStats.equip("sword");
      PlayerSpells.learn("Junk");
      shopPurchased.sword = true;

      startRunAsMage("ice");

      expect(PlayerStats.mage).toBe("ice");
      expect(PlayerStats.equipment).toEqual({ weapon: null, shield: null });
      expect(PlayerSpells.known).toEqual(STARTING_SPELLS.ice);
      expect(shopPurchased).toEqual({});
      expect(gameState.screen).toBe("battle");
    });

    it("processMageSelectAction does nothing while on the menu", () => {
      expect(processMageSelectAction()).toBe(false);
      expect(gameState.screen).toBe("title");
    });

    it("processMageSelectAction starts the run for a ready mage", () => {
      mageSelectState.choice = "mind";
      expect(processMageSelectAction()).toBe(true);
      expect(PlayerStats.mage).toBe("mind");
      expect(mageSelectState.choice).toBe("menu");
    });

    it("processMageSelectAction refuses a mage that isn't ready", () => {
      mageSelectState.choice = "earth";
      expect(processMageSelectAction()).toBe(false);
      expect(mageSelectMessage).toBe("That mage isn't ready yet!");
      expect(gameState.screen).toBe("title");
    });
  });
});
