const WIDTH = 1280;
const HEIGHT = 720;
const JOYSTICK = { x: 1120, y: 596, radius: 76 };
const ATTACK_BUTTON = { x: 935, y: 596, radius: 52 };
const PICKUP_BUTTON = { x: 935, y: 481, width: 202, height: 66 };
const GRAB_BUTTON = { ...PICKUP_BUTTON, x: 715 };
const GRAB_MS = 1420;
const PICKUP_MS = 900;
const WAVE_BREAK_MS = 5000;
const MAX_BOTS = 6;
const WORM_ENCOUNTER = { ...WORM_ANIMATIONS.wave, surface: 5000 };
const WORM_ENCOUNTER_MS = WORM_ENCOUNTER.burrow + WORM_ENCOUNTER.rise + WORM_ENCOUNTER.surface + WORM_ENCOUNTER.dive;
const SPAWNS = [
    [310, 206], [950, 216], [120, 420], [740, 590],
    [630, 133], [315, 590], [1160, 360], [860, 425],
    [110, 150], [510, 480], [1150, 120], [520, 285]
];

const BODY_LENGTH = 72;
const CANNON_RANGE = BODY_LENGTH * 10;
const BLAST_RADIUS = BODY_LENGTH * 1.5;
const RANGED_MODULES = new Set(['blaster', 'cannon']);
const MODULES = {
    unarmed: { name: 'Без руки', color: 0xb9c3cf, duration: 410, range: 78, angle: 0.68, dash: 0 },
    blaster: { name: 'Бластер', color: 0xb782ff, duration: 480, dash: 0 },
    cannon: { name: 'Пушка', color: 0xff7458, duration: 760, dash: 0 },
    blade: { name: 'Клинок', color: 0xb9eeff, duration: 440, range: 112, angle: 1.12, dash: 0 },
    claw: { name: 'Клешня', color: 0xffc45b, duration: 360, range: 128, angle: 1.12, dash: 0 },
    drill: { name: 'Бур', color: 0x67dec3, duration: 300, range: 146, angle: 0.34, dash: 85 }
};

const KICK_DISTANCE = 72;
const KICK_TIME = 210;
const BOT_ATTACKS = {
    blaster: { duration: 1050, start: 310, dash: 0 },
    cannon: { duration: 1500, start: CANNON_RANGE, dash: 0 },
    blade: { duration: 980, start: 82, range: 110, arc: 0.96, dash: 0 },
    kick: { duration: 840, start: 63, range: 78, arc: 0.68, dash: 0 },
    claw: { duration: 1100, start: 92, range: 116, arc: 1.05, dash: 0 },
    drill: { duration: 960, start: 132, range: 112, arc: 0.36, dash: 42 }
};

class Arena extends Phaser.Scene {
    init(data) {
        this.loadout = data?.build ?? this.loadout ?? DEFAULT_BUILD;
    }
    preload() {
        this.load.image('dust', 'img/dust-desert.png');
        this.load.image('player', 'img/player.png');
        this.load.image('worm-head', 'img/worm-head.png');
    }

