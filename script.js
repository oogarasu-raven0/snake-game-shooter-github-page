const GRID_SIZE = 20;
const TILE_SIZE = 24;
const GAME_WIDTH = GRID_SIZE * TILE_SIZE;
const GAME_HEIGHT = GRID_SIZE * TILE_SIZE;
let enemies;
let enemyMoveTimer;
let enemyBullets;
let stage = 1;
let enemyMoveDelay = 1200;
let enemyShootTimer;
let enemyShootDelay = 3600;
let score = 0;
let scoreTimer;

let config = {
    type: Phaser.AUTO,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#050510',
    scene: [TitleScene, GameScene, GameOverScene]
};

let game = new Phaser.Game(config);

/* =========================
   タイトル画面
========================= */
function TitleScene() {
    Phaser.Scene.call(this, { key: "TitleScene" });
}
TitleScene.prototype = Object.create(Phaser.Scene.prototype);

TitleScene.prototype.create = function () {

    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 60,
        "NEON SNAKE ASSAULT",
        { fontSize: "28px", color: "#00ffff" }
    ).setOrigin(0.5);

    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2,
        "PRESS ENTER",
        { fontSize: "18px", color: "#ff00ff" }
    ).setOrigin(0.5);

    this.input.keyboard.once("keydown-ENTER", () => {
        this.scene.start("GameScene");
    });

    enemyShootTimer = this.time.now + 2000; // 2秒待つ
};

/* =========================
   ゲーム本体
========================= */
function GameScene() {
    Phaser.Scene.call(this, { key: "GameScene" });
}
GameScene.prototype = Object.create(Phaser.Scene.prototype);

let snake;
let bullets;
let direction;
let nextDirection;
let food;
let moveTimer;
let moveDelay;
let cursors;
let spaceKey;

GameScene.prototype.create = function () {

    drawGrid(this);
    drawWalls(this);

    direction = "RIGHT";
    nextDirection = "RIGHT";
    moveTimer = 0;
    moveDelay = 120;

    bullets = this.add.group();

    initSnake(this);
    spawnFood(this);

    cursors = this.input.keyboard.createCursorKeys();
    spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    enemies = this.add.group();
    enemyBullets = this.add.group();

    enemyMoveTimer = 0;
    enemyShootTimer = 0;

    spawnEnemies(this);

    this.stageText = this.add.text(10, 10, "STAGE " + stage, {
        fontSize: "16px",
        color: "#00ffff"
    });

    score = 0;
    this.scoreText = this.add.text(
        10,
        GAME_HEIGHT - 22,
        "SCORE 0",
        { fontSize: "16px", color: "#00ffcc" }
    );

    // 1秒ごとに+1点
    scoreTimer = this.time.addEvent({
        delay: 1000,
        loop: true,
        callback: () => {
            score += 1;
            if (this.scoreText) {
                this.scoreText.setText("SCORE " + score);
            }
        }
    });
};

GameScene.prototype.update = function (time) {

    if (cursors.left.isDown && direction !== "RIGHT") nextDirection = "LEFT";
    if (cursors.right.isDown && direction !== "LEFT") nextDirection = "RIGHT";
    if (cursors.up.isDown && direction !== "DOWN") nextDirection = "UP";
    if (cursors.down.isDown && direction !== "UP") nextDirection = "DOWN";

    if (Phaser.Input.Keyboard.JustDown(spaceKey)) {
        fireBullet(this);
    }

    updateBullets(this);

    if (time > moveTimer) {
        moveSnake(this);
        moveTimer = time + moveDelay;
    }

    updateEnemies(this, time);
    updateEnemyBullets(this);
    checkBulletEnemyCollision(this);
    checkEnemyBulletCollision(this);
    checkEnemyPlayerCollision(this);
    checkStageClear(this);
};

/* =========================
   ゲームオーバー
========================= */
function GameOverScene() {
    if (scoreTimer) scoreTimer.remove(false);
    Phaser.Scene.call(this, { key: "GameOverScene" });
}
GameOverScene.prototype = Object.create(Phaser.Scene.prototype);

