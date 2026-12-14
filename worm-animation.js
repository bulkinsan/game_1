const WORM_CANVAS = { width: 200, height: 166, x: 100, y: 120 };
const WORM_ANIMATIONS = {
    wave: { burrow: 1400, rise: 940, surface: 2300, dive: 720, sway: 9, rate: 3.2, spray: 1 },
    burst: { burrow: 1150, rise: 420, surface: 1900, dive: 480, sway: 12, rate: 5.2, spray: 1.65 },
    slow: { burrow: 1650, rise: 1580, surface: 2650, dive: 1000, sway: 6, rate: 2.1, spray: 0.65 }
};

function wormSmooth(t) {
    return t * t * (3 - 2 * t);
}

function wormPose(time, animation) {
    const { burrow, rise, surface, dive, sway, rate, spray } = animation;
    const duration = burrow + rise + surface + dive;
    const clock = time % duration;
    const emerging = Math.max(0, Math.min(1, (clock - burrow) / rise));
    const sinking = Math.max(0, Math.min(1, (clock - burrow - rise - surface) / dive));
    const height = wormSmooth(emerging) * (1 - wormSmooth(sinking));
    const agitation = emerging < 1
        ? 0.30 + 0.70 * wormSmooth(Math.min(1, clock / burrow))
        : 0.30 + 0.55 * Math.sin(sinking * Math.PI);
    return {
        height,
        agitation,
        bend: sway * Math.sin(time / 1000 * rate) * height,
        throwSand: spray * Math.sin(Math.PI * emerging),
        speed: 1 - 0.68 * height
    };
}

function drawWormGround(ctx, time, pose) {
    const { height, agitation } = pose;
    const shadow = ctx.createRadialGradient(0, 0, 2, 0, 0, 39);
    shadow.addColorStop(0, 'rgba(42,19,12,0.78)');
    shadow.addColorStop(1, 'rgba(62,23,11,0)');
    ctx.save();
    ctx.scale(1, 0.36);
    ctx.fillStyle = shadow;
    ctx.globalAlpha = 0.7 + 0.3 * height;
    ctx.fillRect(-39, -39, 78, 78);
    for (let ring = 0; ring < 3; ring++) {
        const phase = (time / 710 + ring / 3) % 1;
        const radius = 8 + 34 * phase;
        const opacity = agitation * Math.sin(phase * Math.PI) * 0.65;
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
            const angle = i * Math.PI / 14;
            const edge = radius + 1.7 * Math.sin(angle * 5 + time / 215 + ring);
            ctx.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge);
        }
        ctx.strokeStyle = `rgba(99,43,20,${opacity})`;
        ctx.lineWidth = 3.8;
        ctx.stroke();
        ctx.translate(0, -2.5);
        ctx.strokeStyle = `rgba(255,195,112,${opacity})`;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.translate(0, 2.5);
    }
    ctx.restore();
}

function drawWormSegment(ctx, x, y, angle, width, index, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const steel = ctx.createLinearGradient(-width, -3, width, 5);
    steel.addColorStop(0, '#241a17');
    steel.addColorStop(0.28, '#78685b');
    steel.addColorStop(0.45, '#a39986');
    steel.addColorStop(0.7, '#372d28');
    steel.addColorStop(1, '#161516');
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#181313';
    ctx.beginPath();
    ctx.moveTo(-width * 0.84, -3);
    ctx.quadraticCurveTo(-width * 1.1, -8, -width - 4, -12);
    ctx.quadraticCurveTo(-width * 0.55, -10, -width * 0.38, -5);
    ctx.ellipse(0, 0, width, 5.6, 0, 3.85, 3.85 + Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = steel;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-width * 0.74, -1.7);
    ctx.quadraticCurveTo(-width * 0.04, -5.3, width * 0.75, -1.9);
    ctx.strokeStyle = '#d7bd93';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = '#512a17';
    ctx.fillRect(2, 0.5, 6, 2.5);
    ctx.fillStyle = `rgba(255,164,50,${0.68 + 0.28 * Math.sin(time / 310 + index * 0.63)})`;
    ctx.fillRect(3, 0.8, 3, 1.4);
    ctx.restore();
}

function drawWormSand(ctx, time, pose) {
    for (let i = 0; i < 32; i++) {
        const phase = (time / (430 + (i % 7) * 51) + i * 0.618) % 1;
        const angle = i * 2.39996;
        const lift = Math.sin(phase * Math.PI);
        const radius = 5 + phase * (18 + i % 12 + pose.throwSand * 22);
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius * 0.29 - lift * (3 + pose.agitation * 7 + pose.throwSand * 19);
        ctx.globalAlpha = lift * (0.32 + pose.agitation * 0.32 + pose.throwSand * 0.18);
        ctx.fillStyle = ['#e7a35a', '#a6532b', '#f7be76', '#74371d'][i % 4];
        ctx.beginPath();
        ctx.ellipse(x, y, 0.8 + i % 4 * 0.48, 0.6 + i % 3 * 0.58, angle, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function paintWorm(ctx, head, time, pose, facing = 1, gazePitch = 0) {
    ctx.clearRect(0, 0, WORM_CANVAS.width, WORM_CANVAS.height);
    ctx.save();
    ctx.translate(WORM_CANVAS.x, WORM_CANVAS.y);
    drawWormGround(ctx, time, pose);
    if (pose.height > 0) {
        ctx.save();
        ctx.scale(facing, 1);
        ctx.beginPath();
        ctx.rect(-100, -120, 200, 125);
        ctx.clip();
        const point = t => ({
            x: -25 * Math.sin(t * Math.PI * 0.88) + (28 + pose.bend) * t ** 3,
            y: 10 - 85 * t + 14 * t ** 4 + 0.24 * pose.bend * t ** 2 + 96 * (1 - pose.height)
        });
        for (let i = 0; i < 13; i++) {
            const t = i / 13;
            const { x, y } = point(t);
            const next = point(t + 0.076);
            const angle = Math.atan2(next.y - y, next.x - x) + Math.PI / 2;
            drawWormSegment(ctx, x, y, angle, 9 + t * 10, i, time);
        }
        const neck = point(0.94);
        ctx.translate(neck.x, neck.y);
        ctx.rotate(pose.bend * 0.014 + gazePitch * 0.42 * pose.height);
        const headWidth = 54;
        const headHeight = headWidth * head.height / head.width;
        ctx.drawImage(head, -15, -headHeight * 0.57, headWidth, headHeight);
        ctx.restore();
    }
    drawWormSand(ctx, time, pose);
    ctx.restore();
}
