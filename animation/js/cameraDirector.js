import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Shot Director camera choreography for the 16:9 split-screen physics demo:
 *
 * Sealed 3-Shot Sequence (timed to the default 0.25x slow-mo 12.5s cycle):
 *  - Shot 1 (Establishing Wide 3/4, FOV 28 deg): Pre-release hold + gentle push-in.
 *  - Shot 2 (Contact-Patch Tracking Side Elevation): Smooth 0.55s ease into a tight
 *    macro elevation following the drum center x(t) so rim stripes, force arrows, and
 *    35-deg friction sparks are crystal clear.
 *  - Shot 3 (Pull-Out Wide Arrival & Held Stillness): Pulls smoothly back to full-ramp
 *    3/4 framing as drums arrive at x = L, holding still on the final metrics before loop.
 *
 * When Auto-Camera is OFF, exposes independent OrbitControls for both left & right panes.
 */

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export class CameraDirector {
  constructor(domElement, scenarioLeft, scenarioRight) {
    this.domElement = domElement;
    this.autoCamera = true;
    this.sceneMode = 'dynamics';
    this.activeShotName = 'SHOT 1 · WIDE 3/4 ESTABLISHING';

    this.panes = [
      this._createPaneRig(scenarioLeft, domElement),
      this._createPaneRig(scenarioRight, domElement),
    ];

    this._pointerPaneIdx = 0;
    this._onPointerMove = (ev) => {
      const rect = domElement.getBoundingClientRect();
      const relX = ev.clientX - rect.left;
      this._pointerPaneIdx = relX < rect.width * 0.5 ? 0 : 1;
      this._syncControlsEnabled();
    };
    domElement.addEventListener('pointermove', this._onPointerMove);
    domElement.addEventListener('pointerdown', this._onPointerMove);

    this._syncControlsEnabled();
  }

  setSceneMode(mode) {
    this.sceneMode = mode;
  }

  _createPaneRig(scenario, domElement) {
    const cam = new THREE.PerspectiveCamera(30, 1, 0.2, 60);
    const center = scenario.pMid.clone().add(new THREE.Vector3(0.08, 0.30, 0));

    // Wide 3/4 hero pose: z = 10.6 at FOV 30 deg keeps full 3.0 m ramp + 0% & 100% drum poses + arrows inside pane
    const widePos = center.clone().add(new THREE.Vector3(0.05, 1.65, 10.6));
    const wideTarget = center.clone();

    cam.position.copy(widePos);
    cam.lookAt(wideTarget);

    const controls = new OrbitControls(cam, domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(wideTarget);
    controls.minDistance = 1.6;
    controls.maxDistance = 16.0;

    return {
      scenario,
      camera: cam,
      controls,
      widePos,
      wideTarget,
      currentPos: widePos.clone(),
      currentTarget: wideTarget.clone(),
    };
  }

  setAutoCamera(enabled) {
    this.autoCamera = enabled;
    this._syncControlsEnabled();
  }

  resetManualViews() {
    for (const p of this.panes) {
      p.camera.fov = 30;
      p.camera.updateProjectionMatrix();
      p.camera.position.copy(p.widePos);
      p.controls.target.copy(p.wideTarget);
      p.controls.update();
    }
  }

  _syncControlsEnabled() {
    this.panes.forEach((p, idx) => {
      p.controls.enabled = !this.autoCamera && idx === this._pointerPaneIdx;
    });
  }

  setAspect(paneAspect) {
    for (const p of this.panes) {
      p.camera.aspect = paneAspect;
      p.camera.updateProjectionMatrix();
    }
  }

  /**
   * Update cameras for the current demo cycle phase.
   * @param {number} demoElapsed Screen-time elapsed in current loop (seconds)
   * @param {number} preRoll Screen-time pre-release hold (seconds)
   * @param {number} simEndScreen Screen-time when slower drum (15 deg) reaches x=L
   * @param {Array} states [state15, state35]
   */
  update(demoElapsed, preRoll, simEndScreen, states, snap = false) {
    if (!this.autoCamera) {
      for (const p of this.panes) {
        p.controls.update();
      }
      this.activeShotName = 'MANUAL ORBIT · DRAG EITHER VIEWPORT';
      return;
    }

    // Shot transition windows (screen time)
    const tTrackInStart = preRoll + 0.35;
    const tTrackInEnd = tTrackInStart + 0.65;
    const tPullOutStart = Math.max(tTrackInEnd + 1.0, simEndScreen - 1.15);
    const tPullOutEnd = tPullOutStart + 0.85;

    const wTrack = smoothstep(tTrackInStart, tTrackInEnd, demoElapsed);
    const wOut = smoothstep(tPullOutStart, tPullOutEnd, demoElapsed);

    const isInst = this.sceneMode === 'instrumentation';
    if (demoElapsed < tTrackInStart) {
      this.activeShotName = isInst
        ? 'SHOT 1 · FULL VALIDATION RIG (PG-1/INC/PG-2)'
        : 'SHOT 1 · WIDE 3/4 ESTABLISHING';
    } else if (demoElapsed < tPullOutStart) {
      this.activeShotName = isInst
        ? 'SHOT 2 · SENSOR CLUSTER & IR TACHOMETER'
        : 'SHOT 2 · CONTACT-PATCH TRACKING';
    } else {
      this.activeShotName = isInst
        ? 'SHOT 3 · EXIT GATE & SLIP DETECTION'
        : 'SHOT 3 · WIDE ARRIVAL & COMPARE';
    }

    const pushProgress = smoothstep(0.0, tTrackInStart, demoElapsed);

    for (let i = 0; i < 2; i++) {
      const p = this.panes[i];
      const st = states[i];
      const sc = p.scenario;

      // Drum center in 3D world space
      const pContact = sc.pTop.clone().addScaledVector(sc.rampUnit, st.x);

      // Shot 1: Wide 3/4 with gentle slow push-in
      const shot1Pos = p.widePos.clone().add(new THREE.Vector3(0.0 * pushProgress, -0.08 * pushProgress, -0.55 * pushProgress));
      const shot1Target = p.wideTarget.clone();

      // Shot 2: In Scene 1, track drum contact patch; in Scene 2, frame drum + ramp sensors clearly
      let shot2Target;
      let shot2Pos;
      if (isInst) {
        const trackS = THREE.MathUtils.clamp(st.x, 1.35, 2.55);
        const pTrack = sc.pTop.clone().addScaledVector(sc.rampUnit, trackS);
        shot2Target = pTrack.clone().addScaledVector(sc.normalUnit, 0.20);
        shot2Pos = shot2Target.clone().add(new THREE.Vector3(0.42, 0.58, 4.75));
      } else {
        shot2Target = pContact.clone().addScaledVector(sc.normalUnit, 0.22);
        shot2Pos = shot2Target.clone().add(new THREE.Vector3(0.32, 0.34, 4.05));
      }

      // Shot 3: Sealed hero wide arrival framing entire 3.0 m ramp
      const shot3Pos = p.widePos.clone();
      const shot3Target = p.wideTarget.clone();

      // Blend Shot 1 -> Shot 2 -> Shot 3
      const pos12 = shot1Pos.lerp(shot2Pos, wTrack);
      const tgt12 = shot1Target.lerp(shot2Target, wTrack);

      const finalPos = pos12.lerp(shot3Pos, wOut);
      const finalTarget = tgt12.lerp(shot3Target, wOut);

      if (snap) {
        p.currentPos.copy(finalPos);
        p.currentTarget.copy(finalTarget);
      } else {
        p.currentPos.lerp(finalPos, 0.22);
        p.currentTarget.lerp(finalTarget, 0.22);
      }

      p.camera.position.copy(p.currentPos);
      p.camera.lookAt(p.currentTarget);
      p.controls.target.copy(p.currentTarget);
    }
  }

  dispose() {
    this.domElement.removeEventListener('pointermove', this._onPointerMove);
    this.domElement.removeEventListener('pointerdown', this._onPointerMove);
    for (const p of this.panes) {
      p.controls.dispose();
    }
  }
}