    create() {
        this.add.tileSprite(0, 0, WIDTH, HEIGHT, 'dust').setOrigin(0);
        this.partsAtlas = buildPlayerParts(this.textures.get('player').getSourceImage());
        this.playerParts = configureParts(this.partsAtlas, this.loadout);
        this.pose = this.textures.createCanvas('pose', PLAYER_SIZE, PLAYER_SIZE);
        this.player = this.add.image(640, 360, 'pose').setScale(2 / 3).setDepth(2);
        const wormTexture = this.textures.createCanvas('worm-pose', WORM_CANVAS.width, WORM_CANVAS.height);
        this.worm = {
            texture: wormTexture,
            sprite: this.add.image(0, 0, wormTexture.key)
                .setOrigin(WORM_CANVAS.x / WORM_CANVAS.width, WORM_CANVAS.y / WORM_CANVAS.height)
                .setDepth(1.5).setVisible(false),
            head: this.textures.get('worm-head').getSourceImage(),
            nextAt: Phaser.Math.Between(1000, 10000),
            startedAt: null,
            target: null,
            heading: 0,
            facing: 1
        };
        this.stride = 0;
        this.motion = 0;
        this.facing = -1;
        this.bots = [];
        this.armor = {
            claw: buildBotParts(this.partsAtlas, 'claw'),
            drill: buildBotParts(this.partsAtlas, 'drill')
        };
        this.wave = 0;
        this.module = this.loadout.arm;
        this.angle = -Math.PI / 2;
        this.attack = null;
        this.install = null;
        this.parts = [];
        this.shots = [];
        this.blasts = [];
        this.effects = this.add.graphics().setDepth(4);
        for (const model of ['blade', 'claw', 'drill', 'blaster', 'cannon']) {
            const texture = this.textures.createCanvas('drop-' + model, 100, 64);
            drawToolHead(texture.context, model, 10, 32, 0, 0, 0);
            texture.refresh();
        }
        this.stats = buildStats(this.loadout);
        this.health = this.stats.armor;
        this.choices = null;
        this.hurtUntil = 0;
        this.knockback = null;
        this.outcome = '';
        this.elapsed = 0;
        this.startWave();
        this.joyPointer = null;
        this.joy = new Phaser.Math.Vector2();
        this.arm = this.add.graphics().setDepth(2.5);
        this.controls = this.add.graphics().setDepth(5);
        this.hud = this.add.text(22, 18, '', {
            fontFamily: 'Arial', fontSize: '24px', color: '#ffffff', backgroundColor: '#18242d', padding: { x: 12, y: 8 }
        }).setDepth(5);
        this.helpText = this.add.text(22, 67, 'WASD — движение  ·  Пробел — удар  ·  E — подобрать  ·  R — оторвать  ·  Esc / P — пауза', {
            fontFamily: 'Arial', fontSize: '19px', color: '#ffffff', backgroundColor: '#18242d', padding: { x: 10, y: 5 }
        }).setDepth(5);
        this.message = this.add.text(WIDTH / 2, HEIGHT / 2, '', {
            fontFamily: 'Arial', fontSize: '30px', color: '#ffffff', align: 'center',
            backgroundColor: '#18242d', padding: { x: 18, y: 12 }
        }).setOrigin(0.5).setDepth(6);
        this.message.setVisible(false);
        this.attackLabel = this.add.text(ATTACK_BUTTON.x, ATTACK_BUTTON.y, 'УДАР', {
            fontFamily: 'Arial', fontSize: '21px', color: '#ffffff'
        }).setOrigin(0.5).setDepth(6);

        this.pickupLabel = this.add.text(PICKUP_BUTTON.x, PICKUP_BUTTON.y, '', {
            fontFamily: 'Arial', fontSize: '19px', fontStyle: 'bold', color: '#ffffff', align: 'center'
        }).setOrigin(0.5).setDepth(6).setVisible(false);
        this.grabLabel = this.add.text(GRAB_BUTTON.x, GRAB_BUTTON.y, '', {
            fontFamily: 'Arial', fontSize: '19px', fontStyle: 'bold', color: '#ffffff', align: 'center'
        }).setOrigin(0.5).setDepth(6).setVisible(false);
        this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE,E,R,ENTER');
        this.choiceKeys = this.input.keyboard.addKeys('ONE,TWO,THREE');
        this.input.on('pointerdown', this.pointerDown, this);
        this.input.on('pointermove', this.pointerMove, this);
        this.input.on('pointerup', this.releasePointer, this);
        this.input.on('pointerupoutside', this.releasePointer, this);
        this.game.events.on(Phaser.Core.Events.BLUR, this.resetJoystick, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.game.events.off(Phaser.Core.Events.BLUR, this.resetJoystick, this);
            this.textures.remove('pose');
            this.textures.remove(this.worm.texture.key);
            for (const model of ['blade', 'claw', 'drill', 'blaster', 'cannon']) this.textures.remove('drop-' + model);
            for (const bot of this.bots) this.textures.remove(bot.texture.key);
        });
        FrontMenu.attach(this);
    }

    startWave() {
        this.wave++;
        this.shots.length = 0;
        this.blasts.length = 0;
        this.nextWaveAt = 0;
        for (const part of this.parts) part.image.destroy();
        this.parts = [];

        const count = Math.min(MAX_BOTS, this.wave + 1);
        const positions = SPAWNS.filter(([x, y]) => Math.hypot(x - this.player.x, y - this.player.y) >= 300);
        if (this.wave > 1) Phaser.Utils.Array.Shuffle(positions);

        // Reuse each slot's canvas and sprite across waves.
        for (let i = 0; i < count; i++) {
            if (!this.bots[i]) {
                const texture = this.textures.createCanvas('bot-' + i, PLAYER_SIZE, PLAYER_SIZE);
                const sprite = this.add.image(0, 0, texture.key).setScale(2 / 3).setDepth(1);
                this.bots.push({ texture, sprite });
            }
            const [x, y] = positions[i];
            const roster = this.wave === 1 ? ['claw', 'blaster'] : ['blaster', 'cannon', 'claw', 'drill'];
            const module = roster[(i + Math.max(0, this.wave - 2)) % roster.length];
            const body = module === 'cannon' || module === 'claw' ? 'claw' : 'drill';
            const speed = (module === 'claw' ? 69 : 91) + Math.min(40, 4 * (this.wave - 1));
            Object.assign(this.bots[i], {
                x, y, module, speed, alive: true, armor: this.armor[body], health: 100, grabTime: 0, flashUntil: 0,
                angle: Math.atan2(this.player.y - y, this.player.x - x),
                facing: this.player.x < x ? -1 : 1,
                stride: 0, motion: 0, attackTime: 0, readyAt: 0
            });
        }
    }

    updateWave() {
        if (this.health === 0) {
            this.outcome = 'Автоматон выведен из строя · Волна ' + this.wave;
            this.message.setVisible(true).setText(this.outcome + '\nEnter или касание — заново');
        } else if (this.nextWaveAt) {
            if (!this.install && this.elapsed >= this.nextWaveAt) {
                this.resetJoystick();
                this.attack = null;
                this.setHudVisible(false);
                this.choices = showUpgrades(this);
            }
        } else if (this.bots.every(bot => !bot.alive)) {
            this.nextWaveAt = this.elapsed + WAVE_BREAK_MS;
        }
    }

    setHudVisible(visible) {
        this.hud.setVisible(visible);
        this.helpText.setVisible(visible);
        this.controls.setVisible(visible);
        this.attackLabel.setVisible(visible);
        this.pickupLabel.setVisible(false);
        this.grabLabel.setVisible(false);
    }

    chooseUpgrade(index) {
        if (!this.choices || !this.choices.cards[index]) return;
        const { cards, panel } = this.choices;
        this.choices = null;
        panel.destroy();
        this.setHudVisible(true);
        const upgrade = cards[index];
        this.stats[upgrade.key] += upgrade.amount;
        if (upgrade.key === 'armor') this.health = Math.min(this.stats.armor, this.health + 2);
        this.startWave();
        this.draw();
    }

    pointerDown(pointer) {
        if (!FrontMenu.playing()) return;
        if (this.choices) {
            const index = this.choices.bounds.findIndex(rect => rect.contains(pointer.x, pointer.y));
            this.chooseUpgrade(index);
            return;
        }
        if (this.outcome) {
            this.scene.restart();
            return;
        }
        if (this.grabLabel.visible && Math.abs(pointer.x - GRAB_BUTTON.x) <= GRAB_BUTTON.width / 2 &&
            Math.abs(pointer.y - GRAB_BUTTON.y) <= GRAB_BUTTON.height / 2) {
            this.startGrab();
            return;
        }
        if (this.pickupLabel.visible && Math.abs(pointer.x - PICKUP_BUTTON.x) <= PICKUP_BUTTON.width / 2 &&
            Math.abs(pointer.y - PICKUP_BUTTON.y) <= PICKUP_BUTTON.height / 2) {
            this.startInstall();
            return;
        }
        if (this.joyPointer === null && Phaser.Math.Distance.Between(pointer.x, pointer.y, JOYSTICK.x, JOYSTICK.y) <= JOYSTICK.radius + 22) {
            this.joyPointer = pointer.id;
            this.pointerMove(pointer);
        }
        if (Phaser.Math.Distance.Between(pointer.x, pointer.y, ATTACK_BUTTON.x, ATTACK_BUTTON.y) <= ATTACK_BUTTON.radius) {
            this.startAttack();
        }
    }

    pointerMove(pointer) {
        if (!FrontMenu.playing()) return;
        if (this.choices) {
            const { bounds, highlights } = this.choices;
            bounds.forEach((rect, i) => highlights[i].setVisible(rect.contains(pointer.x, pointer.y)));
            return;
        }
        if (pointer.id !== this.joyPointer) return;
        this.joy.set(pointer.x - JOYSTICK.x, pointer.y - JOYSTICK.y).scale(1 / JOYSTICK.radius);
        if (this.joy.length() < 0.12) this.joy.reset();
        if (this.joy.lengthSq() > 1) this.joy.normalize();
    }

    releasePointer(pointer) {
        if (pointer.id === this.joyPointer) this.resetJoystick();
    }

    resetJoystick() {
        this.joyPointer = null;
        this.joy.reset();
    }

    startAttack() {
        if (!this.attack && !this.install && !this.knockback && !this.outcome) {
            this.attack = { elapsed: 0, angle: this.angle, module: this.module, hit: false };
        }
    }

    update(time, delta) {
        if (!FrontMenu.playing()) return;
        if (Phaser.Input.Keyboard.JustDown(this.keys.ENTER)) {
            this.scene.restart();
            return;
        }
        const chosen = Object.values(this.choiceKeys).findIndex(key => Phaser.Input.Keyboard.JustDown(key));
        if (this.choices) {
            // Consume action presses while the cards cover the arena.
            for (const key of [this.keys.SPACE, this.keys.R, this.keys.E]) Phaser.Input.Keyboard.JustDown(key);
            this.chooseUpgrade(chosen);
            return;
        }
        if (this.outcome) return;

        const ms = Math.min(delta, 50);
        this.elapsed += ms;
        const x = Number(this.keys.D.isDown) - Number(this.keys.A.isDown) + this.joy.x;
        const y = Number(this.keys.S.isDown) - Number(this.keys.W.isDown) + this.joy.y;
        const length = Math.hypot(x, y);
        const oldX = this.player.x;
        const oldY = this.player.y;
        if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.startGrab();
        if (Phaser.Input.Keyboard.JustDown(this.keys.E)) this.startInstall();
        if (length > 0 && !this.install && !this.knockback) {
            this.angle = Math.atan2(y, x);
            const step = this.stats.speed * ms / 1000 / Math.max(1, length);
            this.movePlayer(x * step, y * step);
        }
        const distance = Math.hypot(this.player.x - oldX, this.player.y - oldY);
        this.stride += distance * Math.PI / stepLength();
        this.motion += ((distance > 0 ? 1 : 0) - this.motion) * Math.min(1, ms / 55);

        if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) this.startAttack();
        this.updateAttack(ms * this.stats.attackRate / 100);
        this.updateBots(ms / 1000);
        this.updateProjectiles(ms);
        if (this.install) {
            const duration = (this.install.bot ? GRAB_MS : PICKUP_MS) * 100 / this.stats.mounting;
            this.install.progress = Math.min(1, this.install.progress + ms / duration);
            if (this.install.bot && !this.install.released) this.updateGrab();
            if (this.install.progress >= SOCKET_LOCK) this.module = this.install.module;
            if (this.install.progress >= 1) this.install = null;
        }
        if (this.knockback) {
            const push = this.knockback;
            push.elapsed = Math.min(KICK_TIME, push.elapsed + ms);
            const travel = KICK_DISTANCE * AUTOMATON_OPTIONS.legs[this.loadout.legs].knockback * (1 - (1 - push.elapsed / KICK_TIME) ** 2);
            this.movePlayer(push.x * (travel - push.travel), push.y * (travel - push.travel));
            push.travel = travel;
            if (push.elapsed >= KICK_TIME) this.knockback = null;
        }
        this.updateWave();
        this.updateWorm(ms);
        if (!this.choices) this.draw();
    }

    movePlayer(x, y) {
        this.player.x = Phaser.Math.Clamp(this.player.x + x, 55, WIDTH - 55);
        this.player.y = Phaser.Math.Clamp(this.player.y + y, 85, HEIGHT - 55);
    }

    updateAttack(ms) {
        if (!this.attack) return;
        const attack = this.attack;
        const spec = MODULES[attack.module];
        const from = attack.elapsed / spec.duration;
        attack.elapsed += ms;
        const to = attack.elapsed / spec.duration;
        const advance = progress => Phaser.Math.Clamp((progress - 0.16) / 0.34, 0, 1);
        const dash = (advance(to) - advance(from)) * spec.dash;
        this.movePlayer(Math.cos(attack.angle) * dash, Math.sin(attack.angle) * dash);

        if (!attack.hit && to >= 0.48) {
            attack.hit = true;
            if (RANGED_MODULES.has(attack.module)) this.fire(this.player, attack.angle, attack.module, this.stats.speed, false);
            else for (const bot of this.bots) {
                if (!bot.alive) continue;
                const dx = bot.x - this.player.x;
                const dy = bot.y - this.player.y;
                const angle = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - attack.angle);
                if (Math.hypot(dx, dy) <= spec.range && Math.abs(angle) <= spec.angle) {
                    this.killBot(bot, attack.angle);
                }
            }
        }
        if (to >= 1) this.attack = null;
    }

    killBot(bot, angle) {
        bot.alive = false;
        bot.sprite.setVisible(false);
        if (!bot.module) return;
        this.dropTool(bot.module, bot.x, bot.y, angle);
        bot.module = null;
    }

    dropTool(module, originX, originY, angle) {
        const x = Phaser.Math.Clamp(originX + 52 * Math.cos(angle), 44, WIDTH - 44);
        const y = Phaser.Math.Clamp(originY + 52 * Math.sin(angle), 90, HEIGHT - 44);
        const image = this.add.image(x, y, 'drop-' + module).setScale(0.56).setDepth(3);
        image.setFlipX(x < this.player.x);
        this.parts.push({ x, y, module, image, readyAt: this.elapsed + 240 });
    }

    updateBots(seconds) {
        for (const bot of this.bots) {
            if (!bot.alive || bot === this.install?.bot) continue;
            const spec = BOT_ATTACKS[bot.module ?? 'kick'];
            const dx = this.player.x - bot.x;
            const dy = this.player.y - bot.y;
            const distance = Math.hypot(dx, dy);
            if (bot.grabTime > 0) {
                this.updateEnemyGrab(bot, seconds);
                continue;
            }
            if (!bot.attackTime && distance <= 105 && this.elapsed >= bot.readyAt && this.canLoseArm() &&
                Math.random() < 0.34 * seconds) {
                bot.grabTime = 1;
                bot.motion = 0;
                continue;
            }
            let step = 0;
            if (!bot.attackTime) {
                bot.angle = Math.atan2(dy, dx);
                if (Math.abs(dx) > 2) bot.facing = Math.sign(dx);
                if (bot.module === 'cannon') {
                    const vx = Math.cos(bot.angle), vy = Math.sin(bot.angle);
                    const direction = distance < CANNON_RANGE - 22 ? -1 : distance > CANNON_RANGE + 22 ? 1 : 0;
                    step = bot.speed * seconds * direction;
                    let x = Phaser.Math.Clamp(bot.x + vx * step, 55, WIDTH - 55);
                    let y = Phaser.Math.Clamp(bot.y + vy * step, 85, HEIGHT - 55);
                    if (direction < 0 && Math.hypot(x - bot.x, y - bot.y) < Math.abs(step) * 0.25) {
                        // At an edge, try both directions along the boundary.
                        for (const turn of [-1, 1]) {
                            const sideX = Phaser.Math.Clamp(bot.x - vy * step * turn, 55, WIDTH - 55);
                            const sideY = Phaser.Math.Clamp(bot.y + vx * step * turn, 85, HEIGHT - 55);
                            if (Math.hypot(sideX - this.player.x, sideY - this.player.y) > Math.hypot(x - this.player.x, y - this.player.y)) {
                                x = sideX;
                                y = sideY;
                            }
                        }
                    }
                    step = Math.hypot(x - bot.x, y - bot.y);
                    bot.x = x;
                    bot.y = y;
                    bot.stride += step * Math.PI / stepLength(bot.armor.model);
                } else if (distance > spec.start) {
                    step = Math.min(distance - spec.start, bot.speed * seconds);
                    bot.x += dx / distance * step;
                    bot.y += dy / distance * step;
                    bot.stride += step * Math.PI / stepLength(bot.armor.model);
                }
            }
            const moving = step > 0 ? 1 : 0;
            bot.motion += (moving - bot.motion) * Math.min(1, seconds * 12);
            const inRange = bot.module === 'cannon' ? Math.abs(distance - CANNON_RANGE) <= BLAST_RADIUS * 0.86 : distance <= spec.start;
            if (bot.attackTime || (inRange && this.elapsed >= bot.readyAt)) {
                this.advanceBotAttack(bot, spec, seconds * 1000);
            }
        }
    }

    advanceBotAttack(bot, spec, ms) {
        // Keep the aim fixed through windup so the player can sidestep.
        const before = bot.attackTime / spec.duration;
        bot.attackTime += ms;
        const phase = bot.attackTime / spec.duration;
        const dash = spec.dash * (botExtension(phase) - botExtension(before));
        bot.x = Phaser.Math.Clamp(bot.x + Math.cos(bot.angle) * dash, 50, WIDTH - 50);
        bot.y = Phaser.Math.Clamp(bot.y + Math.sin(bot.angle) * dash, 55, HEIGHT - 50);
        if (before < BOT_IMPACT && phase >= BOT_IMPACT && RANGED_MODULES.has(bot.module)) {
            this.fire(bot, bot.angle, bot.module, bot.speed, true);
        } else if (before < BOT_IMPACT && phase >= BOT_IMPACT && this.elapsed >= this.hurtUntil) {
            const dx = this.player.x - bot.x;
            const dy = this.player.y - bot.y;
            const offset = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - bot.angle);
            if (Math.hypot(dx, dy) <= spec.range && Math.abs(offset) <= spec.arc && this.health > 0) {
                if (!bot.module) this.pushPlayer(Math.atan2(dy, dx));
                this.health--;
                this.hurtUntil = this.elapsed + this.stats.protection;
            }
        }
        if (phase >= 1) {
            bot.attackTime = 0;
            bot.readyAt = this.elapsed + 460;
        }
    }

    fire(source, angle, module, speed, hostile) {
        const cannon = module === 'cannon';
        const dx = Math.cos(angle), dy = Math.sin(angle);
        this.shots.push({
            x: source.x + dx * 36, y: source.y + dy * 36, dx, dy,
            distance: 36, speed: cannon ? CANNON_RANGE / 1.15 : speed * 2,
            hostile, cannon
        });
    }

    updateProjectiles(ms) {
        this.blasts = this.blasts.filter(blast => (blast.elapsed += ms) < 640);
        this.shots = this.shots.filter(shot => {
            const step = shot.speed * ms / 1000;
            const travel = shot.cannon ? Math.min(step, CANNON_RANGE - shot.distance) : step;
            const x = shot.x + shot.dx * travel, y = shot.y + shot.dy * travel;
            shot.distance += travel;
            const targets = shot.hostile ? [this.player] : this.bots.filter(bot => bot.alive);
            if (shot.cannon) {
                if (shot.distance >= CANNON_RANGE) {
                    this.blasts.push({ x, y, elapsed: 0 });
                    for (const target of targets) {
                        if (Math.hypot(target.x - x, target.y - y) <= BLAST_RADIUS) {
                            this.projectileHit(target, shot, 100);
                        }
                    }
                    return false;
                }
            } else {
                let hit = null;
                let first = Infinity;
                for (const target of targets) {
                    const along = (target.x - shot.x) * shot.dx + (target.y - shot.y) * shot.dy;
                    const nearest = Math.max(0, Math.min(travel, along));
                    const gap = Math.hypot(target.x - shot.x - nearest * shot.dx, target.y - shot.y - nearest * shot.dy);
                    if (gap <= 29 && nearest < first) {
                        hit = target;
                        first = nearest;
                    }
                }
                if (hit) {
                    this.blasts.push({ x: shot.x + first * shot.dx, y: shot.y + first * shot.dy - 17, elapsed: 0, spark: true });
                    this.projectileHit(hit, shot, 50);
                    return false;
                }
            }
            shot.x = x;
            shot.y = y;
            return shot.cannon || (x >= 0 && x <= WIDTH && y >= 0 && y <= HEIGHT);
        });
    }

    projectileHit(target, shot, damage) {
        if (shot.hostile) {
            if (this.elapsed < this.hurtUntil || !this.health) return;
            this.health = Math.max(0, this.health - (shot.cannon ? 2 : 1));
            this.hurtUntil = this.elapsed + this.stats.protection;
        } else {
            target.health -= damage;
            target.flashUntil = this.elapsed + 140;
            if (target.health <= 0) this.killBot(target, Math.atan2(shot.dy, shot.dx));
        }
    }

    drawProjectiles() {
        const g = this.effects.clear();
        for (const shot of this.shots) {
            if (shot.cannon) {
                const remaining = CANNON_RANGE - shot.distance;
                const x = shot.x + remaining * shot.dx, y = shot.y + remaining * shot.dy;
                g.lineStyle(2, 0xff7c51, 0.55).strokeCircle(x, y, BLAST_RADIUS);
                g.fillStyle(0x191521, 0.4).fillEllipse(shot.x, shot.y, 22, 8);
                const height = 190 * Math.sin(Math.PI * shot.distance / CANNON_RANGE);
                g.fillStyle(0xff7c35, 0.75).fillCircle(shot.x - shot.dx * 12, shot.y - height, 12);
                g.fillStyle(0xffefb4).fillCircle(shot.x, shot.y - height, 7);
            } else {
                g.lineStyle(12, 0xb882ff, 0.5).lineBetween(shot.x - shot.dx * 31, shot.y - shot.dy * 31 - 17, shot.x, shot.y - 17);
                g.lineStyle(4, 0xf3daff).lineBetween(shot.x - shot.dx * 25, shot.y - shot.dy * 25 - 17, shot.x, shot.y - 17);
            }
        }
        for (const blast of this.blasts) {
            const t = blast.elapsed / 640;
            const radius = blast.spark ? 30 : BLAST_RADIUS;
            const r = Math.max(1, radius * (1 - (1 - t) ** 3));
            g.lineStyle(blast.spark ? 2 : 6, 0xffbe64, 1 - t).strokeCircle(blast.x, blast.y, r);
            g.fillStyle(0xffec9c, (1 - t) ** 3).fillCircle(blast.x, blast.y, r * 0.73);
            for (let i = 0; i < (blast.spark ? 9 : 23); i++) {
                const angle = i * 2.4;
                const travel = r * (0.55 + i % 5 * 0.15);
                const x = blast.x + Math.cos(angle) * travel;
                const y = blast.y + Math.sin(angle) * travel - (blast.spark ? 0 : 30 * Math.sin(Math.PI * t));
                g.fillStyle(i % 3 ? 0xff7133 : 0xffe6a3, 1 - t);
                g.fillRect(x, y, Math.max(2, (blast.spark ? 5 : 12) * (1 - t)), Math.max(2, 7 * (1 - t)));
            }
        }
    }

    canLoseArm() {
        return this.module !== 'unarmed' && !this.install && !this.knockback && this.elapsed >= this.hurtUntil;
    }

    updateEnemyGrab(bot, seconds) {
        bot.grabTime += seconds * 1000;
        const dx = this.player.x - bot.x;
        const dy = this.player.y - bot.y;
        bot.angle = Math.atan2(dy, dx);
        if (Math.abs(dx) > 2) bot.facing = Math.sign(dx);
        if (bot.grabTime < 570) return;
        bot.grabTime = 0;
        bot.readyAt = this.elapsed + 950;
        if (Math.hypot(dx, dy) > 110 || !this.canLoseArm()) return;
        if (bot.module) this.dropTool(bot.module, bot.x, bot.y, bot.angle + Math.PI);
        bot.module = this.module;
        this.module = 'unarmed';
        this.hurtUntil = this.elapsed + this.stats.protection;
        this.blasts.push({ x: this.player.x, y: this.player.y - 22, elapsed: 0, spark: true });
        this.pushPlayer(bot.angle);
    }

    pushPlayer(angle) {
        this.attack = null;
        // A kick can break a hold. Once the tool is detached, keep installing it.
        if (this.install?.bot) {
            if (this.install.bot.module) this.install = null;
            else this.install.released = true;
        }
        this.knockback = { x: Math.cos(angle), y: Math.sin(angle), elapsed: 0, travel: 0 };
    }

    nearestEnemy() {
        if (this.attack || this.install || this.knockback || this.health === 0) return null;
        let target = null;
        let range = 138;
        for (const bot of this.bots) {
            const distance = Math.hypot(bot.x - this.player.x, bot.y - this.player.y);
            if (bot.module && distance <= range) {
                target = bot;
                range = distance;
            }
        }
        return target;
    }

    startGrab() {
        const bot = this.nearestEnemy();
        if (!bot) return;
        this.facing = Math.sign(bot.x - this.player.x) || this.facing;
        this.angle = this.facing > 0 ? 0 : Math.PI;
        bot.facing = -this.facing;
        bot.angle = this.facing > 0 ? Math.PI : 0;
        bot.attackTime = 0;
        bot.grabTime = 0;
        bot.motion = 0;
        this.motion = 0;
        this.install = {
            bot, module: bot.module, progress: 0,
            playerX: this.player.x, playerY: this.player.y, botX: bot.x, botY: bot.y,
            centerX: Phaser.Math.Clamp((bot.x + this.player.x) / 2, 112, WIDTH - 112),
            centerY: Phaser.Math.Clamp((bot.y + this.player.y) / 2, 85, HEIGHT - 55)
        };
        this.updateGrab();
    }

    updateGrab() {
        const grab = this.install;
        const { bot, progress: t } = grab;
        const approach = easePhase(t, 0, 0.21);
        const recoil = easePhase(t, TEAR, TEAR + 0.12);
        const pull = easePhase(t, 0.25, TEAR);
        const side = this.facing;
        this.player.x = Phaser.Math.Linear(grab.playerX, grab.centerX - side * (52 + 5 * pull), approach);
        this.player.y = Phaser.Math.Linear(grab.playerY, grab.centerY, approach);
        bot.x = Phaser.Math.Linear(grab.botX, grab.centerX + side * (52 - 6 * pull), approach);
        bot.x = Phaser.Math.Clamp(bot.x + side * 32 * recoil, 50, WIDTH - 50);
        bot.y = Phaser.Math.Linear(grab.botY, grab.centerY, approach);
        if (bot.module) {
            // Freeze the wrist position at separation so recoil cannot drag the detached tool.
            const wrist = capturedWrist(t);
            grab.x = 79 - side * (bot.x - this.player.x - side * 32 * recoil) / this.player.scaleX + 79 - wrist.x;
            grab.y = wrist.y + (bot.y - this.player.y) / this.player.scaleY;
            if (t >= TEAR) bot.module = null;
        }
    }

    nearestPart() {
        if (this.attack || this.install || this.knockback || this.health === 0) return null;
        let nearest = null;
        let range = 78;
        for (const part of this.parts) {
            const distance = Math.hypot(part.x - this.player.x, part.y - this.player.y);
            if (this.elapsed >= part.readyAt && distance <= range) {
                nearest = part;
                range = distance;
            }
        }
        return nearest;
    }

    startInstall() {
        const part = this.nearestPart();
        if (!part) return;
        const dx = part.x - this.player.x;
        const dy = part.y - this.player.y;
        this.facing = Math.sign(dx) || this.facing;
        this.angle = this.facing > 0 ? 0 : Math.PI;
        // Transfer the selected object into the mirrored, unscaled character rig.
        this.install = {
            module: part.module, progress: 0,
            x: 79 - this.facing * dx / this.player.scaleX,
            y: 90 + dy / this.player.scaleY,
            reversed: part.image.flipX !== (this.facing < 0)
        };
        this.parts.splice(this.parts.indexOf(part), 1);
        part.image.destroy();
    }

    drawPickup() {
        const target = this.nearestPart();
        const enemy = this.nearestEnemy();
        const grabbing = this.install?.bot;
        this.grabLabel.setVisible(Boolean(enemy));
        if (enemy) {
            const { x, y, width, height } = GRAB_BUTTON;
            const color = MODULES[enemy.module].color;
            this.controls.fillStyle(0x101b27, 0.94).fillRoundedRect(x - width / 2, y - height / 2, width, height, 12);
            this.controls.lineStyle(2, color).strokeRoundedRect(x - width / 2, y - height / 2, width, height, 12);
            this.grabLabel.setText('R · Оторвать\n' + MODULES[enemy.module].name);
            this.arm.lineStyle(2, color).strokeEllipse(enemy.x, enemy.y + 38, 84, 19);
        }
        const item = this.install || target;
        this.pickupLabel.setVisible(Boolean(item));
        if (!item) return;
        const { x, y, width, height } = PICKUP_BUTTON;
        const left = x - width / 2;
        const top = y - height / 2;
        const color = MODULES[item.module].color;
        this.controls.fillStyle(0x101b27, 0.94).fillRoundedRect(left, top, width, height, 12);
        this.controls.lineStyle(2, color).strokeRoundedRect(left, top, width, height, 12);
        let title = this.install ? 'Подключение' : 'E · Подобрать';
        if (grabbing && this.install.progress < TEAR) title = 'Захват';
        this.pickupLabel.setText(title + '\n' + MODULES[item.module].name);
        if (this.install) {
            this.controls.fillStyle(color).fillRect(left + 10, top + height - 6, (width - 20) * this.install.progress, 3);
        }
    }

    updateWorm(ms) {
        const worm = this.worm;
        if (worm.startedAt === null) {
            if (this.elapsed < worm.nextAt) return;
            worm.sprite.setPosition(
                Phaser.Math.Between(WORM_CANVAS.x, WIDTH - (WORM_CANVAS.width - WORM_CANVAS.x)),
                Phaser.Math.Between(WORM_CANVAS.y, HEIGHT - (WORM_CANVAS.height - WORM_CANVAS.y))
            ).setVisible(true);
            worm.startedAt = this.elapsed;
            worm.target = this.nearestWormTarget();
            if (worm.target) worm.heading = Math.atan2(worm.target.y - worm.sprite.y, worm.target.x - worm.sprite.x);
        }

        const time = this.elapsed - worm.startedAt;
        if (time >= WORM_ENCOUNTER_MS) {
            worm.sprite.setVisible(false);
            worm.startedAt = null;
            worm.target = null;
            worm.nextAt = this.elapsed + Phaser.Math.Between(1000, 10000);
            return;
        }
        if (time < WORM_ENCOUNTER_MS - WORM_ENCOUNTER.dive) {
            if (!worm.target || !this.isWormTargetAlive(worm.target)) worm.target = this.nearestWormTarget();
            if (worm.target) {
                const dx = worm.target.x - worm.sprite.x;
                const dy = worm.target.y - worm.sprite.y;
                if (Math.hypot(dx, dy) > 1) {
                    const turn = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - worm.heading);
                    worm.heading = Phaser.Math.Angle.Wrap(worm.heading + turn * Math.min(1, ms / 135));
                }
            }
        }
        const horizontal = Math.cos(worm.heading);
        if (Math.abs(horizontal) > 0.1) worm.facing = Math.sign(horizontal);
        paintWorm(worm.texture.context, worm.head, time, wormPose(time, WORM_ENCOUNTER),
            worm.facing, Math.sin(worm.heading));
        worm.texture.refresh();
    }

    isWormTargetAlive(target) {
        return target === this.player ? this.health > 0 : target.alive;
    }

    nearestWormTarget() {
        const { x, y } = this.worm.sprite;
        let closest = null;
        let bestDistance = Infinity;
        for (const target of [this.player, ...this.bots]) {
            if (!this.isWormTargetAlive(target)) continue;
            const distance = Math.hypot(target.x - x, target.y - y);
            if (distance < bestDistance) {
                closest = target;
                bestDistance = distance;
            }
        }
        return closest;
    }

    draw() {
        this.player.setTint(this.elapsed < this.hurtUntil && Math.floor(this.elapsed / 90) % 2 ? 0xff9292 : 0xffffff);
        for (const bot of this.bots) this.drawBot(bot);
        this.arm.clear();
        const activeModule = this.attack?.module ?? this.module;
        let angle = this.attack?.angle ?? this.angle;
        const phase = this.attack ? this.attack.elapsed / MODULES[activeModule].duration : 0;
        const direction = Math.cos(angle);
        if (Math.abs(direction) > 0.05) this.facing = Math.sign(direction);
        paintAutomaton(this.pose.context, this.playerParts, this.stride, this.motion,
            this.facing, angle, activeModule, phase, this.elapsed, this.install);
        this.pose.refresh();
        if (this.attack && activeModule !== 'drill' && !RANGED_MODULES.has(activeModule) && activeModule !== 'unarmed') {
            const windup = Phaser.Math.Clamp(phase / 0.24, 0, 1);
            const swing = Phaser.Math.Clamp((phase - 0.24) / 0.48, 0, 1);
            const recovery = Phaser.Math.Clamp((phase - 0.72) / 0.28, 0, 1);
            const sign = this.facing;
            angle += sign * (-1.12 * windup + 2.24 * swing - 1.12 * recovery);
            if (phase > 0.3 && phase < 0.75) {
                this.arm.lineStyle(5, MODULES[activeModule].color, 0.7);
                this.arm.beginPath().arc(this.player.x, this.player.y, 105, angle - sign * 0.64, angle, sign < 0).strokePath();
            }
        }
        this.controls.clear();
        this.drawPickup();
        this.drawProjectiles();
        this.controls.fillStyle(0x18242d, 0.65).fillCircle(JOYSTICK.x, JOYSTICK.y, JOYSTICK.radius);
        this.controls.lineStyle(2, 0xffffff, 0.35).strokeCircle(JOYSTICK.x, JOYSTICK.y, JOYSTICK.radius);
        this.controls.fillStyle(0xffffff, 0.42).fillCircle(JOYSTICK.x + 54 * this.joy.x, JOYSTICK.y + 54 * this.joy.y, 23);
        this.controls.fillStyle(MODULES[this.module].color, 0.36).fillCircle(ATTACK_BUTTON.x, ATTACK_BUTTON.y, ATTACK_BUTTON.radius);
        this.controls.lineStyle(2, MODULES[this.module].color, 0.85).strokeCircle(ATTACK_BUTTON.x, ATTACK_BUTTON.y, ATTACK_BUTTON.radius);
        const status = this.nextWaveAt
            ? 'Улучшение через ' + Math.max(0, Math.ceil((this.nextWaveAt - this.elapsed) / 1000)) + ' с'
            : 'Волна ' + this.wave + '   ·   Боты ' + this.bots.filter(bot => bot.alive).length;
        this.hud.setText(status + '   ·   Броня ' + this.health + '/' + this.stats.armor + '   ·   Рука: ' + MODULES[this.module].name);
    }

    drawBot(bot) {
        if (!bot.alive) return;
        const phase = bot.grabTime ? bot.grabTime / 1100 : bot.attackTime / BOT_ATTACKS[bot.module ?? 'kick'].duration;
        paintAutomaton(bot.texture.context, bot.armor, bot.stride, bot.motion,
            bot.facing, bot.angle, bot.module, phase, this.elapsed, null,
            bot === this.install?.bot ? this.install.progress : null);
        bot.texture.refresh();
        const kicking = !bot.module && phase > 0;
        bot.sprite.setDepth(kicking ? 2.25 : 1).setVisible(true).setPosition(bot.x, bot.y);
        bot.sprite.setTint(bot.grabTime || this.elapsed < bot.flashUntil ? 0xffb698 : 0xffffff);
    }
}

new Phaser.Game({
    type: Phaser.AUTO,
    width: WIDTH,
    height: HEIGHT,
    pixelArt: true,
    backgroundColor: '#000',
    parent: 'game',
    input: { activePointers: 2 },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: Arena
});
