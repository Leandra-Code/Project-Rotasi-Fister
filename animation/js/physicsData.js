/**
 * Physics dataset loader & interpolator for 200 L ISO 15750-1 steel drum unloading.
 * Parses exact Euler-Cromer trajectories from ../data/vel_time_15deg.dat and ../data/vel_time_35deg.dat
 * and reproduces x(t), phi(t), forces, and mechanical energy breakdown.
 */

export const DRUM_PARAMS = Object.freeze({
  r: 0.29,          // Drum radius (m)
  L: 3.0,           // Ramp length (m)
  g: 9.81,          // Gravitational acceleration (m/s^2)
  m: 20.0,          // Empty steel drum mass (kg)
  k: 1.0,           // Dimensionless inertia factor I / (m * r^2)
  mu_s: 0.30,       // Static friction coefficient (dry concrete)
  mu_k_ratio: 0.8,  // Kinetic-to-static friction ratio (mu_k = 0.24)
  mu_k: 0.24,
  theta_crit_deg: (Math.atan(0.30 * 2.0) * 180) / Math.PI, // 30.9637565 deg
});

/**
 * Parse a Gnuplot-ready .dat file containing header comments (#) and `t v omega_r` rows.
 * Integrates x(t) and phi(t) identically to src/sim_drum.py's simulate_euler_cromer.
 *
 * @param {string} text Raw .dat file text
 * @param {number} thetaDeg Ramp inclination angle in degrees
 * @returns {object} Parsed dataset with sampleAt(t)
 */
export function parseVelocityDat(text, thetaDeg) {
  const { r, L, g, m, k, mu_s, mu_k } = DRUM_PARAMS;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const sinT = Math.sin(thetaRad);
  const cosT = Math.cos(thetaRad);
  const thetaCritDeg = DRUM_PARAMS.theta_crit_deg;
  const isSlipping = thetaDeg > thetaCritDeg;

  const mg = m * g;
  const normalForce = mg * cosT;
  const fFriction = isSlipping
    ? mu_k * normalForce
    : (mg * sinT * k) / (1.0 + k);
  const e0 = mg * L * sinT;

  const tArr = [];
  const xArr = [];
  const vArr = [];
  const omegaRArr = [];
  const phiArr = [];

  const lines = text.split(/\r?\n/);
  const rawRows = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 3) continue;
    const t = Number.parseFloat(parts[0]);
    const v = Number.parseFloat(parts[1]);
    const omegaR = Number.parseFloat(parts[2]);
    if (Number.isFinite(t) && Number.isFinite(v) && Number.isFinite(omegaR)) {
      rawRows.push({ t, v, omegaR });
    }
  }

  if (rawRows.length === 0) {
    throw new Error(`No valid rows parsed from .dat for theta=${thetaDeg} deg`);
  }

  // Infer nominal step dt from first interior step (0.001 s)
  const dtNominal = rawRows.length > 1 ? rawRows[1].t - rawRows[0].t : 0.001;

  let x = 0.0;
  let phi = 0.0;

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (i > 0) {
      const prev = rawRows[i - 1];
      const dtStep = row.t - prev.t;
      const isLastPartial = i === rawRows.length - 1 && dtStep < dtNominal * 0.9999 && dtStep > 1e-9;

      if (isLastPartial) {
        // Match simulate_euler_cromer's linear interpolation onto x = L at exit
        const frac = dtStep / dtNominal;
        const omegaPrev = prev.omegaR / r;
        const omegaFull = omegaPrev + (row.omegaR / r - omegaPrev) / frac;
        x = L;
        phi = phi + frac * (omegaFull * dtNominal);
      } else {
        x = x + row.v * dtStep;
        phi = phi + (row.omegaR / r) * dtStep;
      }
    }

    tArr.push(row.t);
    xArr.push(Math.min(x, L));
    vArr.push(row.v);
    omegaRArr.push(row.omegaR);
    phiArr.push(phi);
  }

  const lastIdx = tArr.length - 1;
  const tEnd = tArr[lastIdx];
  const vEnd = vArr[lastIdx];
  const omegaREnd = omegaRArr[lastIdx];
  const phiEnd = phiArr[lastIdx];

  function buildState(t, xVal, vVal, omegaRVal, phiVal, finished) {
    const omega = omegaRVal / r;
    const slipV = Math.max(0.0, vVal - omegaRVal);
    const kTrans = 0.5 * m * vVal * vVal;
    const kRot = 0.5 * k * m * omegaRVal * omegaRVal;
    const eLoss = isSlipping ? fFriction * Math.max(0.0, xVal - r * phiVal) : 0.0;
    const ePotRemaining = mg * Math.max(0.0, L - xVal) * sinT;

    return {
      thetaDeg,
      thetaRad,
      thetaCritDeg,
      regime: isSlipping ? 'slipping' : 'pure_rolling',
      isSlipping,
      t,
      tEnd,
      x: xVal,
      v: vVal,
      omega,
      omegaR: omegaRVal,
      phi: phiVal,
      slipV,
      mg,
      N: normalForce,
      fFriction,
      E0: e0,
      K_trans: kTrans,
      K_rot: kRot,
      E_loss: eLoss,
      E_pot_rem: ePotRemaining,
      finished,
    };
  }

  /**
   * Sample state at arbitrary time t (seconds) with exact binary search + linear interpolation.
   * Clamps to rest at x = 0 for t <= 0 and to exit state at x = L for t >= tEnd.
   */
  function sampleAt(tQuery) {
    if (tQuery <= 0.0) {
      return buildState(0.0, xArr[0], vArr[0], omegaRArr[0], phiArr[0], false);
    }
    if (tQuery >= tEnd) {
      return buildState(tEnd, L, vEnd, omegaREnd, phiEnd, true);
    }

    let lo = 0;
    let hi = lastIdx;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (tArr[mid] <= tQuery) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const t0 = tArr[lo];
    const t1 = tArr[hi];
    const alpha = t1 > t0 ? (tQuery - t0) / (t1 - t0) : 0.0;

    const xVal = xArr[lo] + alpha * (xArr[hi] - xArr[lo]);
    const vVal = vArr[lo] + alpha * (vArr[hi] - vArr[lo]);
    const omegaRVal = omegaRArr[lo] + alpha * (omegaRArr[hi] - omegaRArr[lo]);
    const phiVal = phiArr[lo] + alpha * (phiArr[hi] - phiArr[lo]);

    return buildState(tQuery, xVal, vVal, omegaRVal, phiVal, false);
  }

  return {
    thetaDeg,
    isSlipping,
    tEnd,
    vEnd,
    omegaREnd,
    phiEnd,
    rowCount: rawRows.length,
    sampleAt,
  };
}

/**
 * Fetch and parse both simulation datasets from ../data/.
 */
export async function loadSimulationDatasets() {
  const [res15, res35] = await Promise.all([
    fetch('../data/vel_time_15deg.dat'),
    fetch('../data/vel_time_35deg.dat'),
  ]);

  if (!res15.ok) throw new Error(`Failed to load vel_time_15deg.dat: ${res15.status}`);
  if (!res35.ok) throw new Error(`Failed to load vel_time_35deg.dat: ${res35.status}`);

  const [txt15, txt35] = await Promise.all([res15.text(), res35.text()]);

  return {
    case15: parseVelocityDat(txt15, 15.0),
    case35: parseVelocityDat(txt35, 35.0),
  };
}
