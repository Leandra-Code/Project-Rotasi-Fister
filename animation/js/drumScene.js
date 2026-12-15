import * as THREE from 'three';
import { DRUM_PARAMS } from './physicsData.js';
import { createPixelToonMaterial } from './pixelPipeline.js';

/**
 * Create a crisp pixel-art end-cap texture (128x128, NearestFilter) with bold radial
 * safety-yellow & cream wedges + bung plugs so drum rotation omega is unmistakable.
 */
function createDrumCapTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const cx = size / 2;
  const cy = size / 2;

  // Base cobalt blue steel end cap
  ctx.fillStyle = '#2E74C8';
  ctx.fillRect(0, 0, size, size);

  // Outer brushed steel chime ring
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#C4CCD8';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#2E74C8';
  ctx.fill();

  // 4 high-contrast radial sector stripes (alternating yellow & cream)
  const wedges = [
    { start: -0.22, end: 0.22, color: '#F2C82E' },
    { start: Math.PI - 0.22, end: Math.PI + 0.22, color: '#F2C82E' },
    { start: Math.PI / 2 - 0.16, end: Math.PI / 2 + 0.16, color: '#FBF7EA' },
    { start: -Math.PI / 2 - 0.16, end: -Math.PI / 2 + 0.16, color: '#FBF7EA' },
  ];
  for (const w of wedges) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 55, w.start, w.end);
    ctx.closePath();
    ctx.fillStyle = w.color;
    ctx.fill();
  }

  // Rim degree ticks (12 clock ticks)
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    const x1 = cx + Math.cos(ang) * 48;
    const y1 = cy + Math.sin(ang) * 48;
    const x2 = cx + Math.cos(ang) * 55;
    const y2 = cy + Math.sin(ang) * 55;
    ctx.strokeStyle = '#121326';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Dark inner hub + center bolt
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#121326';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#C4CCD8';
  ctx.fill();

  // Two ISO 15750-1 bung plugs
  for (const [bx, by, br] of [[cx + 30, cy - 22, 6], [cx - 30, cy + 22, 4]]) {
    ctx.beginPath();
    ctx.arc(bx, by, br + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#121326';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = '#748099';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Create a procedural pixel-speckled dry concrete ramp surface texture with 0..3 m ticks.
 */
function createConcreteRampTexture() {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Base concrete #9E9A90
  ctx.fillStyle = '#9E9A90';
  ctx.fillRect(0, 0, w, h);

  // Deterministic pixel concrete aggregate stipple
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const px = Math.floor(rand() * (w / 2)) * 2;
    const py = Math.floor(rand() * (h / 2)) * 2;
    ctx.fillStyle = rand() > 0.5 ? '#878379' : '#B5B0A4';
    ctx.fillRect(px, py, 2, 2);
  }

  // Yellow/black safety borders on top and bottom edges of the ramp deck
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? '#F2C82E' : '#121326';
    ctx.fillRect(x, 0, 16, 6);
    ctx.fillRect(x, h - 6, 16, 6);
  }

  // Distance tick lines across deck at 0.5m intervals (L = 3.0 m -> 6 segments)
  ctx.fillStyle = '#FBF7EA';
  for (let m = 1; m < 6; m++) {
    const tx = Math.round((m / 6) * w);
    ctx.fillRect(tx - 1, 8, 2, 10);
    ctx.fillRect(tx - 1, h - 18, 2, 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Create a pixel-art digital inclinometer LCD screen texture (128x64, NearestFilter).
 */
function createInclinometerLcdTexture(thetaDeg, isSlipping) {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#0D1226';
  ctx.fillRect(0, 0, w, h);

  // Outer pixel bezel
  ctx.strokeStyle = isSlipping ? '#E84A36' : '#4BD680';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Header label
  ctx.fillStyle = '#F2C82E';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('INCLINOMETER', w / 2, 18);

  // Angle value
  ctx.fillStyle = isSlipping ? '#FF7A68' : '#3AC8DF';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`${thetaDeg.toFixed(1)}°`, w / 2, 46);

  ctx.fillStyle = '#A9B5D9';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('RES 0.1°', w / 2, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Create a chunky 3D pixel-toon force vector arrow pointing along +Y from origin (0,0,0).
 */
function createForceArrow(colorHex, unlit = true) {
  const group = new THREE.Group();
  const mat = createPixelToonMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveStrength: 0.25,
    unlit,
  });

  // Shaft of unit length 1.0 along +Y
  const shaftGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.0, 8);
  shaftGeo.translate(0, 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, mat);

  // Chunky cone head
  const headGeo = new THREE.ConeGeometry(0.062, 0.14, 8);
  headGeo.translate(0, 0.07, 0);
  const head = new THREE.Mesh(headGeo, mat);

  group.add(shaft, head);

  return {
    group,
    setVector(origin, dirUnit, totalLength) {
      const len = Math.max(0.18, totalLength);
      const headLen = Math.min(0.15, len * 0.42);
      const shaftLen = Math.max(0.04, len - headLen);

      group.position.copy(origin);
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dirUnit,
      );
      group.quaternion.copy(quat);

      shaft.scale.set(1, shaftLen, 1);
      head.position.set(0, shaftLen, 0);
      head.scale.set(1, headLen / 0.14, 1);

      return origin.clone().addScaledVector(dirUnit, len + 0.08);
    },
  };
}

