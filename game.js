const config = {
    type: Phaser.CANVAS,
    width: 1280,
    height: 720,
    pixelArt: true,
    backgroundColor: '#000',
    parent: 'game',
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

let player, cursors, bots = [];
let blinkTimer = 0;
let blinking = false;

function preload() {
    this.load.image('dust', 'img/dust.png');
    this.load.spritesheet('player', 'img/player.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('bot', 'img/bot.png', { frameWidth: 64, frameHeight: 64 });
}

function create() {
    this.add.tileSprite(0, 0, 1280, 720, 'dust').setOrigin(0, 0);

    player = this.add.sprite(640, 360, 'player');
    player.setScale(2);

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

    for (let i = 0; i < 3; i++) {
        let x, y;
        do {
            x = Phaser.Math.Between(100, 1180);
            y = Phaser.Math.Between(100, 620);
        } while (Phaser.Math.Distance.Between(x, y, 640, 360) < 200);

        bots.push({
            sprite: this.add.sprite(x, y, 'bot').setScale(2),
            speed: Phaser.Math.Between(70, 110)
        });
    }
}

function update(time, delta) {
    let dx = 0, dy = 0, moving = false;
    if (cursors.left.isDown) { dx -= 3; moving = true; }
    if (cursors.right.isDown) { dx += 3; moving = true; }
    if (cursors.up.isDown) { dy -= 3; moving = true; }
    if (cursors.down.isDown) { dy += 3; moving = true; }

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

    for (let bot of bots) {
        let bdx = player.x - bot.sprite.x;
        let bdy = player.y - bot.sprite.y;
        let dist = Math.sqrt(bdx * bdx + bdy * bdy);

        if (dist > 10) {
            let speed = bot.speed * (delta / 1000);
            bot.sprite.x += (bdx / dist) * speed;
            bot.sprite.y += (bdy / dist) * speed;
            bot.sprite.play('bot_walk', true);
        } else {
            bot.sprite.stop();
            bot.sprite.setFrame(0);
        }
    }
}

new Phaser.Game(config);
