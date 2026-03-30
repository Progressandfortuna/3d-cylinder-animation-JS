window.addEventListener("DOMContentLoaded", () => {
  const game = document.getElementById("game");
  const ctx = game.getContext("2d");
  const BACKGROUND = "#101010";
  const FOREGROUND = "#00ccff";

  console.log({game, ctx});
  game.width = 800;
  game.height = 800;

  function clear() {
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, game.width, game.height);
  }

  function point({x, y}) {
    const s = 10;
    ctx.fillStyle = FOREGROUND;
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }

function line(p1, p2) {
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = FOREGROUND;
    ctx.stroke();
}

  function screen(p) {
    return {
      x: (p.x + 1) / 2 * game.width,
      y: (1 - (p.y + 1) / 2) * game.height,
    };
  }

  function project({x, y, z}) {
    const px = Math.max(-1, Math.min(1, x / z));
    const py = Math.max(-1, Math.min(1, y / z));
    return { x: px, y: py };
  }

  function translate_z({x, y, z}, dz) {
    return { x, y, z: z + dz };
  }

  function rotate_xz({x, y, z}, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: x * cos - z * sin, y, z: x * sin + z * cos };
  }

  const fs = [];
  const frontVs = [];
  const backVs = [];

  // Generate cylinder: rings at different y-levels
  const radius = 0.4;
  const levels = 5;  // y-levels
  const pointsPerRing = 8;  // points per ring
  let vs = [];  // combined vertex array

  for (let level = 0; level < levels; level++) {
    const y = (level / (levels - 1)) * 0.8 - 0.4;  // spread y from -0.4 to 0.4
    
    for (let i = 0; i < pointsPerRing; i++) {
      const angle = (i / pointsPerRing) * Math.PI * 2;
      const x = radius * Math.cos(angle);
      const z = radius * Math.sin(angle) + 0.5;  // offset z
      vs.push({ x, y, z });
      frontVs.push({ x, y, z });
    }
  }

  // Back cylinder (same structure, further out)
  const backStartIdx = vs.length;
  for (let level = 0; level < levels; level++) {
    const y = (level / (levels - 1)) * 0.8 - 0.4;
    
    for (let i = 0; i < pointsPerRing; i++) {
      const angle = (i / pointsPerRing) * Math.PI * 2;
      const x = radius * Math.cos(angle);
      const z = radius * Math.sin(angle) + 2;  // farther back
      vs.push({ x, y, z });
      backVs.push({ x, y, z });
    }
  }

  // Define faces: connect adjacent points in each ring
  for (let level = 0; level < levels; level++) {
    const ringStart = level * pointsPerRing;
    const ring = [];
    for (let i = 0; i < pointsPerRing; i++) {
      ring.push(ringStart + i);
    }
    fs.push(ring);
    
    // Back cylinder ring
    const backRingStart = backStartIdx + level * pointsPerRing;
    const backRing = [];
    for (let i = 0; i < pointsPerRing; i++) {
      backRing.push(backRingStart + i);
    }
    fs.push(backRing);
  }
  const FPS = 60;
  let angle = 0;

  function frame() {
    const dt = 1 / FPS;
    angle += 0.5 * Math.PI * dt;  // slow rotation: 0.25 full rotations per second
    clear();
    for (const v of frontVs.concat(backVs)) {
      const rotated = rotate_xz(v, angle);
      point(screen(project(rotated)));
    }
    for (const f of fs) {
        for (let i = 0; i < f.length; ++i) {
            const a = vs[f[i]];
            const b = vs[f[(i + 1) % f.length]]; 
            line(screen(project(rotate_xz(a, angle))), screen(project(rotate_xz(b, angle))));
        }
    }
    setTimeout(frame, 1000 / FPS);
  }

  frame();
});

// Add this to your code, outside DOMContentLoaded:
let mediaRecorder;
let chunks = [];

function startRecording() {
  const stream = game.captureStream(60);  // 60 FPS
  mediaRecorder = new MediaRecorder(stream);
  chunks = [];
  
  mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
  mediaRecorder.onstop = () => {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cylinder.webm';
    a.click();
  };
  
  mediaRecorder.start();
  console.log('Recording...');
}

function stopRecording() {
  mediaRecorder.stop();
  console.log('Saved!');
}