const PLAYER_SIZE = 400;

// Pivot coordinates and outlines refer to the first 158 × 180 frame.
function buildPlayerParts(source) {
    function cut(points) {
        const canvas = document.createElement('canvas');
        canvas.width = 158;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(source, 0, 0);
        return canvas;
    }
    return {
        body: cut([[38,20],[120,20],[120,49],[117,50],[92,62],[70,77],[59,77],[59,73],[38,60]]),
        fist: cut([[16,62],[40,56],[50,65],[59,70],[59,76],[18,87]]),
        rearThigh: cut([[28,99],[39,89],[64,78],[62,84],[49,93],[70,91],[69,101],[42,106],[28,104]]),
        rearShin: cut([[28,99],[49,100],[60,114],[60,124],[38,130],[29,110]]),
        rearFoot: cut([[20,140],[25,130],[44,124],[59,121],[64,136]]),
        thigh: cut([[72,90],[91,82],[100,80],[110,100],[91,113],[77,100],[70,99]]),
        shin: cut([[86,101],[103,94],[117,101],[130,131],[108,140],[91,128]]),
        foot: cut([[104,134],[128,129],[140,154],[108,158]]),
        blade: cut([[49,93],[72,77],[93,64],[117,49],[132,48],[132,60],[112,72],[99,77],[81,89]])
    };
}

function stepLength(model) {
    if (model === 'claw') return 42;
    if (model === 'drill') return 34;
    return 40;
}

// One half-cycle is a planted foot, the other is its return through the air.
function walkingPose(model, stride, moving, aim, reach, time) {
    const walk = moving * (1 - reach);
    const progress = stride / Math.PI;
    const support = progress % 1;
    const half = stepLength(model) * 0.75; // sprite scale is 2/3
    const travel = half * (2 * support - 1);
    const height = Math.sqrt(72 * 72 - travel * travel);
    const idle = 63 + 1.2 * Math.sin(time / 300);
    const hipHeight = idle + (height - idle) * walk - 16 * reach;
    const forward = Math.abs(Math.cos(aim));
    const depth = Math.sin(aim);
    function foot(front) {
        const t = (progress + (front ? 0 : 1)) % 2;
        const swing = Math.max(0, t - 1);
        const lift = Math.sin(Math.PI * swing);
        const offset = t < 1 ? travel : half * Math.cos(Math.PI * swing);
        const spread = (front ? 1 : -1) * (12 + 14 * reach);
        const dx = spread * (1 - walk) + offset * forward * walk;
        const depthOffset = -walk * offset * depth;
        const dy = -walk * lift * (model === 'claw' ? 13 : 18);
        const pitch = walk * lift * (0.58 * swing - 0.38);
        return { dx, dy, pitch, depthOffset };
    }
    return { hipHeight, near: foot(true), far: foot(false), swing: Math.cos(stride) * walk };
}

const TEAR = 0.42;

// Coordinates in the target's unmirrored rig, before torso motion.
function capturedWrist(t) {
    const tension = easePhase(t, 0.25, TEAR);
    return { x: 40 - 14 * tension, y: 65 + 12 * tension };
}

const SOCKET_LOCK = 0.72;

function easePhase(value, start, end) {
    const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return t * t * (3 - 2 * t);
}