GameOverScene.prototype.create = function () {

    // 半透明ブラック
    this.add.rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        GAME_WIDTH,
        GAME_HEIGHT,
        0x000000,
        0.6
    );

    this.add.text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 30,
        "GAME OVER",
        { fontSize: "32px", color: "#ff0044" }
    ).setOrigin(0.5);

    this.add.text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 + 20,
        "PRESS ENTER",
        { fontSize: "18px", color: "#ffffff" }
    ).setOrigin(0.5);

    this.input.keyboard.once("keydown-ENTER", () => {
        this.scene.stop();                 // GameOverだけ止める
        this.scene.stop("GameScene");      // 古いGameSceneを止める
        this.scene.start("TitleScene");
    });
};

/* =========================
   スネーク処理
========================= */

function initSnake(scene) {
    snake = [];
    for (let i = 5; i > 0; i--) {
        snake.push(createSegment(scene, i, 10));
    }
    snake[0].isHead = true;
    addFace(scene, snake[0]);
}

function createSegment(scene, x, y) {

    let rect = scene.add.rectangle(
        x * TILE_SIZE + TILE_SIZE / 2,
        y * TILE_SIZE + TILE_SIZE / 2,
        TILE_SIZE - 4,
        TILE_SIZE - 4,
        0x00ffff
    );

    rect.setStrokeStyle(2, 0xffffff);

    return { x, y, rect, isHead: false, faceParts: null };
}

function addFace(scene, segment) {

    let cx = segment.rect.x;
    let cy = segment.rect.y;

    segment.faceParts = [
        scene.add.circle(cx - 5, cy - 4, 2, 0x000000),
        scene.add.circle(cx + 5, cy - 4, 2, 0x000000),
        scene.add.arc(cx, cy + 2, 4, 0, 180, false, 0x000000)
    ];
}

function updateFace(segment) {
    if (!segment.faceParts) return;

    let cx = segment.rect.x;
    let cy = segment.rect.y;

    segment.faceParts[0].setPosition(cx - 5, cy - 4);
    segment.faceParts[1].setPosition(cx + 5, cy - 4);
    segment.faceParts[2].setPosition(cx, cy + 2);
}

function removeFace(segment) {
    if (!segment.faceParts) return;
    segment.faceParts.forEach(p => p.destroy());
    segment.faceParts = null;
}

function moveSnake(scene) {

    direction = nextDirection;

    // ① まず現在の頭を取得
    let currentHead = snake[0];

    // ② 次の座標を計算
    let head = {
        x: currentHead.x,
        y: currentHead.y
    };

    if (direction === "LEFT") head.x--;
    if (direction === "RIGHT") head.x++;
    if (direction === "UP") head.y--;
    if (direction === "DOWN") head.y++;

    // ③ 壁判定
    if (
        head.x < 0 || head.x >= GRID_SIZE ||
        head.y < 0 || head.y >= GRID_SIZE
    ) {
        scene.scene.pause();
        scene.scene.launch("GameOverScene");
        return;
    }

    // ④ 敵侵入判定（ここでやる！）
    for (let enemy of enemies.getChildren()) {

        if (
            (enemy.gridX === head.x && enemy.gridY === head.y) ||
            (enemy.nextX === head.x && enemy.nextY === head.y)
        ) {
            scene.scene.pause();
            scene.scene.launch("GameOverScene");
            return;
        }
    }

    // ⑤ 自己衝突
    for (let segment of snake) {
        if (segment.x === head.x && segment.y === head.y) {
            scene.scene.pause();
            scene.scene.launch("GameOverScene");
            return;
        }
    }

    // ⑥ 実際に移動
    snake[0].isHead = false;
    removeFace(snake[0]);

    let newHead = createSegment(scene, head.x, head.y);
    newHead.isHead = true;
    snake.unshift(newHead);
    addFace(scene, newHead);

    if (head.x === food.x && head.y === food.y) {
        spawnFood(scene);
    } else {
        let tail = snake.pop();
        removeFace(tail);
        tail.rect.destroy();
    }

    updateFace(newHead);
}

/* =========================
   弾システム
========================= */

function fireBullet(scene) {

    if (snake.length <= 1) return;

    let head = snake[0];

    let bullet = scene.add.circle(
        head.rect.x,
        head.rect.y,
        5,
        0xff00ff
    );

    bullet.direction = direction;
    bullets.add(bullet);

    let tail = snake.pop();
    removeFace(tail);
    tail.rect.destroy();
}

