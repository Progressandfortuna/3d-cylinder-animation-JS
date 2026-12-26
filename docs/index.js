let game;
let ctx;
let mediaRecorder;
let chunks = [];

window.addEventListener("DOMContentLoaded", () => { // Need context from the HTML file. It is dependent upon the canvas element of HTML5.
  game = document.getElementById("game");
  ctx = game.getContext("2d");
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

//
//  function project({x, y, z}) {
//    const px = Math.max(-1, Math.min(1, x / z));
//   const py = Math.max(-1, Math.min(1, y / z));
//   return { x: px, y: py };
// }
//

const NEAR_Z = 0.5;

function project({x, y, z}) {
  if (z <= NEAR_Z) {
    return null;
  }

  return {
    x: x / z,
    y: y / z,
  };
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

  // Cylinder is a set of rings at different y-levels.
  const radius = 0.25;
  const levels = 5;  // y-levels.
  const pointsPerRing = 8;  
  let vs = [];  

  for (let level = 0; level < levels; level++) {
    const y = (level / (levels - 1)) * 0.8 - 0.4;  

    for (let i = 0; i < pointsPerRing; i++) {
      const angle = (i / pointsPerRing) * Math.PI * 2;
      const x = radius * Math.cos(angle);
      const z = radius * Math.sin(angle) + 0.5;  
      vs.push({ x, y, z });
      frontVs.push({ x, y, z });
    }
  }

  const backStartIdx = vs.length;
  for (let level = 0; level < levels; level++) {
    const y = (level / (levels - 1)) * 0.8 - 0.4;
    
    for (let i = 0; i < pointsPerRing; i++) {
      const angle = (i / pointsPerRing) * Math.PI * 2;
      const x = radius * Math.cos(angle);
      const z = radius * Math.sin(angle) + 2; 
      vs.push({ x, y, z });
      backVs.push({ x, y, z });
    }
  }

  for (let level = 0; level < levels; level++) {
    const ringStart = level * pointsPerRing;
    const ring = [];
    for (let i = 0; i < pointsPerRing; i++) {
      ring.push(ringStart + i);
    }
    fs.push(ring);
    
    const backRingStart = backStartIdx + level * pointsPerRing;
    const backRing = [];
    for (let i = 0; i < pointsPerRing; i++) {
      backRing.push(backRingStart + i);
    }
    fs.push(backRing);
  }
  const FPS = 60;
  let angle = 0;
  const cameraOffset = 5; // With 2.5, the back cylinder approached or crossed very small positive depth rotation. This made x/z and y/z values become large, causing pieces to jump toward or clip at the edges. 4 or 5 gives more safety but makes the result smaller. :) However, to avoid the "x" on the screen, we put it 5.

  /*
  Previous frame code:

  function frame() {
    const dt = 1 / FPS;
    angle += 0.5 * Math.PI * dt;  // !!! SLOW ROTATION IS 0.25. FAST IS 0.5.
    clear();
    for (const v of frontVs.concat(backVs)) {
      const rotated = rotate_xz(v, angle);
      const cameraTranslated = translate_z(rotated, cameraOffset);
      point(screen(project(cameraTranslated)));
    }
    for (const f of fs) {
        for (let i = 0; i < f.length; ++i) {
            const a = vs[f[i]];
            const b = vs[f[(i + 1) % f.length]];

            const projectedA = screen(project(translate_z(rotate_xz(a, angle), cameraOffset)
            ));

            const projectedB = screen(project(translate_z(rotate_xz(b, angle), cameraOffset)
            ));

            line(projectedA, projectedB);
        }
    }
    setTimeout(frame, 1000 / FPS);
  }
  */

  function projectToCanvas(vertex) {
    const translated = translate_z(rotate_xz(vertex, angle), cameraOffset);
    const projected = project(translated);

    if (!projected) {
      return null;
    }

    const canvasPoint = screen(projected);

    if (
      !Number.isFinite(canvasPoint.x) ||
      !Number.isFinite(canvasPoint.y) ||
      canvasPoint.x < 0 ||
      canvasPoint.x > game.width ||
      canvasPoint.y < 0 ||
      canvasPoint.y > game.height
    ) {
      return null;
    }

    return canvasPoint;
  }

  function frame() {
    const dt = 1 / FPS;
    angle += 0.5 * Math.PI * dt;
    clear();

    for (const v of frontVs.concat(backVs)) {
      const canvasPoint = projectToCanvas(v);
      if (canvasPoint) {
        point(canvasPoint);
      }
    }

    for (const f of fs) {
      for (let i = 0; i < f.length; ++i) {
        const a = vs[f[i]];
        const b = vs[f[(i + 1) % f.length]];
        const projectedA = projectToCanvas(a);
        const projectedB = projectToCanvas(b);

        if (projectedA && projectedB) {
          line(projectedA, projectedB);
        }
      }
    }

    setTimeout(frame, 1000 / FPS);
  }

  frame();
});

function startRecording() {
  const stream = game.captureStream(60);  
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