function paintAutomaton(ctx, parts, stride, moving, facing, aim, module, phase, time, install = null, captured = null) {
    ctx.clearRect(0, 0, PLAYER_SIZE, PLAYER_SIZE);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(200, 200);
    ctx.scale(-facing, 1);
    ctx.translate(-79, -90);
    const pickup = install?.progress || 0;
    const crouch = easePhase(pickup, 0, 0.3) - easePhase(pickup, 0.36, 0.79);
    const tension = easePhase(captured, 0.22, TEAR) - easePhase(captured, TEAR, 0.54);
    const recoil = easePhase(captured, TEAR, 0.54) - easePhase(captured, 0.54, 0.8);
    const kicking = ((parts.model && !module) || module === 'unarmed') && phase > 0;
    const kneeLift = kicking ? easePhase(phase, 0.05, 0.36) - easePhase(phase, 0.76, 1) : 0;
    const kick = kicking ? easePhase(phase, 0.36, BOT_IMPACT) - easePhase(phase, 0.63, 0.8) : 0;
    const reach = (kicking ? 0 : Math.sin(phase * Math.PI)) + crouch * (install?.bot ? 0.55 : 1) + tension * 0.6;
    const pose = walkingPose(parts.model, stride, moving, aim, reach, time);
    const step = pose.swing;
    const tracks = parts.build?.legs === 'tracks';
    const hop = parts.build?.legs === 'jumpers' ? Math.abs(Math.sin(stride)) * moving * (1 - reach) * 18 : 0;
    ctx.translate(0, -hop);
    const bob = 47 - pose.hipHeight + (tracks ? 10 : 0);
    const lean = -reach * 10 + recoil * 14 + kneeLift * 7 + kick * 9 + (install?.bot ? 11 * crouch : 0);
    function part(image, x, y, px, py, angle = 0) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.drawImage(image, -px, -py);
        ctx.restore();
    }
    function joint(x, y, radius, fill = '#34445c') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#080e1a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    // Align each rigid armor piece with its two joints.
    function bone(image, x, y, endX, endY, px, py, vx, vy) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(endY - y, endX - x));
        ctx.scale(Math.hypot(endX - x, endY - y) / Math.hypot(vx, vy), 1);
        ctx.rotate(-Math.atan2(vy, vx));
        ctx.drawImage(image, -px, -py);
        ctx.restore();
    }

    function leg(front) {
        const foot = front ? pose.near : pose.far;
        if (front && kicking) {
            const forward = Math.abs(Math.cos(aim));
            foot.dx -= kneeLift * 38 + kick * 44 * forward;
            foot.dy -= kneeLift * 35 + kick * 16;
            foot.depthOffset += kick * Math.sin(aim) * 55;
            foot.pitch = 0.58 * kick - 0.32 * kneeLift;
        }
        const hx = (front ? 84 : 69) + lean * 0.4;
        if (!front) foot.dx -= kneeLift * lean * 0.4;
        const hy = (front ? 89 : 87) + bob;
        const ax = hx + foot.dx;
        const ay = (front ? 136 : 134) + foot.dy;
        const dy = ay - hy;
        const length = Math.hypot(foot.dx, dy, foot.depthOffset);
        // Bend the knee toward the toes. Both links are 36.5 pixels long.
        const bend = Math.sqrt(Math.max(0, 36.5 ** 2 - length ** 2 / 4)) / length;
        const kx = (hx + ax) / 2 - dy * bend;
        const ky = (hy + ay) / 2 + foot.dx * bend + foot.depthOffset * 0.5;
        const projectedY = ay + foot.depthOffset;
        if (front) {
            bone(parts.thigh, hx, hy, kx, ky, 83, 89, 17, 18);
            bone(parts.shin, kx, ky, ax, projectedY, 100, 107, 17, 29);
        } else {
            bone(parts.rearThigh, hx, hy, kx, ky, 67, 89, -26, 13);
            bone(parts.rearShin, kx, ky, ax, projectedY, 41, 102, 8, 26);
        }
        joint(kx, ky, 8);
        joint(kx, ky, 4, '#93a5ba');
        joint(ax, projectedY, 7);
        // Both boots point left in the unmirrored rig.
        ctx.save();
        ctx.translate(ax, projectedY);
        ctx.rotate(foot.pitch);
        if (front) ctx.scale(-1, 1);
        ctx.drawImage(front ? parts.foot : parts.rearFoot, front ? -117 : -49, front ? -136 : -128);
        ctx.restore();
    }
    if (tracks) {
        drawTracks(ctx, stride, 57, 118);
        joint(75 + lean / 2, 85 + bob, 17);
    } else {
        leg(false);
        joint(75 + lean / 2, 85 + bob, 17);
        leg(true);
    }
    ctx.translate(lean, bob);
    joint(71, 74, 13);
    if (!install) part(parts.fist, 49 - step * 6, 61, 49, 61, step * 0.48 + reach * 0.55);
    const width = { armored: 1.15, light: 0.87, medium: 1 }[parts.build?.body] ?? 1;
    ctx.save();
    ctx.translate(75, 0);
    ctx.scale(width, 1);
    ctx.translate(-75, 0);
    part(parts.body, 75, 74, 75, 74, -0.07 * step - 0.11 * reach);
    ctx.restore();
    joint(100, 54, 9);
    if (captured !== null && captured < TEAR) {
        const wrist = capturedWrist(captured);
        drawPiston(ctx, 100, 54, wrist.x - lean, wrist.y - bob);
    } else if (parts.model && module) {
        drawBotTool(ctx, module, aim, phase, step, time);
    }
    if (captured !== null && captured >= TEAR && captured < TEAR + 0.17) {
        const burst = (captured - TEAR) / 0.17;
        ctx.save();
        ctx.translate(100, 54);
        ctx.globalAlpha = 1 - burst;
        for (let i = 0; i < 12; i++) {
            ctx.rotate(Math.PI / 6);
            ctx.fillStyle = i % 2 ? '#ff8b38' : '#fffad3';
            ctx.fillRect(6 + burst * (i % 3 + 2) * 13, -2, 19 - burst * 11, 4);
        }
        ctx.restore();
    }
    const retract = easePhase(pickup, 0, 0.22);
    ctx.save();
    ctx.translate(100, 54);
    ctx.scale(1 - retract, 1 - retract);
    ctx.translate(-100, -54);
    if (!parts.model && module !== 'blade' && module !== 'unarmed') {
        drawPlayerTool(ctx, module, aim, phase, step, time, 1);
    }
    if (!parts.model && module === 'blade') {
        const target = Math.atan2(Math.sin(aim), -Math.abs(Math.cos(aim)));
        const rest = Math.atan2(38, -72);
        const ramp = (start, end) => Math.max(0, Math.min(1, (phase - start) / (end - start)));
        const extension = ramp(0, 0.24) - ramp(0.72, 1);
        const sweep = 1.12 * (1 - 2 * ramp(0.24, 0.72));
        const turn = Math.atan2(Math.sin(target - rest), Math.cos(target - rest));
        const angle = rest + (turn + sweep) * extension + step * 0.12 * (1 - extension);
        const x = 119 + (79 + 67 * Math.cos(angle) - 119) * extension;
        const y = 54 + (90 + 67 * Math.sin(angle) - 54) * extension;
        ctx.lineCap = 'round';
        for (const [width, color] of [[20, '#0a101d'], [15, '#41516b'], [6, '#8294ab']]) {
            ctx.lineWidth = width;
            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.moveTo(100, 54);
            ctx.lineTo(x, y);
            ctx.stroke();
        }
        ctx.save();
        ctx.translate(100, 54);
        ctx.rotate(Math.atan2(y - 54, x - 100));
        const span = Math.hypot(x - 100, y - 54);
        for (let u = 12; u < span - 9; u += 14) {
            ctx.fillStyle = '#0a101d';
            ctx.fillRect(u, -10, 5, 20);
            ctx.fillStyle = '#a4b7ce';
            ctx.fillRect(u + 1, -8, 2, 8);
        }
        ctx.restore();
        joint(100, 54, 11, '#8e1117');
        joint(100, 54, 6);
        joint(x, y, 10);
        part(parts.blade, x, y, 119, 54, angle - rest);
    }
    ctx.restore();
    if (install) drawInstall(ctx, parts, install, lean, bob, time);
    ctx.restore();
}