function updateBullets(scene) {

    bullets.getChildren().forEach(bullet => {

        if (bullet.direction === "LEFT") bullet.x -= 8;
        if (bullet.direction === "RIGHT") bullet.x += 8;
        if (bullet.direction === "UP") bullet.y -= 8;
        if (bullet.direction === "DOWN") bullet.y += 8;

        if (
            bullet.x < 0 || bullet.x > GAME_WIDTH ||
            bullet.y < 0 || bullet.y > GAME_HEIGHT
        ) {
            bullet.destroy();
        }
    });
}

/* =========================
   エサ
========================= */

function spawnFood(scene) {

    if (food && food.rect) food.rect.destroy();

    let x = Phaser.Math.Between(0, GRID_SIZE - 1);
    let y = Phaser.Math.Between(0, GRID_SIZE - 1);

    let rect = scene.add.rectangle(
        x * TILE_SIZE + TILE_SIZE / 2,
        y * TILE_SIZE + TILE_SIZE / 2,
        TILE_SIZE - 6,
        TILE_SIZE - 6,
        0xffff00
    );

    rect.setStrokeStyle(2, 0xff8800);

    food = { x, y, rect };
}

/* =========================
   背景
========================= */

function drawGrid(scene) {
    let g = scene.add.graphics();
    g.lineStyle(1, 0x003344, 0.4);
    for (let i = 0; i <= GRID_SIZE; i++) {
        g.moveTo(i * TILE_SIZE, 0);
        g.lineTo(i * TILE_SIZE, GAME_HEIGHT);
        g.moveTo(0, i * TILE_SIZE);
        g.lineTo(GAME_WIDTH, i * TILE_SIZE);
    }
    g.strokePath();
}

function drawWalls(scene) {
    let border = scene.add.rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        GAME_WIDTH,
        GAME_HEIGHT
    );
    border.setStrokeStyle(6, 0xff00ff);
    border.setFillStyle(0x000000, 0);
}

function updateEnemies(scene, time) {

    if (time < enemyMoveTimer) return;
    enemyMoveTimer = time + enemyMoveDelay;

    let playerHead = snake[0];

    enemies.getChildren().forEach(enemy => {

        let dx = playerHead.x - enemy.x;
        let dy = playerHead.y - enemy.y;

        if (Math.abs(dx) > Math.abs(dy)) {
            enemy.x += dx > 0 ? 1 : -1;
        } else {
            enemy.y += dy > 0 ? 1 : -1;
        }

        enemy.rect.x = enemy.x * TILE_SIZE + TILE_SIZE / 2;
        enemy.rect.y = enemy.y * TILE_SIZE + TILE_SIZE / 2;
    });
}

function checkBulletEnemyCollision(scene) {

    let bulletsArray = bullets.getChildren();
    let enemiesArray = enemies.getChildren();

    for (let i = bulletsArray.length - 1; i >= 0; i--) {

        let bullet = bulletsArray[i];

        for (let j = enemiesArray.length - 1; j >= 0; j--) {

            let enemy = enemiesArray[j];

            if (
                Phaser.Math.Distance.Between(
                    bullet.x, bullet.y,
                    enemy.x, enemy.y
                ) < TILE_SIZE / 2
            ) {

                enemy.hp--;
                bullet.destroy();

                if (enemy.hp <= 0) {

                    const ex = enemy.x;
                    const ey = enemy.y;

                    enemy.destroy();

                    explode(scene, ex, ey);

                    score += 100;
                    if (scene.scoreText) {
                        scene.scoreText.setText("SCORE " + score);
                    }
                }

                break; // 1弾1ヒットで抜ける
            }
        }
    }
}

function checkEnemyPlayerCollision(scene) {
    let head = snake[0];
    if(!head || head.length === 0) {
        scene.scene.pause();
        scene.scene.launch("GameOverScene");
        return;
    }

    enemies.getChildren().forEach(enemy => {
    if (enemy.gridX === head.x && enemy.gridY === head.y) {
            scene.scene.pause();
            scene.scene.launch("GameOverScene");
        }
    });
}

