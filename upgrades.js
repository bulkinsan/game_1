const UPGRADES = [
    {
        key: 'armor', title: 'Бронепластины', color: 0xffb748, amount: 1, unit: '',
        description: 'Максимум брони\nи ремонт на 2 ед.',
        icon: [
            '...33333333...',
            '.333222222333.',
            '33222233222233',
            '32223333332221',
            '32233222233221',
            '32232233223221',
            '32232233223221',
            '12233222233211',
            '.122333333211.',
            '..1222332211..',
            '...11222211...',
            '.....1221.....',
            '......11......'
        ]
    },
    {
        key: 'speed', title: 'Сервоприводы', color: 0x58e6cf, amount: 20, unit: ' пикс/с',
        description: 'Скорость ходьбы\nво всех направлениях',
        icon: [
            '......333333..',
            '.....3222211..',
            '.....322221...',
            '.333.322211...',
            '....333333....',
            '333.322221....',
            '....3222211...',
            '.33.32222211..',
            '....322112221.',
            '...33211122223',
            '...32222222221',
            '...11111111111',
            '....11..11.11.'
        ]
    },
    {
        key: 'attackRate', title: 'Форсаж', color: 0x86b9ff, amount: 15, unit: '%',
        description: 'Темп атак\nс любым модулем',
        icon: [
            '.......33333..',
            '......33221...',
            '.....33221....',
            '....33221.....',
            '...332233333..',
            '..3322222221..',
            '.3333322221...',
            '.....32221....',
            '....32221.....',
            '...3221.......',
            '..321.........',
            '.31...........',
            '.1............'
        ]
    },
    {
        key: 'protection', title: 'Фазовый щит', color: 0xcda0ff, amount: 200, max: 1900, unit: ' мс',
        description: 'Неуязвимость\nпосле попадания',
        icon: [
            '....333333....',
            '..3321111233..',
            '.32..3333..23.',
            '32..32..23..23',
            '31.32.33.23.13',
            '21.31.22.13.12',
            '21.31.22.13.12',
            '21.32.33.23.12',
            '12..32..23..21',
            '.12..3333..21.',
            '..1121111211..',
            '....111111....'
        ]
    },
    {
        key: 'mounting', title: 'Быстрый замок', color: 0xff8979, amount: 25, max: 200, unit: '%',
        description: 'Скорость захвата\nи установки руки',
        icon: [
            '...33....33...',
            '...32....32...',
            '...32....32...',
            '.333333333333.',
            '.322222222221.',
            '..3222222221..',
            '..3221111221..',
            '...32222221...',
            '....111111....',
            '.....3221.....',
            '.....3221.....',
            '.....1111.....'
        ]
    }
];

function showUpgrades(scene) {
    const pool = UPGRADES.filter(item => !item.max || scene.stats[item.key] < item.max);
    if (scene.wave > 1) Phaser.Utils.Array.Shuffle(pool);
    const cards = pool.slice(0, 3);
    const scale = 2 / 3;
    const panel = scene.add.container(WIDTH * (1 - scale) / 2, HEIGHT * (1 - scale) / 2)
        .setScale(scale).setDepth(20);
    const background = scene.add.graphics();
    panel.add(background);
    background.fillStyle(0x07121e, 0.97).fillRoundedRect(0, 0, WIDTH, HEIGHT, 24);
    background.lineStyle(2, 0x496076).strokeRoundedRect(0, 0, WIDTH, HEIGHT, 24);

    function label(parent, x, y, value, size, color, bold = false) {
        const text = scene.add.text(x, y, value, {
            fontFamily: 'Arial', fontSize: size + 'px', fontStyle: bold ? 'bold' : 'normal',
            color, align: 'center', lineSpacing: 4
        }).setOrigin(0.5);
        parent.add(text);
    }

    label(panel, 640, 77, 'ВОЛНА ' + scene.wave + ' ПРОЙДЕНА', 22, '#79e7d0', true);
    label(panel, 640, 130, 'Выбери улучшение', 46, '#ffffff', true);
    const highlights = [];
    const bounds = cards.map((item, index) => {
        const x = 278 + 362 * index;
        const card = scene.add.container(x, 386);
        panel.add(card);
        const g = scene.add.graphics();
        card.add(g);
        const accent = Phaser.Display.Color.IntegerToColor(item.color);
        const hex = '#' + item.color.toString(16);
        const shadow = accent.clone().darken(48).color;
        const lightColor = accent.clone().lighten(32).color;
        g.fillStyle(0x111f2e).fillRoundedRect(-168, -188, 336, 376, 14);
        g.lineStyle(2, item.color, 0.8).strokeRoundedRect(-168, -188, 336, 376, 14);
        g.fillStyle(item.color, 0.09).fillCircle(0, -89, 72);
        g.fillStyle(item.color).fillRoundedRect(-148, -168, 36, 36, 6);
        label(card, -130, -150, String(index + 1), 23, '#0b1321', true);
        const palette = [0, shadow, item.color, lightColor];
        item.icon.forEach((row, y) => {
            for (let col = 0; col < row.length; col++) {
                if (row[col] === '.') continue;
                g.fillStyle(palette[row[col]]).fillRect((col - 7) * 8, y * 8 - 140, 8, 8);
            }
        });
        label(card, 0, 14, item.title, 31, '#ffffff', true);
        label(card, 0, 72, item.description, 23, '#c2d2e3');
        g.fillStyle(item.color, 0.11).fillRoundedRect(-147, 115, 294, 52, 7);
        const current = scene.stats[item.key];
        label(card, 0, 141, current + '  →  ' + (current + item.amount) + item.unit, 26, hex, true);
        const highlight = scene.add.graphics().setVisible(false);
        highlight.fillStyle(item.color, 0.08).fillRoundedRect(-168, -188, 336, 376, 14);
        highlight.lineStyle(4, item.color).strokeRoundedRect(-168, -188, 336, 376, 14);
        card.add(highlight);
        highlights.push(highlight);
        return new Phaser.Geom.Rectangle(
            panel.x + (x - 168) * scale, panel.y + 198 * scale, 336 * scale, 376 * scale
        );
    });
    label(panel, 640, 633, 'Нажми на карточку или клавишу 1, 2, 3', 23, '#c2d2e3');
    return { cards, bounds, highlights, panel };
}