const BOT_IMPACT = 0.56;

function botExtension(phase) {
    return Math.max(0, Math.min(1, (phase - 0.38) / (BOT_IMPACT - 0.38)));
}

// Reuse the pilot's steel highlights and replace only the painted armor.
function buildBotParts(original, model) {
    const heavy = model === 'claw';
    const parts = { model };
    for (const [name, source] of Object.entries(original)) {
        if (name === 'blade') continue;
        const canvas = source.cloneNode();
        const ctx = canvas.getContext('2d');
        ctx.drawImage(source, 0, 0);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
            const red = data[i] - Math.max(data[i + 1], data[i + 2]);
            if (red <= 12) continue;
            if (heavy) {
                data[i + 1] += red * 0.69;
                data[i + 2] += red * 0.08;
            } else {
                data[i] -= red * 0.94;
                data[i + 1] += red * 0.93;
                data[i + 2] += red * 0.82;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        parts[name] = canvas;
    }
    const ctx = parts.body.getContext('2d');
    const light = heavy ? '#fff1a7' : '#c1ffff';
    const paint = heavy ? '#efa21b' : '#09bcae';
    const shade = heavy ? '#824107' : '#045c64';
    if (heavy) {
        for (const x of [32, 96]) {
            plate(ctx, [[x,52],[x,38],[x+7,31],[x+25,31],[x+30,39],[x+28,51]], shade);
            plate(ctx, [[x,45],[x+4,35],[x+24,33],[x+29,44]], paint);
            ctx.fillStyle = light;
            ctx.fillRect(x+6,35,16,2);
            for (let i = 0; i < 3; i++) {
                const u = x + 5 + i * 7;
                plate(ctx, [[u,44],[u+4,37],[u+6,37],[u+2,44]], '#1a202b', 1);
            }
        }
    } else {
        for (const x of [49, 88]) {
            plate(ctx, [[x,42],[x+10,17],[x+10,43],[x+5,48]], shade);
            ctx.fillStyle = light;
            ctx.fillRect(x+7,28,2,11);
        }
    }
    plate(ctx, [[58,39],[64,32],[80,32],[84,41],[79,48],[63,48]], '#0b1524');
    ctx.fillStyle = paint;
    ctx.fillRect(61,35,19,3);
    ctx.fillStyle = light;
    ctx.fillRect(64,35,12,1);
    ctx.fillStyle = '#ff452b';
    ctx.fillRect(heavy ? 61 : 66,40,heavy ? 19 : 9,5);
    ctx.fillStyle = '#fff6cc';
    ctx.fillRect(68,41,5,2);
    return parts;
}

function plate(ctx, points, color, width = 2) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#070e1c';
    ctx.lineWidth = width;
    ctx.stroke();
}

