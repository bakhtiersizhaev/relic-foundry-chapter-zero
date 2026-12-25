import * as THREE from "three";

export function createStoneTextures() {
  const size = 256;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  ctx.fillStyle = "#3f495c";
  ctx.fillRect(0, 0, size, size);

  // Weathered masonry blocks
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const shade = 58 + ((row * 17 + col * 31) & 15);
      ctx.fillStyle = `rgb(${shade}, ${shade + 9}, ${shade + 22})`;
      ctx.fillRect(x + 2, y + 2, 60, 60);
      ctx.strokeStyle = "rgba(18, 23, 33, 0.72)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, 62, 62);
    }
  }

  // Fine mineral grain
  for (let i = 0; i < 1600; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const alpha = Math.random() * 0.1;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(210,224,244,${alpha})` : `rgba(12,16,26,${alpha})`;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Subtle bronze border inlay
  ctx.strokeStyle = "rgba(196, 134, 68, 0.36)";
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  // Matching bump map
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d");
  bctx.fillStyle = "#909090";
  bctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      bctx.fillStyle = "#b8b8b8";
      bctx.fillRect(x + 3, y + 3, 58, 58);
      bctx.strokeStyle = "#303030";
      bctx.lineWidth = 4;
      bctx.strokeRect(x + 1, y + 1, 62, 62);
    }
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createRuneCircleTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(c, c, 30, c, c, 240);
  grad.addColorStop(0, "rgba(255, 156, 56, 0.25)");
  grad.addColorStop(0.55, "rgba(60, 230, 216, 0.28)");
  grad.addColorStop(0.9, "rgba(60, 230, 216, 0.05)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, 245, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(92, 242, 228, 0.85)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 174, 80, 0.72)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, 168, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric forge ticks & rune notches
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const x1 = c + Math.cos(angle) * 168;
    const y1 = c + Math.sin(angle) * 168;
    const x2 = c + Math.cos(angle) * 210;
    const y2 = c + Math.sin(angle) * 210;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(255, 198, 108, 0.92)" : "rgba(60, 230, 216, 0.75)";
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(60, 230, 216, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const px = c + Math.cos(angle) * 142;
    const py = c + Math.sin(angle) * 142;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVoidVortexTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const c = size / 2;

  const g = ctx.createRadialGradient(c, c, 8, c, c, 120);
  g.addColorStop(0, "rgba(250, 210, 255, 0.95)");
  g.addColorStop(0.28, "rgba(162, 72, 245, 0.85)");
  g.addColorStop(0.68, "rgba(48, 22, 92, 0.65)");
  g.addColorStop(1, "rgba(12, 8, 24, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "rgba(210, 145, 255, 0.65)";
  ctx.lineWidth = 3;
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    for (let t = 0; t < 48; t++) {
      const r = t * 2.2;
      const a = arm * ((Math.PI * 2) / 3) + t * 0.22;
      const px = c + Math.cos(a) * r;
      const py = c + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0c1324) },
      midColor: { value: new THREE.Color(0x1b2944) },
      horizonColor: { value: new THREE.Color(0x3a2a31) },
      bottomColor: { value: new THREE.Color(0x080c15) }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.08, 0.24, h));
        col = mix(col, topColor, smoothstep(0.24, 0.85, h));
        col = mix(bottomColor, col, smoothstep(-0.55, -0.05, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
