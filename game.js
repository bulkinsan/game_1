const config = {
    type: Phaser.AUTO,
    width: 1280,
    height: 720,
    pixelArt: true,
    backgroundColor: '#000',
    parent: 'game',
    scale: { mode: Phaser.Scale.NONE },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

let player, cursors, bots = [];
let blinkTimer = 0, blinking = false;
let joyGraphics, joyTouchId = null;
let joyDir = { x: 0, y: 0 };
let bg, JOY_R = 80, JOY_TIP_R = 28, stickAlive = true;
let game, joyX, joyY;

function preload() {
    this.load.image('dust', 'img/dust_seamless.png');
    this.load.spritesheet('player', 'img/player.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('bot', 'img/bot.png', { frameWidth: 64, frameHeight: 64 });
}

function create() {
    game = this.game;

    bg = this.add.tileSprite(0, 0, 1280, 720, 'dust').setOrigin(0, 0);

    let ps = (720 / 6) / 64;
    player = this.add.sprite(640, 360, 'player');
    player.setScale(ps);

    this.anims.create({
        key: 'walk',
        frames: this.anims.generateFrameNumbers('player', { start: 0, end: 3 }),
        frameRate: 10,
        repeat: -1
    });
    this.anims.create({
        key: 'bot_walk',
        frames: this.anims.generateFrameNumbers('bot', { start: 0, end: 3 }),
        frameRate: 8,
        repeat: -1
    });

    for (let i = 0; i < 3; i++) {
        let x, y;
        do {
            x = Phaser.Math.Between(100, 1180);
            y = Phaser.Math.Between(100, 620);
        } while (Phaser.Math.Distance.Between(x, y, 640, 360) < 200);
        bots.push({
            s: this.add.sprite(x, y, 'bot').setScale(ps),
            speed: Phaser.Math.Between(70, 110)
        });
    }

    cursors = this.input.keyboard.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D
    });

    joyGraphics = this.add.graphics().setDepth(1000);

    this.input.on('pointerdown', onDown, this);
    this.input.on('pointermove', onMove, this);
    this.input.on('pointerup', onUp, this);

    window.addEventListener('keydown', function(e) {
        if ('wasdWASD'.includes(e.key) && stickAlive) {
            stickAlive = false;
            joyGraphics.clear();
            joyGraphics.destroy();
            joyGraphics = null;
        }
    }, { once: true });

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

function resizeCanvas() {
    let ww = window.innerWidth;
    let wh = window.innerHeight;
    let s = wh / 720;
    let cw = 1280 * s;
    let ch = wh;

    let cv = game.canvas;
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.style.position = 'absolute';
    cv.style.left = ((ww - cw) / 2) + 'px';
    cv.style.top = '0px';

    let visibleW = ww / s;
    let leftEdge = (1280 - visibleW) / 2;
    joyX = leftEdge + visibleW - JOY_R - 10;
    joyY = 720 - JOY_R - 10;
    if (joyGraphics) drawJoy();
}

function onDown(ptr) {
    if (ptr.wasTouch) {
        let el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen().catch(function(){});
    }
    if (stickAlive && hitJoy(ptr.x, ptr.y)) {
        joyTouchId = ptr.id;
        updateJoyVec(ptr.x, ptr.y);
    }
}

function onMove(ptr) {
    if (joyTouchId !== null && ptr.id === joyTouchId) {
        updateJoyVec(ptr.x, ptr.y);
    }
}

function onUp(ptr) {
    if (joyTouchId !== null && ptr.id === joyTouchId) {
        joyTouchId = null;
        joyDir.x = 0; joyDir.y = 0;
        if (stickAlive) drawJoy();
    }
}

function hitJoy(px, py) {
    return Phaser.Math.Distance.Between(px, py, joyX, joyY) < JOY_R + 30;
}

function updateJoyVec(tx, ty) {
    let dx = tx - joyX, dy = ty - joyY;
    let dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > JOY_R) {
        dx = (dx / dist) * JOY_R;
        dy = (dy / dist) * JOY_R;
    }
    joyDir.x = dist > 5 ? dx / JOY_R : 0;
    joyDir.y = dist > 5 ? dy / JOY_R : 0;
    drawJoy(joyX + dx, joyY + dy);
}

function drawJoy(tipX, tipY) {
    if (!joyGraphics) return;
    joyGraphics.clear();
    let active = tipX !== undefined;

    joyGraphics.fillStyle(0xffffff, 0.08);
    joyGraphics.fillCircle(joyX, joyY, JOY_R);
    joyGraphics.lineStyle(2, 0xffffff, 0.15);
    joyGraphics.strokeCircle(joyX, joyY, JOY_R);

    let tx = active ? tipX : joyX;
    let ty = active ? tipY : joyY;
    joyGraphics.fillStyle(0xffffff, 0.3);
    joyGraphics.fillCircle(tx, ty, JOY_TIP_R);
}

function update(time, delta) {
    let dx = 0, dy = 0, moving = false;

    if (cursors.left.isDown) { dx -= 3; moving = true; }
    if (cursors.right.isDown) { dx += 3; moving = true; }
    if (cursors.up.isDown) { dy -= 3; moving = true; }
    if (cursors.down.isDown) { dy += 3; moving = true; }

    if (stickAlive && joyTouchId !== null) {
        if (Math.abs(joyDir.x) > 0.3) { dx += joyDir.x > 0 ? 3 : -3; moving = true; }
        if (Math.abs(joyDir.y) > 0.3) { dy += joyDir.y > 0 ? 3 : -3; moving = true; }
    }

    if (moving) {
        player.play('walk', true);
        blinkTimer = 0; blinking = false;
    } else {
        player.stop();
        blinkTimer += delta;
        if (!blinking && blinkTimer > 3000) {
            blinking = true; blinkTimer = 0;
            player.setFrame(4);
        } else if (blinking && blinkTimer > 150) {
            blinking = false; blinkTimer = 0;
            player.setFrame(0);
        } else if (!blinking) {
            player.setFrame(0);
        }
    }

    player.x += dx;
    player.y += dy;
    player.x = Math.round(player.x / 3) * 3;
    player.y = Math.round(player.y / 3) * 3;

    for (let b of bots) {
        let bdx = player.x - b.s.x;
        let bdy = player.y - b.s.y;
        let dist = Math.sqrt(bdx * bdx + bdy * bdy);
        if (dist > 10) {
            let spd = b.speed * (delta / 1000);
            b.s.x += (bdx / dist) * spd;
            b.s.y += (bdy / dist) * spd;
            b.s.play('bot_walk', true);
        } else {
            b.s.stop();
            b.s.setFrame(0);
        }
    }
}

new Phaser.Game(config);