function drawBotTool(ctx, model, aim, phase, step, time) {
    const heavy = model === 'claw';
    const windup = Math.min(1, phase / 0.38);
    const recovery = Math.max(0, (phase - 0.74) / 0.26);
    const extend = botExtension(phase) - recovery;
    const sweep = Math.max(0, Math.min(1, (phase - BOT_IMPACT) / 0.18));
    const turn = heavy ? 1.12 * (windup - botExtension(phase) - sweep + recovery) : 0;
    const angle = Math.atan2(Math.sin(aim), -Math.abs(Math.cos(aim))) + turn + step * 0.11;
    const radius = 39 - windup * 15 + extend * 43 + recovery * 15;
    const x = 79 + Math.cos(angle) * radius;
    const y = 81 + Math.sin(angle) * radius + step * 4;
    drawPiston(ctx, 100, 54, x, y);
    drawToolHead(ctx, model, x, y, angle, time, 0.24 * windup - 0.32 * extend - 0.24 * recovery);
}

function drawPiston(ctx, baseX, baseY, x, y) {
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(Math.atan2(y - baseY, x - baseX));
    const span = Math.hypot(x - baseX, y - baseY);
    for (const [width, color] of [[22,'#060d18'],[17,'#303e55'],[10,'#7186a4'],[4,'#c7d7e9']]) {
        ctx.fillStyle = color;
        ctx.fillRect(0, -width/2, span, width);
    }
    for (let i = 6; i < span; i += 13) {
        ctx.fillStyle = '#101827';
        ctx.fillRect(i,-10,4,20);
    }
    ctx.restore();
}

