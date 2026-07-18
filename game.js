const config = {
    type: Phaser.AUTO,
    width: 1280,
    height: 720,
    pixelArt: true,
    backgroundColor: '#000',
    parent: 'game',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

let player, cursors, bots = [];
let blinkTimer = 0, blinking = false;
let joyGraphics, joyBase, joyTip;
let joyActive = false, joyDir = { x: 0, y: 0 };

const PLAYER_SCALE = (720 / 6) / 64;

function preload() {
    this.load.image('dust', 'img/dust_seamless.png');
    this.load.spritesheet('player', 'img/player.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('bot', 'img/bot.png', { frameWidth: 64, frameHeight: 64 });
}

function create() {
    this.add.tileSprite(0, 0, 1280, 720, 'dust').setOrigin(0, 0);

    player = this.add.sprite(640, 360, 'player');
    player.setScale(PLAYER_SCALE);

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

    cursors = this.input.keyboard.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D
    });

    joyGraphics = this.add.graphics().setDepth(10);

    this.input.on('pointerdown', onDown, this);
    this.input.on('pointermove', onMove, this);
    this.input.on('pointerup', onUp, this);

    for (let i = 0; i < 3; i++) {
        let x, y;
        do {
            x = Phaser.Math.Between(100, 1180);
            y = Phaser.Math.Between(100, 620);
        } while (Phaser.Math.Distance.Between(x, y, 640, 360) < 200);
        bots.push({
            s: this.add.sprite(x, y, 'bot').setScale(PLAYER_SCALE),
            speed: Phaser.Math.Between(70, 110)
        });
    }
}

function onDown(ptr) {
    if (ptr.x < 640) {
        joyActive = true;
        joyDir.x = 0;
        joyDir.y = 0;
        joyBase = { x: ptr.x, y: ptr.y };
        joyTip = { x: ptr.x, y: ptr.y };
        drawJoy.call(this);
    }
}

function onMove(ptr) {
    if (joyActive) {
        let dx = ptr.x - joyBase.x;
        let dy = ptr.y - joyBase.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        let maxD = 60;
        if (dist > maxD) {
            dx = (dx / dist) * maxD;
            dy = (dy / dist) * maxD;
        }
        joyTip.x = joyBase.x + dx;
        joyTip.y = joyBase.y + dy;
        joyDir.x = dist > 5 ? dx / maxD : 0;
        joyDir.y = dist > 5 ? dy / maxD : 0;
        drawJoy.call(this);
    }
}

function onUp() {
    joyActive = false;
    joyDir.x = 0;
    joyDir.y = 0;
    joyGraphics.clear();
}

function drawJoy() {
    joyGraphics.clear();
    joyGraphics.fillStyle(0xffffff, 0.12);
    joyGraphics.fillCircle(joyBase.x, joyBase.y, 50);
    joyGraphics.lineStyle(2, 0xffffff, 0.25);
    joyGraphics.strokeCircle(joyBase.x, joyBase.y, 50);
    joyGraphics.fillStyle(0xffffff, 0.35);
    joyGraphics.fillCircle(joyTip.x, joyTip.y, 18);
}

function update(time, delta) {
    let dx = 0, dy = 0, moving = false;

    if (cursors.left.isDown) { dx -= 3; moving = true; }
    if (cursors.right.isDown) { dx += 3; moving = true; }
    if (cursors.up.isDown) { dy -= 3; moving = true; }
    if (cursors.down.isDown) { dy += 3; moving = true; }

    if (joyActive) {
        let jx = Math.abs(joyDir.x) > 0.3 ? (joyDir.x > 0 ? 3 : -3) : 0;
        let jy = Math.abs(joyDir.y) > 0.3 ? (joyDir.y > 0 ? 3 : -3) : 0;
        dx += jx;
        dy += jy;
        if (jx !== 0 || jy !== 0) moving = true;
    }

    if (moving) {
        player.play('walk', true);
        blinkTimer = 0;
        blinking = false;
    } else {
        player.stop();
        blinkTimer += delta;
        if (!blinking && blinkTimer > 3000) {
            blinking = true;
            blinkTimer = 0;
            player.setFrame(4);
        } else if (blinking && blinkTimer > 150) {
            blinking = false;
            blinkTimer = 0;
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