/**
 * Build a dashed line in 3D space.
 */
function createDashedLine(p1, p2, colorHex, dashSize = 0.08, gapSize = 0.06) {
  const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
  const mat = new THREE.LineDashedMaterial({
    color: colorHex,
    dashSize,
    gapSize,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  return line;
}

/**
 * Create a complete 3D inclined-ramp + 200 L steel drum scenario for either 15° or 35°.
 */
export function createDrumScenario({ thetaDeg, isSlipping }) {
  const { r, L, theta_crit_deg } = DRUM_PARAMS;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161836); // Midnight Indigo void

  // Ramp unit vectors in world XY plane (downhill left-to-right)
  const rampUnit = new THREE.Vector3(cosT, -sinT, 0).normalize();
  const normalUnit = new THREE.Vector3(sinT, cosT, 0).normalize();

  const floorY = 0.0;
  const baseClearance = 0.24;
  const pTop = new THREE.Vector3(-0.5 * L * cosT, floorY + baseClearance + L * sinT, 0);
  const pBot = new THREE.Vector3(0.5 * L * cosT, floorY + baseClearance, 0);
  const pMid = pTop.clone().add(pBot).multiplyScalar(0.5);

  // 1. Subtle Warehouse Floor & Background Blueprint Grid
  const floorGeo = new THREE.BoxGeometry(6.2, 0.16, 3.2);
  const floorMat = createPixelToonMaterial({
    color: 0x21254d,
    rimColor: 0x3b4380,
    rimStrength: 0.2,
    ditherSpread: 0.05,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, floorY - 0.08, 0);
  scene.add(floorMesh);

  // Floor safety stripe under ramp
  const gridHelper = new THREE.GridHelper(6.0, 12, 0x2e356b, 0x1c2045);
  gridHelper.position.y = floorY + 0.004;
  scene.add(gridHelper);

  // 2. Inclined Ramp Deck (L = 3.0 m, extended 0.20 m at ends so drum rests on solid concrete at 0% & 100%)
  const rampWidth = 1.04;
  const rampThick = 0.12;
  const deckLength = L + 0.36;
  const rampGroup = new THREE.Group();
  rampGroup.position.copy(pMid);
  rampGroup.rotation.z = -thetaRad;
  scene.add(rampGroup);

  const deckTex = createConcreteRampTexture();
  const deckMat = createPixelToonMaterial({
    color: 0xffffff,
    map: deckTex,
    rimColor: 0xfbf7ea,
    rimStrength: 0.15,
    ditherSpread: 0.04,
  });
  const railMat = createPixelToonMaterial({
    color: 0xf2c82e,
    rimColor: 0xfff6e6,
    rimStrength: 0.28,
  });

  // Main slab positioned so top surface sits exactly at local y = 0
  const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(deckLength, rampThick, rampWidth), deckMat);
  deckMesh.position.set(0, -rampThick / 2, 0);
  rampGroup.add(deckMesh);

  // Steel I-beam side rails positioned slightly below top concrete surface (top = -0.008)
  // so drum-to-concrete tangent contact is 100% unobstructed from side views
  const railGeo = new THREE.BoxGeometry(deckLength + 0.02, 0.14, 0.05);
  for (const zSide of [-rampWidth / 2 - 0.025, rampWidth / 2 + 0.025]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, -0.078, zSide);
    rampGroup.add(rail);
  }

  // Steel support struts under top & mid of ramp down to floorY
  const strutMat = createPixelToonMaterial({ color: 0x5d6e9e, rimStrength: 0.25 });
  for (const frac of [0.08, 0.52, 0.94]) {
    const sx = THREE.MathUtils.lerp(pTop.x, pBot.x, frac);
    const sy = THREE.MathUtils.lerp(pTop.y, pBot.y, frac) - rampThick;
    const h = Math.max(0.05, sy - floorY);
    for (const sz of [-rampWidth * 0.42, rampWidth * 0.42]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), strutMat);
      leg.position.set(sx, floorY + h / 2, sz);
      scene.add(leg);
    }
  }

  // 3. Geometric Angle Wedge & Critical Angle Reference Line at bottom hinge
  const hingePos = pBot.clone().add(new THREE.Vector3(0, -rampThick, rampWidth / 2 + 0.065));
  const arcRadius = 0.95;

  // Horizontal baseline running left from hinge
  const baseLine = createDashedLine(
    hingePos,
    hingePos.clone().add(new THREE.Vector3(-1.35, 0, 0)),
    0xfbf7ea,
    0.07,
    0.05,
  );
  scene.add(baseLine);

  // Critical angle reference dashed line (theta_crit = 30.96 deg)
  const critRad = (theta_crit_deg * Math.PI) / 180;
  const critDir = new THREE.Vector3(-Math.cos(critRad), Math.sin(critRad), 0);
  const critLine = createDashedLine(
    hingePos,
    hingePos.clone().addScaledVector(critDir, 1.35),
    0xe84a36,
    0.06,
    0.04,
  );
  scene.add(critLine);

  // Filled angle sector wedge
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 0);
  wedgeShape.absarc(0, 0, arcRadius, Math.PI - thetaRad, Math.PI, false);
  wedgeShape.closePath();
  const wedgeGeo = new THREE.ShapeGeometry(wedgeShape, 20);
  const wedgeMat = new THREE.MeshBasicMaterial({
    color: isSlipping ? 0xe84a36 : 0x3ac8df,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });
  const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
  wedgeMesh.position.copy(hingePos);
  scene.add(wedgeMesh);

  // 4. 200 L ISO 15750-1 Steel Drum (r = 0.29 m, length = 0.86 m)
  const drumLength = 0.86;
  const drumRoot = new THREE.Group();
  scene.add(drumRoot);

  const drumSpinGroup = new THREE.Group();
  drumRoot.add(drumSpinGroup);

  const shellMat = createPixelToonMaterial({
    color: 0x2e74c8,
    rimColor: 0xcfe2ff,
    rimStrength: 0.45,
    ditherSpread: 0.11,
  });
  const hoopMat = createPixelToonMaterial({
    color: 0xf2c82e,
    rimColor: 0xfff6e6,
    rimStrength: 0.35,
    ditherSpread: 0.08,
  });
  const chimeMat = createPixelToonMaterial({
    color: 0xc4ccd8,
    rimColor: 0xffffff,
    rimStrength: 0.4,
    ditherSpread: 0.08,
  });
  const capMat = createPixelToonMaterial({
    color: 0xffffff,
    map: createDrumCapTexture(),
    rimColor: 0xfff6e6,
    rimStrength: 0.25,
    ditherSpread: 0.04,
  });

  // Main cylindrical barrel aligned along Z axis (outermost rolling radius = exact r = 0.290 m)
  const barrelGeo = new THREE.CylinderGeometry(r - 0.008, r - 0.008, drumLength, 28, 1, false);
  barrelGeo.rotateX(Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, shellMat);
  drumSpinGroup.add(barrelMesh);

  // Raised W-bead rolling hoops (outer radius = exact r = 0.290 m so rim is tangent to concrete deck)
  const hoopGeo = new THREE.CylinderGeometry(r, r, 0.045, 28, 1, true);
  hoopGeo.rotateX(Math.PI / 2);
  for (const hz of [-0.15, 0.15]) {
    const hoop = new THREE.Mesh(hoopGeo, hoopMat);
    hoop.position.z = hz;
    drumSpinGroup.add(hoop);
  }

  // End chimes (Brushed Steel, outer radius = exact r = 0.290 m)
  const chimeGeo = new THREE.TorusGeometry(r - 0.010, 0.010, 8, 28);
  for (const cz of [-drumLength / 2 + 0.01, drumLength / 2 - 0.01]) {
    const chime = new THREE.Mesh(chimeGeo, chimeMat);
    chime.position.z = cz;
    drumSpinGroup.add(chime);
  }

  // Front and back textured caps with radial stripes for unmistakable omega readability
  const capGeo = new THREE.CircleGeometry(r - 0.010, 28);
  const frontCap = new THREE.Mesh(capGeo, capMat);
  frontCap.position.z = drumLength / 2 + 0.003;
  const backCap = new THREE.Mesh(capGeo, capMat);
  backCap.rotation.y = Math.PI;
  backCap.position.z = -drumLength / 2 - 0.003;
  drumSpinGroup.add(frontCap, backCap);

  // Dark pixel contact shadow strip anchored directly on ramp surface under drum
  const shadowGeo = new THREE.PlaneGeometry(0.46, drumLength * 1.06);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x121326,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.z = -thetaRad;
  scene.add(contactShadow);

  // 5. Regime-Specific Contact Effects
  // 5A. Pure Rolling (15 deg): Cyan grip-lock tick markers spaced at exact quarter-turn arc lengths (pi/2 * r)
  const gripTicks = [];
  if (!isSlipping) {
    const tickGeo = new THREE.BoxGeometry(0.032, 0.012, drumLength * 0.94);
    const tickMat = createPixelToonMaterial({
      color: 0x3ac8df,
      emissive: 0x3ac8df,
      emissiveStrength: 0.45,
      unlit: true,
    });
    const quarterTurn = 0.5 * Math.PI * r; // 0.45553 m
    for (let sTick = 0.0; sTick <= L + 0.001; sTick += quarterTurn) {
      const tick = new THREE.Mesh(tickGeo, tickMat);
      const pos = pTop.clone().addScaledVector(rampUnit, sTick).addScaledVector(normalUnit, 0.007);
      tick.position.copy(pos);
      tick.rotation.z = -thetaRad;
      tick.visible = false;
      scene.add(tick);
      gripTicks.push({ mesh: tick, s: sTick });
    }
  }

  // 5B. Slipping (35 deg): Emissive thermal skid trail + square pixel friction sparks
  let skidTrail = null;
  let sparksInstanced = null;
  const sparkCount = 48;
  const sparkState = [];

  if (isSlipping) {
    // Thermal skid trail (stretched dynamically from x=0 to x(t))
    const trailGeo = new THREE.PlaneGeometry(1.0, drumLength * 0.88);
    trailGeo.rotateX(-Math.PI / 2);
    trailGeo.translate(0.5, 0, 0); // anchored at s=0, scales along +X
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xe84a36,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    skidTrail = new THREE.Mesh(trailGeo, trailMat);
    skidTrail.position.copy(pTop).addScaledVector(normalUnit, 0.009);
    skidTrail.rotation.z = -thetaRad;
    scene.add(skidTrail);

    // Pixel sparks InstancedMesh
    const sparkGeo = new THREE.BoxGeometry(0.036, 0.036, 0.036);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    sparksInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparksInstanced.frustumCulled = false;

    const palette = [
      new THREE.Color(0xfff6e6),
      new THREE.Color(0xffae42),
      new THREE.Color(0xe84a36),
    ];
    for (let i = 0; i < sparkCount; i++) {
      sparksInstanced.setColorAt(i, palette[i % palette.length]);
      sparkState.push({
        active: false,
        age: 0,
        life: 0.35,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        zOff: 0,
      });
    }
    if (sparksInstanced.instanceColor) sparksInstanced.instanceColor.needsUpdate = true;
    scene.add(sparksInstanced);
  }

  // 6. Crisp 3D Force Vector Arrows (mg, Normal N, Friction f) — Scene 1: Dynamics Group
  const dynamicsGroup = new THREE.Group();
  scene.add(dynamicsGroup);

  const arrowMg = createForceArrow(0xe6eefa, true);
  const arrowN = createForceArrow(0x3ac8df, true);
  const arrowF = createForceArrow(0xe84a36, true);
  dynamicsGroup.add(arrowMg.group, arrowN.group, arrowF.group);

  // 7. Experimental Validation Rig — Scene 2: Instrumentation Group
  const instrumentationGroup = new THREE.Group();
  instrumentationGroup.visible = false;
  scene.add(instrumentationGroup);

  const housingMat = createPixelToonMaterial({ color: 0x21254d, rimColor: 0x5d6e9e, rimStrength: 0.35 });
  const bracketMat = createPixelToonMaterial({ color: 0xf2c82e, rimColor: 0xfff6e6, rimStrength: 0.3 });
  const postMat = createPixelToonMaterial({ color: 0x748099, rimColor: 0xcfe2ff, rimStrength: 0.35 });

  // 7A. Digital Inclinometer mounted on front ramp rail at s = 1.50 m
  const incGroup = new THREE.Group();
  const incPos = pTop
    .clone()
    .addScaledVector(rampUnit, L * 0.5)
    .addScaledVector(normalUnit, -0.05)
    .add(new THREE.Vector3(0, 0, rampWidth / 2 + 0.08));
  incGroup.position.copy(incPos);
  incGroup.rotation.z = -thetaRad;
  instrumentationGroup.add(incGroup);

  const incBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), housingMat);
  const incBracket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.06), bracketMat);
  incBracket.position.set(0, -0.10, -0.02);
  const incLcdMat = new THREE.MeshBasicMaterial({
    map: createInclinometerLcdTexture(thetaDeg, isSlipping),
  });
  const incLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.15), incLcdMat);
  incLcd.position.set(0, 0, 0.042);
  incGroup.add(incBody, incBracket, incLcd);

  // 7B. Two Optical Photogates (PG-1 at x = 0.0 m, PG-2 at x = 3.0 m)
  function createPhotogate(sPos) {
    const gateGroup = new THREE.Group();
    const baseCenter = pTop.clone().addScaledVector(rampUnit, sPos);
    gateGroup.position.copy(baseCenter);
    gateGroup.rotation.z = -thetaRad;
    instrumentationGroup.add(gateGroup);

    const zPost = rampWidth / 2 + 0.07;
    const postHeight = 0.54;

    const ledMat = new THREE.MeshBasicMaterial({ color: 0x4bd680 });
    for (const sideZ of [-zPost, zPost]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, postHeight, 0.055), postMat);
      post.position.set(0, postHeight / 2 - 0.06, sideZ);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.07), housingMat);
      head.position.set(0, r, sideZ);

      const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), ledMat);
      led.position.set(0, postHeight - 0.04, sideZ);

      gateGroup.add(post, head, led);
    }

    // Visible laser beam spanning across ramp at axle height y = r
    const beamGeo = new THREE.CylinderGeometry(0.011, 0.011, zPost * 2 - 0.04, 8);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x4bd680 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, r, 0);
    gateGroup.add(beam);

    return {
      group: gateGroup,
      beam,
      beamMat,
      ledMat,
      anchor: baseCenter.clone().addScaledVector(normalUnit, postHeight + 0.08),
    };
  }

  const pg1 = createPhotogate(0.0);
  const pg2 = createPhotogate(L);

  // 7C. IR Optical Tachometer pointing at drum's reflective strips near bottom of ramp (s = 2.62 m)
  const tachoS = 2.62;
  const tachoGroup = new THREE.Group();
  const tachoBase = pTop.clone().addScaledVector(rampUnit, tachoS);
  tachoGroup.position.copy(tachoBase);
  tachoGroup.rotation.z = -thetaRad;
  instrumentationGroup.add(tachoGroup);

  const tachoZ = rampWidth / 2 + 0.30;
  const tachoArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.28), bracketMat);
  tachoArm.position.set(0, -0.04, rampWidth / 2 + 0.14);
  const tachoStalk = new THREE.Mesh(new THREE.BoxGeometry(0.05, r + 0.04, 0.05), postMat);
  tachoStalk.position.set(0, (r - 0.04) / 2, tachoZ);
  const tachoHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.13), housingMat);
  tachoHead.position.set(0, r, tachoZ);

  const irLedMat = new THREE.MeshBasicMaterial({ color: 0xff3e8a });
  const irLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), irLedMat);
  irLed.position.set(0, r + 0.065, tachoZ);

  // IR beam pointing from tachometer lens (tachoZ - 0.06) to drum front reflective cap (drumLength/2 = 0.43)
  const beamSpan = (tachoZ - 0.06) - (drumLength / 2 + 0.01);
  const irBeamGeo = new THREE.CylinderGeometry(0.008, 0.018, beamSpan, 8);
  irBeamGeo.rotateX(Math.PI / 2);
  const irBeamMat = new THREE.MeshBasicMaterial({
    color: 0xff3e8a,
    transparent: true,
    opacity: 0.55,
  });
  const irBeam = new THREE.Mesh(irBeamGeo, irBeamMat);
  irBeam.position.set(0, r, drumLength / 2 + 0.01 + beamSpan / 2);

  tachoGroup.add(tachoArm, tachoStalk, tachoHead, irLed, irBeam);

  const labelAnchors = {
    mg: new THREE.Vector3(),
    N: new THREE.Vector3(),
    f: new THREE.Vector3(),
    drumTop: new THREE.Vector3(),
    contact: new THREE.Vector3(),
    inc: incPos.clone().addScaledVector(normalUnit, -0.14),
    pg1: pg1.anchor,
    pg2: pg2.anchor,
    tacho: tachoBase.clone().addScaledVector(normalUnit, r + 0.16).add(new THREE.Vector3(0, 0, tachoZ)),
  };

  let sceneMode = 'dynamics';
  function setSceneMode(mode) {
    sceneMode = mode;
    const isInst = mode === 'instrumentation';
    dynamicsGroup.visible = !isInst;
    instrumentationGroup.visible = isInst;
  }

  const dummyObj = new THREE.Object3D();
  const downDir = new THREE.Vector3(0, -1, 0);
  const upRampDir = rampUnit.clone().negate();

  let prevX = -1;

  function updateFromState(state, dtReal, isPlaying) {
    const jumped = prevX >= 0 && Math.abs(state.x - prevX) > 0.12;
    prevX = state.x;

    const pContact = pTop.clone().addScaledVector(rampUnit, state.x);
    const pCenter = pContact.clone().addScaledVector(normalUnit, r);

    drumRoot.position.copy(pCenter);
    // Align initial radial spoke perpendicular to ramp (-thetaRad), then roll clockwise (-state.phi)
    drumSpinGroup.rotation.z = -thetaRad - state.phi;

    contactShadow.position.copy(pContact).addScaledVector(normalUnit, 0.004);

    // Place 3D force vector arrows strictly in front of the near ramp rail (z = 0.58 > 0.545)
    // so mg, N, and f are never occluded by the yellow side rail!
    const zArrow = rampWidth / 2 + 0.065;
    const mgOrigin = pCenter.clone().add(new THREE.Vector3(0, 0, zArrow));
    const contactFront = pContact.clone().add(new THREE.Vector3(0, 0, zArrow));

    // Proportional readable force scaling
    const lenMg = 0.54;
    const lenN = lenMg * (state.N / state.mg);
    const lenF = 0.22 + 0.34 * (state.fFriction / 60.0);

    labelAnchors.mg.copy(arrowMg.setVector(mgOrigin, downDir, lenMg)).add(new THREE.Vector3(0.24, 0.08, 0));
    labelAnchors.N.copy(arrowN.setVector(contactFront, normalUnit, lenN)).addScaledVector(normalUnit, 0.14);
    labelAnchors.f.copy(
      arrowF.setVector(
        contactFront.clone().addScaledVector(normalUnit, 0.025),
        upRampDir,
        lenF,
      ),
    ).addScaledVector(normalUnit, 0.14);
    labelAnchors.drumTop.copy(pCenter).add(new THREE.Vector3(0, r + 0.12, 0));
    labelAnchors.contact.copy(pContact);

    // Pure rolling cyan contact ticks
    if (!isSlipping) {
      for (const tObj of gripTicks) {
        tObj.mesh.visible = state.x >= tObj.s - 0.01;
      }
    }

    // Slipping thermal skid trail & pixel sparks
    if (isSlipping && skidTrail && sparksInstanced) {
      const trailLen = Math.max(0.001, state.x);
      skidTrail.scale.set(trailLen, 1, 1);
      const heatRatio = Math.min(1.0, state.E_loss / 55.37);
      skidTrail.material.opacity = state.x > 0.02 ? 0.25 + 0.55 * heatRatio : 0.0;

      const emitIntensity = !state.finished && state.slipV > 0.05 ? Math.min(1.0, state.slipV / 2.3) : 0.0;

      // On timeline scrub / seek jump (or paused mid-slip), seed a crisp spark fan right at pContact
      if (jumped || (!isPlaying && emitIntensity > 0)) {
        for (let i = 0; i < sparkCount; i++) {
          const sp = sparkState[i];
          if (emitIntensity > 0 && i % 2 === 0) {
            sp.active = true;
            sp.age = 0.04 + ((i >> 1) % 8) * 0.032;
            sp.life = 0.34;
            sp.zOff = -0.10 + ((i >> 1) % 6) * 0.11;
            const upSpeed = 0.95 + ((i >> 1) % 5) * 0.28 * emitIntensity;
            const outSpeed = 0.45 + ((i >> 1) % 4) * 0.20;
            sp.vel.copy(upRampDir).multiplyScalar(upSpeed).addScaledVector(normalUnit, outSpeed);
            sp.pos.copy(pContact)
              .add(new THREE.Vector3(0, 0, sp.zOff))
              .addScaledVector(normalUnit, 0.025)
              .addScaledVector(sp.vel, sp.age);
            sp.pos.y -= 0.5 * 3.8 * sp.age * sp.age;
          } else {
            sp.active = false;
          }
        }
      }

      for (let i = 0; i < sparkCount; i++) {
        const sp = sparkState[i];
        if (!sp.active && emitIntensity > 0 && isPlaying && Math.random() < 0.38 * emitIntensity) {
          sp.active = true;
          sp.age = 0;
          sp.life = 0.22 + Math.random() * 0.26;
          sp.zOff = (Math.random() - 0.5) * (drumLength * 0.78);
          sp.pos.copy(pContact).add(new THREE.Vector3(0, 0, sp.zOff)).addScaledVector(normalUnit, 0.02);

          // Eject sparks up-ramp and slightly away from deck
          const upSpeed = 0.8 + Math.random() * 1.4 * emitIntensity;
          const outSpeed = 0.35 + Math.random() * 0.75;
          sp.vel
            .copy(upRampDir)
            .multiplyScalar(upSpeed)
            .addScaledVector(normalUnit, outSpeed);
        }

        if (sp.active) {
          if (isPlaying) {
            sp.age += dtReal;
            sp.vel.y -= 3.8 * dtReal;
            sp.pos.addScaledVector(sp.vel, dtReal);
          }
          if (sp.age >= sp.life) {
            sp.active = false;
            dummyObj.scale.set(0, 0, 0);
          } else {
            const s = 1.0 - sp.age / sp.life;
            dummyObj.position.copy(sp.pos);
            dummyObj.rotation.set(0, 0, sp.age * 8.0);
            dummyObj.scale.setScalar(0.75 + s * 0.75);
          }
        } else {
          dummyObj.scale.set(0, 0, 0);
          dummyObj.position.set(0, -10, 0);
        }
        dummyObj.updateMatrix();
        sparksInstanced.setMatrixAt(i, dummyObj.matrix);
      }
      sparksInstanced.instanceMatrix.needsUpdate = true;
    }

    // 7. Update Scene 2 Experimental Instrumentation Beams & Telemetry
    const pg1Triggered = state.x <= r + 0.04;
    const pg2Triggered = state.x >= L - r - 0.04;

    if (pg1Triggered) {
      pg1.beamMat.color.setHex(0xfff6e6);
      pg1.beam.scale.set(2.3, 1, 2.3);
      pg1.ledMat.color.setHex(0xffae42);
    } else {
      pg1.beamMat.color.setHex(0x4bd680);
      pg1.beam.scale.set(1.0, 1, 1.0);
      pg1.ledMat.color.setHex(0x4bd680);
    }

    if (pg2Triggered) {
      pg2.beamMat.color.setHex(0xfff6e6);
      pg2.beam.scale.set(2.5, 1, 2.5);
      pg2.ledMat.color.setHex(0xe84a36);
    } else {
      pg2.beamMat.color.setHex(0x4bd680);
      pg2.beam.scale.set(1.0, 1, 1.0);
      pg2.ledMat.color.setHex(0x4bd680);
    }

    const irActive = state.x >= 2.05;
    // 4 reflective radial strips on end cap sweep past IR beam every 90 deg (cos(4*phi) > 0.45)
    const irPulse = irActive && Math.cos(4.0 * state.phi) > 0.45;
    if (irPulse) {
      irBeamMat.color.setHex(0xfff6e6);
      irBeamMat.opacity = 0.96;
      irBeam.scale.set(2.2, 2.2, 1.0);
      irLedMat.color.setHex(0xffae42);
    } else if (irActive) {
      irBeamMat.color.setHex(0xff3e8a);
      irBeamMat.opacity = 0.80;
      irBeam.scale.set(1.3, 1.3, 1.0);
      irLedMat.color.setHex(0xff3e8a);
    } else {
      irBeamMat.color.setHex(0x9e2959);
      irBeamMat.opacity = 0.35;
      irBeam.scale.set(0.85, 0.85, 1.0);
      irLedMat.color.setHex(0x5d6e9e);
    }

    // Experimental validation outputs matching paper/main.tex
    const vMeas = state.finished ? (2.0 * L) / state.tEnd : state.t > 0.001 ? state.v : 0.0;
    const omegaMeasR = irActive ? state.omegaR : 0.0;
    const slipMeas = irActive ? Math.abs(vMeas - omegaMeasR) : 0.0;
    const slipDetected = irActive && slipMeas > 0.05;

    return {
      pg1Triggered,
      pg2Triggered,
      irActive,
      irPulse,
      tMeas: state.t,
      vMeas,
      omegaMeasR,
      slipMeas,
      slipDetected,
    };
  }

  return {
    scene,
    thetaDeg,
    isSlipping,
    pTop,
    pBot,
    pMid,
    rampUnit,
    normalUnit,
    labelAnchors,
    setSceneMode,
    updateFromState,
  };
}
