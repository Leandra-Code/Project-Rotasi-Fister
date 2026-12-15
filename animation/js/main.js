import * as THREE from 'three';
import { loadSimulationDatasets } from './physicsData.js';
import { PixelViewportRenderer } from './pixelPipeline.js';
import { createDrumScenario } from './drumScene.js';
import { CameraDirector } from './cameraDirector.js';

/**
 * Main entry point for the 16:9 widescreen split-screen 200 L Steel Drum Dynamics app.
 */
async function init() {
  const urlParams = new URLSearchParams(window.location.search);
  const isExportMode = urlParams.get('export') === '1';
  const initialScene = urlParams.get('scene') === 'instrumentation' ? 'instrumentation' : 'dynamics';

  const stage = document.getElementById('stage');
  const canvas = document.getElementById('gl-canvas');
  const loadingOverlay = document.getElementById('loading-overlay');

  if (isExportMode) {
    document.body.classList.add('export-mode');
    stage.classList.add('export-mode');
  }

  const els = {
    speedPill: document.getElementById('speed-pill'),
    shotPill: document.getElementById('shot-pill'),
    bannerBadge: document.getElementById('banner-badge'),
    bannerTitle: document.getElementById('banner-title'),
    bannerSub: document.getElementById('banner-sub'),
    globalTime: document.getElementById('global-time'),
    btnPlay: document.getElementById('btn-play'),
    btnReplay: document.getElementById('btn-replay'),
    btnScene1: document.getElementById('btn-scene-1'),
    btnScene2: document.getElementById('btn-scene-2'),
    btnAutoCam: document.getElementById('btn-autocam'),
    btnResetCam: document.getElementById('btn-reset-cam'),
    speedBtns: Array.from(document.querySelectorAll('.speed-btn')),
    scrubberTrack: document.getElementById('scrubber-track'),
    scrubberFill: document.getElementById('scrubber-fill'),
    scrubberTime: document.getElementById('scrubber-time'),
    paneLeft: document.getElementById('pane-left'),
    paneRight: document.getElementById('pane-right'),
    pop15: document.getElementById('pop-15'),
    pop35: document.getElementById('pop-35'),
    val15t: document.getElementById('val-15-t'),
    val15v: document.getElementById('val-15-v'),
    val15wr: document.getElementById('val-15-wr'),
    val15slip: document.getElementById('val-15-slip'),
    val15eloss: document.getElementById('val-15-eloss'),
    bar15trans: document.getElementById('bar-15-trans'),
    bar15rot: document.getElementById('bar-15-rot'),
    bar15loss: document.getElementById('bar-15-loss'),
    en15legend: document.getElementById('en-15-legend'),
    tag15mg: document.getElementById('tag-15-mg'),
    tag15n: document.getElementById('tag-15-n'),
    tag15f: document.getElementById('tag-15-f'),
    tag15pg1: document.getElementById('tag-15-pg1'),
    tag15inc: document.getElementById('tag-15-inc'),
    tag15pg2: document.getElementById('tag-15-pg2'),
    tag15tacho: document.getElementById('tag-15-tacho'),
    inst15t: document.getElementById('inst-15-t'),
    inst15v: document.getElementById('inst-15-v'),
    inst15wr: document.getElementById('inst-15-wr'),
    inst15slip: document.getElementById('inst-15-slip'),
    inst15det: document.getElementById('inst-15-det'),
    chip15pg1: document.getElementById('chip-15-pg1'),
    chip15pg2: document.getElementById('chip-15-pg2'),
    chip15ir: document.getElementById('chip-15-ir'),
    val35t: document.getElementById('val-35-t'),
    val35v: document.getElementById('val-35-v'),
    val35wr: document.getElementById('val-35-wr'),
    val35slip: document.getElementById('val-35-slip'),
    val35eloss: document.getElementById('val-35-eloss'),
    bar35trans: document.getElementById('bar-35-trans'),
    bar35rot: document.getElementById('bar-35-rot'),
    bar35loss: document.getElementById('bar-35-loss'),
    en35legend: document.getElementById('en-35-legend'),
    tag35mg: document.getElementById('tag-35-mg'),
    tag35n: document.getElementById('tag-35-n'),
    tag35f: document.getElementById('tag-35-f'),
    tag35pg1: document.getElementById('tag-35-pg1'),
    tag35inc: document.getElementById('tag-35-inc'),
    tag35pg2: document.getElementById('tag-35-pg2'),
    tag35tacho: document.getElementById('tag-35-tacho'),
    inst35t: document.getElementById('inst-35-t'),
    inst35v: document.getElementById('inst-35-v'),
    inst35wr: document.getElementById('inst-35-wr'),
    inst35slip: document.getElementById('inst-35-slip'),
    inst35det: document.getElementById('inst-35-det'),
    chip35pg1: document.getElementById('chip-35-pg1'),
    chip35pg2: document.getElementById('chip-35-pg2'),
    chip35ir: document.getElementById('chip-35-ir'),
  };

  let datasets;
  try {
    datasets = await loadSimulationDatasets();
  } catch (err) {
    loadingOverlay.querySelector('.loading-card').textContent =
      `ERROR LOADING .DAT FILES: ${err.message}`;
    return;
  }
  loadingOverlay.classList.add('is-hidden');

  const { case15, case35 } = datasets;
  const maxPhysTime = Math.max(case15.tEnd, case35.tEnd); // 2.173492 s

  // Renderer setup (antialias off for authentic pixel-3D edges per style_guide.md)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;

  const pixelRenderer = new PixelViewportRenderer(renderer, 4);
  const scenario15 = createDrumScenario({ thetaDeg: 15.0, isSlipping: false });
  const scenario35 = createDrumScenario({ thetaDeg: 35.0, isSlipping: true });
  const director = new CameraDirector(canvas, scenario15, scenario35);

  // Playback state: 0.25x slow-mo gives ~12.5s total demo (1.2s pre-roll + 8.7s run + 2.6s hold)
  const PRE_ROLL_SCREEN = 1.2;
  const POST_HOLD_SCREEN = 2.6;

  const playback = {
    playing: true,
    speed: 0.25,
    demoElapsed: 0.0,
    totalDemoDuration() {
      return PRE_ROLL_SCREEN + maxPhysTime / this.speed + POST_HOLD_SCREEN;
    },
  };

  const hudTop = 74;
  const hudBottom = isExportMode ? 0 : 48;

  let stageCssW = 1280;
  let stageCssH = 720;

  function handleResize() {
    const rect = stage.getBoundingClientRect();
    stageCssW = Math.max(320, Math.round(rect.width));
    stageCssH = Math.max(180, Math.round(rect.height));

    renderer.setSize(stageCssW, stageCssH, false);

    const paneW = stageCssW * 0.5;
    const paneH = Math.max(100, stageCssH - hudTop - hudBottom);

    pixelRenderer.setViewportSize(paneW, paneH);
    director.setAspect(paneW / paneH);
  }
  handleResize();
  window.addEventListener('resize', handleResize);

  function setSpeed(newSpeed) {
    const prevPhysT = Math.max(0, playback.demoElapsed - PRE_ROLL_SCREEN) * playback.speed;
    playback.speed = newSpeed;
    playback.demoElapsed = PRE_ROLL_SCREEN + prevPhysT / newSpeed;
    if (playback.demoElapsed > playback.totalDemoDuration()) {
      playback.demoElapsed = 0;
    }

    els.speedBtns.forEach((b) => {
      b.classList.toggle('is-active', Number.parseFloat(b.dataset.speed) === newSpeed);
    });

    if (newSpeed === 1) {
      els.speedPill.textContent = 'REAL SPEED (1x)';
      els.speedPill.className = 'speed-pill is-real';
    } else if (newSpeed === 0.5) {
      els.speedPill.textContent = '2x SLOWER (0.5x)';
      els.speedPill.className = 'speed-pill is-slow';
    } else {
      els.speedPill.textContent = '4x SLOWER (0.25x)';
      els.speedPill.className = 'speed-pill is-slow';
    }
  }

  function togglePlay() {
    playback.playing = !playback.playing;
    els.btnPlay.textContent = playback.playing ? 'PAUSE' : 'PLAY';
    els.btnPlay.classList.toggle('btn-primary', playback.playing);
  }

  function replay() {
    playback.demoElapsed = 0.0;
    playback.playing = true;
    els.btnPlay.textContent = 'PAUSE';
    els.btnPlay.classList.add('btn-primary');
  }

  els.btnPlay.addEventListener('click', togglePlay);
  els.btnReplay.addEventListener('click', replay);

  els.speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setSpeed(Number.parseFloat(btn.dataset.speed));
    });
  });

  let sceneMode = 'dynamics';

  function setSceneMode(mode) {
    sceneMode = mode === 'instrumentation' ? 'instrumentation' : 'dynamics';
    const isInst = sceneMode === 'instrumentation';

    stage.classList.toggle('mode-instrumentation', isInst);
    scenario15.setSceneMode(sceneMode);
    scenario35.setSceneMode(sceneMode);
    director.setSceneMode(sceneMode);

    els.btnScene1.classList.toggle('is-active', !isInst);
    els.btnScene2.classList.toggle('is-active', isInst);

    if (isInst) {
      els.bannerBadge.textContent = 'SCENE 2';
      els.bannerTitle.textContent = 'EXPERIMENTAL VALIDATION INSTRUMENTATION';
      els.bannerSub.innerHTML =
        'Digital Inclinometer (0.1°) + Dual Photogates (x=0, 3.0 m) + IR Optical Tachometer';
    } else {
      els.bannerBadge.textContent = '15° vs 35°';
      els.bannerTitle.textContent = '200 L STEEL DRUM UNLOADING DYNAMICS';
      els.bannerSub.innerHTML =
        'ISO 15750-1 (r = 0.29 m, L = 3.0 m, k = 1.00, μ<sub>s</sub> = 0.30, θ<sub>crit</sub> = 30.96°)';
    }
  }

  els.btnScene1.addEventListener('click', () => setSceneMode('dynamics'));
  els.btnScene2.addEventListener('click', () => setSceneMode('instrumentation'));

  els.btnAutoCam.addEventListener('click', () => {
    const next = !director.autoCamera;
    director.setAutoCamera(next);
    els.btnAutoCam.textContent = `AUTO-CAM: ${next ? 'ON' : 'OFF'}`;
    els.btnAutoCam.classList.toggle('is-active', next);
    els.btnResetCam.hidden = next;
  });

  els.btnResetCam.addEventListener('click', () => {
    director.resetManualViews();
  });

  function scrubFromPointer(ev) {
    const rect = els.scrubberTrack.getBoundingClientRect();
    const frac = THREE.MathUtils.clamp((ev.clientX - rect.left) / rect.width, 0, 1);
    playback.demoElapsed = frac * playback.totalDemoDuration();
    renderFrame(0, true);
  }
  let scrubbing = false;
  els.scrubberTrack.addEventListener('pointerdown', (ev) => {
    scrubbing = true;
    scrubFromPointer(ev);
  });
  window.addEventListener('pointermove', (ev) => {
    if (scrubbing) scrubFromPointer(ev);
  });
  window.addEventListener('pointerup', () => {
    scrubbing = false;
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space') {
      ev.preventDefault();
      togglePlay();
    } else if (ev.key === 'r' || ev.key === 'R') {
      replay();
    } else if (ev.key === '1') {
      setSceneMode('dynamics');
    } else if (ev.key === '2') {
      setSceneMode('instrumentation');
    }
  });

  /**
   * Project a 3D world point onto a split-screen pane overlay with safe clamping.
   */
  const projVec = new THREE.Vector3();
  function computeProjectedPos(worldPos, camera, paneEl) {
    const w = paneEl.clientWidth;
    const h = paneEl.clientHeight;
    projVec.copy(worldPos).project(camera);

    if (projVec.z > 1) {
      return { visible: false, x: 0, y: 0 };
    }

    const px = (projVec.x * 0.5 + 0.5) * w;
    const py = (-projVec.y * 0.5 + 0.5) * h;

    return {
      visible: true,
      x: THREE.MathUtils.clamp(px, 46, w - 46),
      y: THREE.MathUtils.clamp(py, 48, h - 106),
    };
  }

  function placeForceTagsGroup(entries, camera, paneEl) {
    const h = paneEl.clientHeight;
    const positions = entries.map(([el, worldPos]) => ({
      el,
      ...computeProjectedPos(worldPos, camera, paneEl),
    }));

    // Pairwise vertical separation if any two force tags get too close
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const a = positions[i];
        const b = positions[j];
        if (!a.visible || !b.visible) continue;
        if (Math.abs(a.x - b.x) < 74 && Math.abs(a.y - b.y) < 25) {
          const shift = 14;
          if (a.y <= b.y) {
            a.y = Math.max(48, a.y - shift);
            b.y = Math.min(h - 106, b.y + shift);
          } else {
            b.y = Math.max(48, b.y - shift);
            a.y = Math.min(h - 106, a.y + shift);
          }
        }
      }
    }

    for (const p of positions) {
      if (!p.visible) {
        p.el.style.opacity = '0';
      } else {
        p.el.style.opacity = '1';
        p.el.style.left = `${p.x.toFixed(1)}px`;
        p.el.style.top = `${p.y.toFixed(1)}px`;
      }
    }
  }

  function updateSensorChips(inst, pg1Tag, pg2Tag, irTag, pg1Chip, pg2Chip, irChip, slipEl, detEl, tEl, vEl, wrEl) {
    tEl.textContent = `${inst.tMeas.toFixed(4)} s`;
    vEl.textContent = `${inst.vMeas.toFixed(4)} m/s`;
    wrEl.textContent = inst.irActive ? `${inst.omegaMeasR.toFixed(4)} m/s` : 'WAIT IR';
    slipEl.textContent = inst.irActive ? `${inst.slipMeas.toFixed(4)} m/s` : '---';

    if (!inst.irActive) {
      detEl.textContent = 'ARMED';
      detEl.className = 'm-val';
    } else if (inst.slipDetected) {
      detEl.textContent = 'SLIP > 2uc!';
      detEl.className = 'm-val val-red';
    } else {
      detEl.textContent = 'NO SLIP';
      detEl.className = 'm-val val-safe';
    }

    pg1Tag.classList.toggle('is-trig', inst.pg1Triggered);
    pg2Tag.classList.toggle('is-trig', inst.pg2Triggered);
    irTag.classList.toggle('is-pulse', inst.irPulse);

    pg1Chip.textContent = inst.pg1Triggered ? 'PG-1: TRIG!' : 'PG-1: PASS';
    pg1Chip.className = `s-chip ${inst.pg1Triggered ? 'chip-trig' : 'chip-ok'}`;

    pg2Chip.textContent = inst.pg2Triggered ? 'PG-2: LOCK!' : 'PG-2: ARMED';
    pg2Chip.className = `s-chip ${inst.pg2Triggered ? 'chip-trig' : ''}`;

    if (inst.irPulse) {
      irChip.textContent = 'IR TACHO: PULSE!';
      irChip.className = 's-chip chip-ir-pulse';
    } else if (inst.irActive) {
      irChip.textContent = 'IR TACHO: ACTIVE';
      irChip.className = 's-chip chip-ir-active';
    } else {
      irChip.textContent = 'IR TACHO: STANDBY';
      irChip.className = 's-chip';
    }
  }

  function updatePaneHUD(st15, st35, inst15, inst35, cam15, cam35, physTime) {
    const totalDemo = playback.totalDemoDuration();
    els.globalTime.textContent = `${Math.min(physTime, maxPhysTime).toFixed(4)} s`;
    els.shotPill.textContent = director.activeShotName;

    const progressPct = (playback.demoElapsed / totalDemo) * 100;
    els.scrubberFill.style.width = `${progressPct.toFixed(2)}%`;
    els.scrubberTime.textContent = `${playback.demoElapsed.toFixed(1)}s / ${totalDemo.toFixed(1)}s`;

    // Left Pane (15 deg Pure Rolling)
    els.val15t.textContent = `${st15.t.toFixed(4)} s`;
    els.val15v.textContent = `${st15.v.toFixed(4)} m/s`;
    els.val15wr.textContent = `${st15.omegaR.toFixed(4)} m/s`;
    els.val15slip.textContent = `${st15.slipV.toFixed(4)} m/s`;
    els.val15eloss.textContent = `${st15.E_loss.toFixed(2)} J`;

    els.bar15trans.style.width = `${((st15.K_trans / st15.E0) * 100).toFixed(2)}%`;
    els.bar15rot.style.width = `${((st15.K_rot / st15.E0) * 100).toFixed(2)}%`;
    els.bar15loss.style.width = '0%';
    els.en15legend.textContent = `Ktr ${st15.K_trans.toFixed(1)} J · Krot ${st15.K_rot.toFixed(1)} J`;

    els.pop15.classList.toggle('is-visible', st15.v > 0.08 && !st15.finished);

    // Right Pane (35 deg Slipping)
    els.val35t.textContent = `${st35.t.toFixed(4)} s`;
    els.val35v.textContent = `${st35.v.toFixed(4)} m/s`;
    els.val35wr.textContent = `${st35.omegaR.toFixed(4)} m/s`;
    els.val35slip.textContent = `${st35.slipV.toFixed(4)} m/s`;
    els.val35eloss.textContent = `${st35.E_loss.toFixed(2)} J`;

    els.bar35trans.style.width = `${((st35.K_trans / st35.E0) * 100).toFixed(2)}%`;
    els.bar35rot.style.width = `${((st35.K_rot / st35.E0) * 100).toFixed(2)}%`;
    els.bar35loss.style.width = `${((st35.E_loss / st35.E0) * 100).toFixed(2)}%`;
    els.en35legend.textContent = `Ktr ${st35.K_trans.toFixed(1)} J · Krot ${st35.K_rot.toFixed(1)} J · Heat ${st35.E_loss.toFixed(1)} J`;

    els.pop35.classList.toggle('is-visible', st35.slipV > 0.08 && !st35.finished);

    if (sceneMode === 'instrumentation') {
      updateSensorChips(
        inst15,
        els.tag15pg1,
        els.tag15pg2,
        els.tag15tacho,
        els.chip15pg1,
        els.chip15pg2,
        els.chip15ir,
        els.inst15slip,
        els.inst15det,
        els.inst15t,
        els.inst15v,
        els.inst15wr,
      );
      updateSensorChips(
        inst35,
        els.tag35pg1,
        els.tag35pg2,
        els.tag35tacho,
        els.chip35pg1,
        els.chip35pg2,
        els.chip35ir,
        els.inst35slip,
        els.inst35det,
        els.inst35t,
        els.inst35v,
        els.inst35wr,
      );

      placeForceTagsGroup(
        [
          [els.tag15pg1, scenario15.labelAnchors.pg1],
          [els.tag15inc, scenario15.labelAnchors.inc],
          [els.tag15pg2, scenario15.labelAnchors.pg2],
          [els.tag15tacho, scenario15.labelAnchors.tacho],
        ],
        cam15,
        els.paneLeft,
      );
      placeForceTagsGroup(
        [
          [els.tag35pg1, scenario35.labelAnchors.pg1],
          [els.tag35inc, scenario35.labelAnchors.inc],
          [els.tag35pg2, scenario35.labelAnchors.pg2],
          [els.tag35tacho, scenario35.labelAnchors.tacho],
        ],
        cam35,
        els.paneRight,
      );
    } else {
      // Project 3D Force Vector Labels with overlap separation
      placeForceTagsGroup(
        [
          [els.tag15mg, scenario15.labelAnchors.mg],
          [els.tag15n, scenario15.labelAnchors.N],
          [els.tag15f, scenario15.labelAnchors.f],
        ],
        cam15,
        els.paneLeft,
      );

      placeForceTagsGroup(
        [
          [els.tag35mg, scenario35.labelAnchors.mg],
          [els.tag35n, scenario35.labelAnchors.N],
          [els.tag35f, scenario35.labelAnchors.f],
        ],
        cam35,
        els.paneRight,
      );
    }
  }

  function renderFrame(dtReal = 0, snapCamera = false, forceSparkPlay = null) {
    const physTime = Math.max(0.0, (playback.demoElapsed - PRE_ROLL_SCREEN) * playback.speed);
    const st15 = case15.sampleAt(physTime);
    const st35 = case35.sampleAt(physTime);

    const sparkPlaying = forceSparkPlay !== null ? forceSparkPlay : playback.playing;
    const inst15 = scenario15.updateFromState(st15, dtReal, sparkPlaying);
    const inst35 = scenario35.updateFromState(st35, dtReal, sparkPlaying);

    const simEndScreen = PRE_ROLL_SCREEN + maxPhysTime / playback.speed;
    director.update(playback.demoElapsed, PRE_ROLL_SCREEN, simEndScreen, [st15, st35], snapCamera);

    const paneW = stageCssW * 0.5;
    const paneH = Math.max(100, stageCssH - hudTop - hudBottom);
    const glBottom = hudBottom; // WebGL viewport Y=0 is bottom of canvas

    // Clear full canvas once
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, stageCssW, stageCssH);
    renderer.setClearColor(0x161836, 1);
    renderer.clear(true, true, false);

    // Render Left Viewport (15 deg Pure Rolling)
    pixelRenderer.renderPane(
      scenario15.scene,
      director.panes[0].camera,
      0,
      glBottom,
      paneW,
      paneH,
    );

    // Render Right Viewport (35 deg Rolling + Slipping)
    pixelRenderer.renderPane(
      scenario35.scene,
      director.panes[1].camera,
      paneW,
      glBottom,
      paneW,
      paneH,
    );

    updatePaneHUD(st15, st35, inst15, inst35, director.panes[0].camera, director.panes[1].camera, physTime);
    return { physTime, st15, st35, inst15, inst35 };
  }

  // Expose deterministic inspection & headless video export API
  window.__drumApp = {
    getTotalDuration() {
      return playback.totalDemoDuration();
    },
    stepToDemoTime(demoSec, dtStep = 1 / 60) {
      playback.playing = false;
      playback.demoElapsed = THREE.MathUtils.clamp(demoSec, 0, playback.totalDemoDuration());
      return renderFrame(dtStep, true, true);
    },
    seekPercent(pct) {
      const clamped = THREE.MathUtils.clamp(pct, 0, 1);
      playback.playing = false;
      els.btnPlay.textContent = 'PLAY';
      els.btnPlay.classList.remove('btn-primary');
      const targetPhys = clamped * maxPhysTime;
      playback.demoElapsed = PRE_ROLL_SCREEN + targetPhys / playback.speed;
      // Prime 35 deg sparks briefly when seeking mid-descent so sparks appear in paused critique shots
      const res = renderFrame(0.016, true);
      return res;
    },
    setSceneMode(mode) {
      setSceneMode(mode);
      return renderFrame(0, true);
    },
    setAutoCamera(enabled) {
      director.setAutoCamera(Boolean(enabled));
      els.btnAutoCam.textContent = `AUTO-CAM: ${director.autoCamera ? 'ON' : 'OFF'}`;
      els.btnAutoCam.classList.toggle('is-active', director.autoCamera);
      els.btnResetCam.hidden = director.autoCamera;
      return renderFrame(0, true);
    },
    getState() {
      const physTime = Math.max(0.0, (playback.demoElapsed - PRE_ROLL_SCREEN) * playback.speed);
      return {
        sceneMode,
        playing: playback.playing,
        speed: playback.speed,
        demoElapsed: playback.demoElapsed,
        physTime,
        shot: director.activeShotName,
        st15: case15.sampleAt(physTime),
        st35: case35.sampleAt(physTime),
      };
    },
  };

  if (initialScene !== 'dynamics') {
    setSceneMode(initialScene);
  }

  // THREE.Timer (r186 standard; replaces deprecated Clock)
  const timer = new THREE.Timer();
  timer.connect(document);

  function animate() {
    timer.update();
    const dtReal = Math.min(timer.getDelta(), 0.05);

    const totalDemo = playback.totalDemoDuration();
    if (playback.playing && !scrubbing) {
      playback.demoElapsed += dtReal;
      if (playback.demoElapsed >= totalDemo) {
        playback.demoElapsed = 0.0;
      }
    }

    renderFrame(dtReal, false);
  }

  if (isExportMode) {
    // In headless export mode, frames are stepped deterministically via stepToDemoTime()
    playback.playing = false;
    renderFrame(0, true, false);
  } else {
    renderer.setAnimationLoop(animate);
  }
}

init();
