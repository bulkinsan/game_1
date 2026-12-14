const AUTOMATON_OPTIONS = {
    color: {
        red: { name: 'Красный', hex: '#e73c42', pigment: [1, 0, 0] },
        blue: { name: 'Синий', hex: '#428ef2', pigment: [0.12, 0.43, 1] },
        green: { name: 'Зелёный', hex: '#53ca77', pigment: [0.08, 0.83, 0.24] },
        yellow: { name: 'Жёлтый', hex: '#ffc34d', pigment: [1, 0.69, 0.08] }
    },
    body: {
        armored: { name: 'Бронированный', armor: 7, speed: -15 },
        light: { name: 'Лёгкий', armor: 4, speed: 20 },
        medium: { name: 'Средний', armor: 5, speed: 0 }
    },
    legs: {
        tracks: { name: 'Гусеницы', speed: -12, knockback: 0.55 },
        jumpers: { name: 'Прыгуны', speed: 15, knockback: 1.15 },
        walker: { name: 'Пешеход', speed: 0, knockback: 1 }
    },
    arm: {
        blade: { name: 'Клинок' },
        claw: { name: 'Клешня' },
        drill: { name: 'Бур' },
        blaster: { name: 'Бластер' },
        cannon: { name: 'Пушка' }
    }
};

const DEFAULT_BUILD = { color: 'red', body: 'medium', legs: 'walker', arm: 'blade' };

function randomBuild() {
    return Object.fromEntries(Object.entries(AUTOMATON_OPTIONS).map(([field, options]) => {
        const keys = Object.keys(options);
        return [field, keys[Math.floor(Math.random() * keys.length)]];
    }));
}

function buildStats(build) {
    const body = AUTOMATON_OPTIONS.body[build.body];
    const legs = AUTOMATON_OPTIONS.legs[build.legs];
    return { armor: body.armor, speed: 190 + body.speed + legs.speed,
        attackRate: 100, protection: 900, mounting: 100 };
}

function configureParts(source, build) {
    const parts = { ...source, build };
    if (build.color === 'red') return parts;

    const pigment = AUTOMATON_OPTIONS.color[build.color].pigment;
    for (const [part, original] of Object.entries(source)) {
        if (part === 'blade') continue;
        const canvas = original.cloneNode();
        const ctx = canvas.getContext('2d');
        ctx.drawImage(original, 0, 0);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < image.data.length; i += 4) {
            const red = image.data[i] - Math.max(image.data[i + 1], image.data[i + 2]);
            if (red <= 12) continue;
            image.data[i] -= red * (1 - pigment[0]);
            image.data[i + 1] += red * pigment[1];
            image.data[i + 2] += red * pigment[2];
        }
        ctx.putImageData(image, 0, 0);
        parts[part] = canvas;
    }
    return parts;
}

const FrontMenu = (() => {
    const menu = document.getElementById('main-menu');
    const pause = document.getElementById('pause-menu');
    const author = document.getElementById('author');
    const pauseButton = document.getElementById('pause-button');
    const form = document.getElementById('constructor');
    const portrait = document.getElementById('portrait').getContext('2d');
    const controls = { color: 'Цвет', body: 'Тело', legs: 'Ноги', arm: 'Рука' };
    let scene;
    let mode = 'menu';
    let touched = false;

    for (const [field, options] of Object.entries(AUTOMATON_OPTIONS)) {
        const group = form.querySelector('[data-options="' + field + '"]');
        for (const [value, option] of Object.entries(options)) {
            const input = document.createElement('input');
            input.type = 'radio';
            input.name = field;
            input.value = value;
            input.checked = value === DEFAULT_BUILD[field];
            const label = document.createElement('label');
            if (option.hex) label.style.setProperty('--swatch', option.hex);
            label.append(input, document.createTextNode(option.name));
            group.append(label);
        }
        group.setAttribute('aria-label', controls[field]);
    }

    function selectedBuild() {
        return Object.fromEntries(new FormData(form));
    }

    function setMode(next) {
        mode = next;
        menu.hidden = next !== 'menu';
        pause.hidden = next !== 'pause';
        pauseButton.hidden = next !== 'play';
        if (next === 'pause') document.getElementById('resume').focus();
    }

    function preview() {
        if (!scene) return;
        const build = selectedBuild();
        const stats = buildStats(build);
        document.getElementById('build-stats').textContent =
            'Броня ' + stats.armor + '   ·   Скорость ' + stats.speed;
        paintAutomaton(portrait, configureParts(scene.partsAtlas, build), 0, 0, 1, 0, build.arm, 0, 0);
    }

    function togglePause() {
        if (mode !== 'play' && mode !== 'pause') return;
        scene.resetJoystick();
        scene.input.keyboard.resetKeys();
        setMode(mode === 'play' ? 'pause' : 'play');
    }

    form.addEventListener('change', () => {
        touched = true;
        document.getElementById('build-status').textContent = 'Будет использована эта сборка.';
        preview();
    });
    document.getElementById('start').addEventListener('click', () => {
        if (!scene || mode !== 'menu') return;
        setMode('loading');
        scene.scene.restart({ build: touched ? selectedBuild() : randomBuild() });
    });
    document.getElementById('about').addEventListener('click', () => author.showModal());
    document.getElementById('close-author').addEventListener('click', () => author.close());
    document.getElementById('resume').addEventListener('click', togglePause);
    pauseButton.addEventListener('click', togglePause);
    document.getElementById('restart').addEventListener('click', () => {
        setMode('loading');
        scene.scene.restart({ build: scene.loadout });
    });
    document.getElementById('back-menu').addEventListener('click', () => {
        scene.input.keyboard.resetKeys();
        setMode('menu');
        document.getElementById('start').focus();
    });
    window.addEventListener('keydown', event => {
        if (event.code !== 'Escape' && event.code !== 'KeyP') return;
        if (mode !== 'play' && mode !== 'pause') return;
        event.preventDefault();
        if (!event.repeat) togglePause();
    });

    return {
        attach(arena) {
            scene = arena;
            document.getElementById('start').disabled = false;
            preview();
            if (mode === 'loading') setMode('play');
        },
        playing() { return mode === 'play'; }
    };
})();