function drawToolHead(ctx, model, x, y, angle, time, opening, scale = 1) {
    const heavy = model === 'claw';
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    if (model === 'blaster' || model === 'cannon' || model === 'blade') {
        drawWeaponHousing(ctx, model);
        ctx.restore();
        return;
    }
    const color = heavy ? '#f5ae22' : '#10cfb9';
    const shade = heavy ? '#995110' : '#07666d';
    plate(ctx, [[-7,-9],[0,-16],[28,-16],[36,-8],[36,9],[26,16],[0,16],[-7,9]], shade);
    plate(ctx, [[-5,-8],[2,-14],[26,-14],[30,-5],[27,6],[-5,6]], color);
    ctx.fillStyle = '#fffbd0';
    ctx.fillRect(3,-12,21,3);
    ctx.fillStyle = '#101623';
    for (let i = 2; i < 24; i += 7) ctx.fillRect(i,-4,4,8);
    if (heavy) {
        for (const side of [-1,1]) {
            ctx.save();
            ctx.scale(1,side);
            ctx.translate(26,7);
            ctx.rotate(opening);
            plate(ctx, [[0,0],[12,16],[36,18],[53,-2],[32,5],[14,2]], shade);
            plate(ctx, [[0,0],[10,12],[34,14],[51,-1],[32,6],[14,3]], color);
            plate(ctx, [[34,14],[54,-3],[40,1],[30,11]], '#c9d5e8');
            ctx.fillStyle = '#fff4af';
            ctx.fillRect(12,9,17,2);
            ctx.restore();
        }
    } else {
        plate(ctx, [[29,-14],[48,-11],[85,0],[48,11],[29,14]], '#849bb4');
        plate(ctx, [[31,-10],[49,-8],[80,0],[32,0]], '#e6f4fb', 1);
        for (let j = 0; j < 4; j++) {
            const u = 31 + j * 11 + (time / 25) % 11;
            const v = (85-u) * 0.23;
            plate(ctx, [[u,-v],[u+5,-v],[u+12,v*0.7],[u+7,v*0.7]], '#344860', 1);
        }
    }
    ctx.restore();
}