function spawnEnemies(scene) {

    for (let i = 0; i < stage + 1; i++) {

        let x = Phaser.Math.Between(2, GRID_SIZE - 3);
        let y = Phaser.Math.Between(2, GRID_SIZE - 3);

        let enemy = scene.add.rectangle(
            x * TILE_SIZE + TILE_SIZE / 2,
            y * TILE_SIZE + TILE_SIZE / 2,
            TILE_SIZE - 4,
            TILE_SIZE - 4,
            0xff0044
        );

        enemy.setStrokeStyle(2, 0xffffff);

        // グリッド座標を保持
        enemy.gridX = x;
        enemy.gridY = y;

        // HP
        // enemy.hp = 0 + stage;
        enemy.hp = 1;

        enemies.add(enemy);
    }
}

function updateEnemies(scene, time) {

    if (time < enemyMoveTimer) return;
    enemyMoveTimer = time + enemyMoveDelay;

    let playerHead = snake[0];

    enemies.getChildren().forEach(enemy => {

        let dx = playerHead.x - enemy.gridX;
        let dy = playerHead.y - enemy.gridY;

        enemy.nextX = enemy.gridX;
        enemy.nextY = enemy.gridY;

        if (Math.abs(dx) > Math.abs(dy)) {

            if (dx !== 0) enemy.nextX += dx > 0 ? 1 : -1;

        } else if (Math.abs(dy) > Math.abs(dx)) {

            if (dy !== 0) enemy.nextY += dy > 0 ? 1 : -1;

        } else {

            // 同距離ならランダム
            if (Phaser.Math.Between(0, 1) === 0) {
                if (dx !== 0) enemy.nextX += dx > 0 ? 1 : -1;
            } else {
                if (dy !== 0) enemy.nextY += dy > 0 ? 1 : -1;
            }
        }

        scene.tweens.add({
            targets: enemy,
            x: enemy.nextX * TILE_SIZE + TILE_SIZE / 2,
            y: enemy.nextY * TILE_SIZE + TILE_SIZE / 2,
            duration: 150,
            ease: "Power2",
            onComplete: () => {
                enemy.gridX = enemy.nextX;
                enemy.gridY = enemy.nextY;
            }
        });
    });

    if (time > enemyShootTimer) {
        enemyShootTimer = time + enemyShootDelay;
        enemyShoot(scene);
    }
}

function enemyShoot(scene) {

    enemies.getChildren().forEach(enemy => {

        let head = snake[0];

        let bullet = scene.add.circle(
            enemy.x,
            enemy.y,
            4,
            0xffaa00
        );

        let angle = Phaser.Math.Angle.Between(
            enemy.x,
            enemy.y,
            head.rect.x,
            head.rect.y
        );

        bullet.vx = Math.cos(angle) * 4;
        bullet.vy = Math.sin(angle) * 4;

        enemyBullets.add(bullet);
    });
}

function updateEnemyBullets(scene) {

    enemyBullets.getChildren().forEach(bullet => {

        bullet.x += bullet.vx;
        bullet.y += bullet.vy;

        if (
            bullet.x < 0 || bullet.x > GAME_WIDTH ||
            bullet.y < 0 || bullet.y > GAME_HEIGHT
        ) {
            bullet.destroy();
        }
    });
}

function checkEnemyBulletCollision(scene) {

    enemyBullets.getChildren().forEach(bullet => {

        snake.forEach(segment => {

            if (
                Phaser.Math.Distance.Between(
                    bullet.x, bullet.y,
                    segment.rect.x, segment.rect.y
                ) < TILE_SIZE / 2
            ) {

                bullet.destroy();

                let tail = snake.pop();
                if (tail) {
                    removeFace(tail);
                    tail.rect.destroy();
                }

                if (snake.length <= 0) {
                    scene.scene.pause();
                    scene.scene.launch("GameOverScene");
                }
            }
        });
    });
}

function explode(scene, x, y) {

    for (let i = 0; i < 12; i++) {

        let p = scene.add.circle(x, y, 3, 0xffffff);

        let angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        let speed = Phaser.Math.Between(80, 160);

        scene.tweens.add({
            targets: p,
            x: x + Math.cos(angle) * speed,
            y: y + Math.sin(angle) * speed,
            alpha: 0,
            duration: 300,
            onComplete: () => p.destroy()
        });
    }
}

function checkStageClear(scene) {

    if (enemies.getChildren().length === 0) {

        stage++;

        scene.stageText.setText("STAGE " + stage);

        enemyMoveDelay = Math.max(120, enemyMoveDelay - 20);
        enemyShootDelay = Math.max(500, enemyShootDelay - 100);

        spawnEnemies(scene);
    }
}