function drawPlayerTool(ctx, model, aim, phase, step, time, deployment) {
    const extend = easePhase(phase, 0.2, 0.48) - easePhase(phase, 0.7, 1);
    const raised = easePhase(phase, 0, 0.24) - easePhase(phase, 0.72, 1);
    const sweep = Math.max(0, Math.min(1, (phase - 0.24) / 0.48));
    const turn = model === 'claw' ? 1.12 * (1 - 2 * sweep) : 0;
    const angle = Math.PI - 0.16 + step * 0.09 +
        raised * (0.16 - Math.asin(Math.sin(aim)) + turn - step * 0.09);
    const radius = 36 + extend * (model === 'drill' ? 59 : 45);
    const x = 100 + deployment * (-21 + radius * Math.cos(angle));
    const y = 54 + deployment * (13 + raised * 31 + step * 3 + radius * Math.sin(angle));
    drawPiston(ctx, 100, 54, x, y);
    drawToolHead(ctx, model, x, y, angle, time, raised * 0.2 - extend * 0.32);
    ctx.fillStyle = '#141e31';
    ctx.beginPath();
    ctx.arc(100, 54, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#bb2322';
    ctx.stroke();
    ctx.fillStyle = '#9bacc7';
    ctx.fillRect(96, 50, 8, 8);
}

function drawInstall(ctx, parts, install, lean, bob, time) {
    const t = install.progress;
    const grasp = easePhase(t, install.bot ? 0.08 : 0, 0.28);
    const lift = easePhase(t, install.bot ? TEAR : 0.28, SOCKET_LOCK);
    const release = easePhase(t, SOCKET_LOCK, 0.94);
    const deploy = easePhase(t, SOCKET_LOCK, 1);
    // A held tool is anchored at the wrist, a ground pickup at its centre.
    const startX = install.x - lean;
    const startY = install.y - bob;
    const angle = install.bot ? Math.PI * lift : (install.reversed ? -Math.PI * lift : Math.PI);
    const size = install.bot ? 1 : 0.84 + 0.16 * lift;
    const origin = install.bot ? startX : startX - 40 * Math.cos(angle) * size;
    const x = origin * (1 - lift) + 100 * lift;
    const y = startY * (1 - lift) + 54 * lift - (install.bot ? 42 : 15) * Math.sin(Math.PI * lift);
    const grip = grasp * (1 - release);
    const handX = 33 + (x + 18 * Math.cos(angle) - 33) * grip;
    const handY = 72 + (y + 18 * Math.sin(angle) - 72) * grip;
    drawPiston(ctx, 49, 56, handX, handY);
    if (t < SOCKET_LOCK) {
        drawToolHead(ctx, install.module, x, y, angle, 0, 0, size);
    } else {
        drawPlayerTool(ctx, install.module, 0, 0, 0, time, deploy);
    }
    ctx.drawImage(parts.fist, handX - 33, handY - 72);
    if (t >= SOCKET_LOCK && t < 0.92) {
        const flash = (t - SOCKET_LOCK) / 0.2;
        ctx.save();
        ctx.translate(100, 54);
        ctx.globalAlpha = 1 - flash;
        ctx.strokeStyle = '#b7ffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 10 + flash * 19, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffefab';
        for (let i = 0; i < 8; i++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(13 + flash * 27, -1, 10, 3);
        }
        ctx.restore();
    }
}

function drawWeaponHousing(ctx, model) {
    if (model === 'blade') {
        plate(ctx, [[0,-9],[25,-9],[24,-5],[83,-5],[69,8],[21,8],[17,13],[0,9]], '#a7b9cd');
        ctx.fillStyle = '#eaf7ff';
        ctx.fillRect(22, -4, 51, 3);
        return;
    }
    const cannon = model === 'cannon';
    const color = cannon ? '#eb6449' : '#8c5cce';
    const light = cannon ? '#ffda99' : '#ffd6ff';
    const w = cannon ? 77 : 63;
    const h = cannon ? 23 : 15;
    plate(ctx, [[-7,-11],[4,-h],[w-9,-h],[w,-h+6],[w,h-6],[w-9,h],[4,h],[-7,11]], '#2b354e');
    plate(ctx, [[-3,-8],[9,-h+2],[w-15,-h+2],[w-11,-4],[w-22,7],[1,8]], color);
    ctx.fillStyle = light;
    ctx.fillRect(12, -h + 4, w - 33, 3);
    for (let i = 19; i < w - 18; i += 9) {
        ctx.fillStyle = '#131928';
        ctx.fillRect(i, -5, 5, 13);
    }
    ctx.fillStyle = '#131928';
    ctx.fillRect(w - 8, -h + 7, 8, (h - 7) * 2);
    ctx.fillStyle = light;
    ctx.fillRect(w - 5, -h + 10, 4, (h - 10) * 2);
}

function drawTracks(ctx, stride, x, y) {
    ctx.save();
    ctx.translate(x, y);
    const shift = Math.round(stride * 6) % 8;
    for (const [ox, oy, base] of [[11, -7, '#263244'], [-11, 0, '#566c83']]) {
        ctx.save();
        ctx.translate(ox, oy);
        plate(ctx, [[0,2],[8,-8],[54,-8],[62,0],[62,24],[55,32],[8,32],[0,24]], '#121c28', 3);
        ctx.fillStyle = base;
        ctx.fillRect(6, 2, 50, 20);
        for (const wheel of [13, 30, 47]) {
            ctx.fillStyle = '#1f3244';
            ctx.fillRect(wheel - 5, 6, 10, 12);
            ctx.fillStyle = '#a0b4c6';
            ctx.fillRect(wheel - 2, 9, 4, 6);
        }
        ctx.fillStyle = '#758799';
        for (let i = 5 + shift; i < 56; i += 8) ctx.fillRect(i, 26, 4, 4);
        for (let i = 5 + (8 - shift) % 8; i < 56; i += 8) ctx.fillRect(i, -6, 4, 4);
        ctx.restore();
    }
    ctx.restore();
}
