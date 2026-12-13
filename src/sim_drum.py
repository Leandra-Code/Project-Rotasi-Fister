#!/usr/bin/env python3
"""Rotational dynamics simulation for 200 L ISO 15750-1 steel drum unloading safety.

Implements a pure-Python semi-implicit Euler-Cromer ODE solver for two motion
regimes (pure rolling vs. rolling with slipping), Gnuplot-ready .dat export,
and automated numerical verification checks.
"""

import argparse
import csv
import math
import os


DEFAULT_CONFIG = {
    "r": 0.29,          # Drum radius (m), ISO 15750-1 200 L steel drum
    "L": 3.0,           # Ramp length (m)
    "g": 9.81,          # Gravitational acceleration (m/s^2)
    "m": 20.0,          # Empty steel drum mass (kg)
    "k": 1.0,           # Inertia factor I / (m * r^2)
    "mu_s": 0.30,       # Static friction coefficient (dry concrete)
    "mu_k_ratio": 0.8,  # Kinetic-to-static friction ratio (mu_k = 0.8 * mu_s)
    "theta_deg": 15.0,  # Ramp inclination angle (deg)
    "dt": 0.001,        # Time step (s)
}

REFERENCE_SURFACES = (
    (0.20, "licin/beroli"),
    (0.30, "beton kering"),
    (0.45, "karet anti-slip"),
)


def critical_angle_deg(mu_s, k):
    """Return critical ramp angle theta_crit (deg) separating pure rolling from slipping."""
    return math.degrees(math.atan(mu_s * (1.0 + k) / k))


def effective_k(m_shell, k_shell, m_fill, k_fill):
    """Return effective dimensionless moment of inertia factor k_eff for a filled drum."""
    return (m_shell * k_shell + m_fill * k_fill) / (m_shell + m_fill)


def compute_dynamics(config):
    """Compute constant accelerations, friction force, and regime for given parameters."""
    theta_deg = config["theta_deg"]
    theta_rad = math.radians(theta_deg)
    g = config["g"]
    r = config["r"]
    m = config["m"]
    k = config["k"]
    mu_s = config["mu_s"]
    mu_k = config["mu_k_ratio"] * mu_s

    theta_crit = critical_angle_deg(mu_s, k)
    sin_t = math.sin(theta_rad)
    cos_t = math.cos(theta_rad)

    if theta_deg <= theta_crit:
        regime = "pure_rolling"
        a = g * sin_t / (1.0 + k)
        alpha = a / r
        f_friction = m * g * sin_t * k / (1.0 + k)
    else:
        regime = "slipping"
        f_friction = mu_k * m * g * cos_t
        a = g * (sin_t - mu_k * cos_t)
        alpha = (mu_k * g * cos_t) / (k * r)

    return {
        "regime": regime,
        "theta_deg": theta_deg,
        "theta_rad": theta_rad,
        "theta_crit_deg": theta_crit,
        "mu_k": mu_k,
        "a": a,
        "alpha": alpha,
        "f_friction": f_friction,
    }


def compute_energy_breakdown(config, dyn, v_end, omega_end, phi_end):
    """Evaluate potential energy, kinetic energy, dissipation, and conservation residual."""
    m = config["m"]
    g = config["g"]
    L = config["L"]
    r = config["r"]
    k = config["k"]

    e0 = m * g * L * math.sin(dyn["theta_rad"])
    k_trans = 0.5 * m * (v_end ** 2)
    k_rot = 0.5 * k * m * (r ** 2) * (omega_end ** 2)

    if dyn["regime"] == "pure_rolling":
        e_loss = 0.0
    else:
        e_loss = dyn["f_friction"] * (L - r * phi_end)

    e_total_check = k_trans + k_rot + e_loss
    energy_err_abs = abs(e_total_check - e0)
    energy_err_rel = energy_err_abs / e0 if e0 > 0.0 else 0.0

    return {
        "E0": e0,
        "K_trans": k_trans,
        "K_rot": k_rot,
        "E_loss": e_loss,
        "E_total_check": e_total_check,
        "energy_err_abs": energy_err_abs,
        "energy_err_rel": energy_err_rel,
    }


def analytical_solution(config):
    """Compute closed-form analytical kinematics and energy balance at x = L."""
    dyn = compute_dynamics(config)
    L = config["L"]
    r = config["r"]
    a = dyn["a"]
    alpha = dyn["alpha"]

    if a <= 0.0:
        raise ValueError(
            f"Non-positive translational acceleration a={a:.6f} m/s^2 at theta={config['theta_deg']} deg."
        )

    t_end = math.sqrt(2.0 * L / a)
    v_end = math.sqrt(2.0 * a * L)
    omega_end = alpha * t_end
    phi_end = 0.5 * alpha * (t_end ** 2)
    energy = compute_energy_breakdown(config, dyn, v_end, omega_end, phi_end)

    return {
        **dyn,
        "t_end": t_end,
        "v_end": v_end,
        "omega_end": omega_end,
        "omega_r_end": omega_end * r,
        "phi_end": phi_end,
        **energy,
    }


def simulate_euler_cromer(config, record_trajectory=False):
    """Integrate drum translation and rotation via Euler-Cromer until x >= L."""
    dyn = compute_dynamics(config)
    L = config["L"]
    r = config["r"]
    dt = config["dt"]
    a = dyn["a"]
    alpha = dyn["alpha"]

    if a <= 0.0:
        raise ValueError(
            f"Non-positive translational acceleration a={a:.6f} m/s^2 at theta={config['theta_deg']} deg."
        )
    if dt <= 0.0:
        raise ValueError(f"Time step dt must be positive, got {dt}.")

    t = 0.0
    x = 0.0
    v = 0.0
    omega = 0.0
    phi = 0.0
    steps = 0

    trajectory = [(t, v, omega * r)] if record_trajectory else None

    while x < L:
        t_prev = t
        x_prev = x
        v_prev = v
        omega_prev = omega
        phi_prev = phi

        v = v + a * dt
        x = x + v * dt
        omega = omega + alpha * dt
        phi = phi + omega * dt
        t = t + dt
        steps += 1

        if x >= L:
            dx = x - x_prev
            frac = (L - x_prev) / dx if dx > 0.0 else 1.0
            t = t_prev + frac * dt
            v = v_prev + frac * (v - v_prev)
            omega = omega_prev + frac * (omega - omega_prev)
            phi = phi_prev + frac * (phi - phi_prev)
            x = L

        if record_trajectory:
            trajectory.append((t, v, omega * r))

    energy = compute_energy_breakdown(config, dyn, v, omega, phi)

    result = {
        **dyn,
        "dt": dt,
        "steps": steps,
        "t_end": t,
        "x_end": x,
        "v_end": v,
        "omega_end": omega,
        "omega_r_end": omega * r,
        "phi_end": phi,
        **energy,
    }
    if record_trajectory:
        return result, trajectory
    return result


def verify_case(config, dt_list=None):
    """Run analytical comparison, energy balance check, and dt convergence checks."""
    ana = analytical_solution(config)
    num = simulate_euler_cromer(config)

    rel_err_v = abs(num["v_end"] - ana["v_end"]) / ana["v_end"]
    rel_err_t = abs(num["t_end"] - ana["t_end"]) / ana["t_end"]
    rel_err_omega_r = (
        abs(num["omega_r_end"] - ana["omega_r_end"]) / ana["omega_r_end"]
        if ana["omega_r_end"] > 0.0
        else 0.0
    )

    if dt_list is None:
        base_dt = config["dt"]
        dt_list = [base_dt, base_dt / 2.0, base_dt / 4.0]

    conv_rows = []
    for dt_val in dt_list:
        cfg_dt = dict(config)
        cfg_dt["dt"] = dt_val
        res_dt = simulate_euler_cromer(cfg_dt)
        err_v = abs(res_dt["v_end"] - ana["v_end"]) / ana["v_end"]
        conv_rows.append(
            {
                "dt": dt_val,
                "v_num": res_dt["v_end"],
                "v_ana": ana["v_end"],
                "rel_err_v": err_v,
                "energy_err_rel": res_dt["energy_err_rel"],
            }
        )

    orders = []
    for i in range(len(conv_rows) - 1):
        e1 = conv_rows[i]["rel_err_v"]
        e2 = conv_rows[i + 1]["rel_err_v"]
        dt1 = conv_rows[i]["dt"]
        dt2 = conv_rows[i + 1]["dt"]
        if e1 > 0.0 and e2 > 0.0 and dt1 > dt2:
            orders.append(math.log(e1 / e2) / math.log(dt1 / dt2))
        else:
            orders.append(float("nan"))

    monotonic = all(
        conv_rows[i]["rel_err_v"] >= conv_rows[i + 1]["rel_err_v"]
        for i in range(len(conv_rows) - 1)
    )

    return {
        "analytical": ana,
        "numerical": num,
        "rel_err_v": rel_err_v,
        "rel_err_t": rel_err_t,
        "rel_err_omega_r": rel_err_omega_r,
        "convergence": conv_rows,
        "orders": orders,
        "pass_analytical": rel_err_v < 1e-2,
        "pass_energy": num["energy_err_rel"] < 1e-2,
        "pass_convergence": monotonic,
    }


def write_space_dat(filepath, header_lines, rows):
    """Write Gnuplot-ready whitespace-separated .dat file using csv.writer."""
    with open(filepath, "w", newline="", encoding="utf-8") as fh:
        for line in header_lines:
            fh.write(f"# {line}\n")
        writer = csv.writer(fh, delimiter=" ", lineterminator="\n")
        for row in rows:
            writer.writerow(row)


def export_velocity_time(output_dir, base_config, theta_deg, filename):
    """Export t, v, omega*r trajectory for a specific inclination angle."""
    cfg = dict(base_config)
    cfg.update({"theta_deg": theta_deg, "k": 1.0, "mu_s": 0.30, "dt": 0.001})
    res, traj = simulate_euler_cromer(cfg, record_trajectory=True)
    header = [
        f"Velocity-time history for empty steel drum (theta={theta_deg:.1f} deg, k=1.00, mu_s=0.30, dt=0.001 s)",
        f"Regime: {res['regime']} (theta_crit = {res['theta_crit_deg']:.4f} deg)",
        "Columns: t(s) v(m/s) omega_r(m/s)",
    ]
    rows = [[f"{t:.6f}", f"{v:.8f}", f"{wr:.8f}"] for (t, v, wr) in traj]
    write_space_dat(os.path.join(output_dir, filename), header, rows)
    return res


def export_accel_vs_angle(output_dir, base_config):
    """Sweep theta from 5 to 45 deg (step 1 deg) for k = 0.50, 0.75, 1.00 at mu_s = 0.30."""
    k_vals = (0.50, 0.75, 1.00)
    rows = []
    for theta_int in range(5, 46):
        row = [f"{theta_int:d}"]
        for k_val in k_vals:
            cfg = dict(base_config)
            cfg.update({"theta_deg": float(theta_int), "k": k_val, "mu_s": 0.30})
            dyn = compute_dynamics(cfg)
            row.append(f"{dyn['a']:.8f}")
        rows.append(row)

    header = [
        "Translational acceleration vs ramp angle at mu_s = 0.30 (mu_k = 0.24)",
        "k=0.50 (solid cylinder), k=0.75 (thick-wall/composite), k=1.00 (empty drum)",
        "Columns: theta(deg) a_k050(m/s^2) a_k075(m/s^2) a_k100(m/s^2)",
    ]
    write_space_dat(os.path.join(output_dir, "accel_vs_angle.dat"), header, rows)


def export_detail_points(output_dir, base_config):
    """Write detailed numerical & analytical diagnostics at theta = 10, 20, 35 deg."""
    angles = (10.0, 20.0, 35.0)
    k_vals = (0.50, 0.75, 1.00)
    lines = [
        "DETAILED TEST POINTS (mu_s = 0.30, mu_k = 0.24, r = 0.29 m, L = 3.0 m, m = 20.0 kg, dt = 0.001 s)",
        "=" * 96,
    ]
    for theta in angles:
        lines.append(f"\n--- Ramp Angle theta = {theta:.1f} deg ---")
        lines.append(
            f"{'k':>5} {'regime':<13} {'theta_c(deg)':>12} {'a(m/s^2)':>10} "
            f"{'alpha(rad/s^2)':>14} {'f(N)':>9} {'t_end(s)':>9} {'v_end(m/s)':>11} "
            f"{'w*r(m/s)':>10} {'E_loss(J)':>10}"
        )
        for k_val in k_vals:
            cfg = dict(base_config)
            cfg.update({"theta_deg": theta, "k": k_val, "mu_s": 0.30, "dt": 0.001})
            res = simulate_euler_cromer(cfg)
            lines.append(
                f"{k_val:5.2f} {res['regime']:<13} {res['theta_crit_deg']:12.4f} {res['a']:10.5f} "
                f"{res['alpha']:14.5f} {res['f_friction']:9.3f} {res['t_end']:9.5f} {res['v_end']:11.5f} "
                f"{res['omega_r_end']:10.5f} {res['E_loss']:10.4f}"
            )

    filepath = os.path.join(output_dir, "detail_points.txt")
    with open(filepath, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")


def export_safety_map(output_dir):
    """Sweep mu_s from 0.10 to 0.60 (step 0.02) and export critical angles for k = 0.50, 0.75, 1.00."""
    k_vals = (0.50, 0.75, 1.00)
    rows = []
    for i in range(26):
        mu_s = round(0.10 + 0.02 * i, 2)
        tc050 = critical_angle_deg(mu_s, k_vals[0])
        tc075 = critical_angle_deg(mu_s, k_vals[1])
        tc100 = critical_angle_deg(mu_s, k_vals[2])
        rows.append([f"{mu_s:.2f}", f"{tc050:.6f}", f"{tc075:.6f}", f"{tc100:.6f}"])

    ref_notes = []
    for mu_ref, desc in REFERENCE_SURFACES:
        tc_str = ", ".join(f"k={kv:.2f}: {critical_angle_deg(mu_ref, kv):.2f} deg" for kv in k_vals)
        ref_notes.append(f"Reference mu_s={mu_ref:.2f} ({desc}) -> {tc_str}")

    header = [
        "Safety map: critical inclination angle theta_crit = arctan(mu_s * (1 + k) / k)",
        *ref_notes,
        "Columns: mu_s theta_crit_k050(deg) theta_crit_k075(deg) theta_crit_k100(deg)",
    ]
    write_space_dat(os.path.join(output_dir, "safety_map.dat"), header, rows)


def export_convergence(output_dir, base_config):
    """Run Euler-Cromer convergence study for dt = 0.1, 0.05, 0.01, 0.005, 0.001 s."""
    dt_list = [0.1, 0.05, 0.01, 0.005, 0.001]
    cfg = dict(base_config)
    cfg.update({"theta_deg": 15.0, "k": 1.0, "mu_s": 0.30, "dt": 0.001})
    report = verify_case(cfg, dt_list=dt_list)

    rows = [
        [
            f"{row['dt']:.4f}",
            f"{row['v_num']:.8f}",
            f"{row['v_ana']:.8f}",
            f"{row['rel_err_v']:.8e}",
            f"{row['energy_err_rel']:.8e}",
        ]
        for row in report["convergence"]
    ]
    header = [
        "Euler-Cromer time-step convergence (theta=15 deg, k=1.0, mu_s=0.30, L=3.0 m, r=0.29 m)",
        "Columns: dt(s) v_num(m/s) v_ana(m/s) rel_err_v energy_err_rel",
    ]
    write_space_dat(os.path.join(output_dir, "convergence.dat"), header, rows)
    return report


def export_verification_summary(output_dir, base_config, conv_report):
    """Write comprehensive verification, energy balance, critical angle, and k_eff summary."""
    cfg_15 = dict(base_config)
    cfg_15.update({"theta_deg": 15.0, "k": 1.0, "mu_s": 0.30, "dt": 0.001})
    rep_15 = verify_case(cfg_15)

    cfg_35 = dict(base_config)
    cfg_35.update({"theta_deg": 35.0, "k": 1.0, "mu_s": 0.30, "dt": 0.001})
    rep_35 = verify_case(cfg_35)

    m_shell, k_shell = 20.0, 1.0
    m_sand, k_sand = 300.0, 0.5
    k_eff_sand = effective_k(m_shell, k_shell, m_sand, k_sand)

    lines = [
        "================================================================================",
        "VERIFICATION SUMMARY - 200 L ISO 15750-1 STEEL DRUM UNLOADING DYNAMICS",
        "================================================================================",
        f"Drum & Ramp Parameters: r = {base_config['r']:.2f} m, L = {base_config['L']:.1f} m, "
        f"g = {base_config['g']:.2f} m/s^2, m_empty = {base_config['m']:.1f} kg",
        f"Friction Model: mu_k = {base_config['mu_k_ratio']:.1f} * mu_s",
        "",
        "[1] NUMERICAL (EULER-CROMER, dt = 0.001 s) VS ANALYTICAL COMPARISON",
        "-" * 80,
    ]

    for label, rep in (("Pure Rolling (theta = 15 deg, k = 1.0, mu_s = 0.30)", rep_15),
                       ("Rolling + Slipping (theta = 35 deg, k = 1.0, mu_s = 0.30)", rep_35)):
        n = rep["numerical"]
        a = rep["analytical"]
        status = "PASS" if rep["pass_analytical"] else "FAIL"
        lines.extend([
            f"Case: {label} -> {n['regime']} (theta_crit = {n['theta_crit_deg']:.4f} deg) [{status}]",
            f"  a       = {n['a']:.6f} m/s^2, alpha = {n['alpha']:.6f} rad/s^2, f = {n['f_friction']:.4f} N",
            f"  t_end   : num = {n['t_end']:.6f} s | ana = {a['t_end']:.6f} s | rel_err = {rep['rel_err_t']:.3e}",
            f"  v_end   : num = {n['v_end']:.6f} m/s | ana = {a['v_end']:.6f} m/s | rel_err = {rep['rel_err_v']:.3e}",
            f"  omega*r : num = {n['omega_r_end']:.6f} m/s | ana = {a['omega_r_end']:.6f} m/s | rel_err = {rep['rel_err_omega_r']:.3e}",
            f"  phi_end : num = {n['phi_end']:.6f} rad | ana = {a['phi_end']:.6f} rad",
        ])

    lines.extend([
        "",
        "[2] MECHANICAL ENERGY BALANCE (AT x = L = 3.0 m, dt = 0.001 s)",
        "-" * 80,
    ])
    for label, rep in (("Pure Rolling (15 deg)", rep_15), ("Slipping (35 deg)", rep_35)):
        n = rep["numerical"]
        status = "PASS" if rep["pass_energy"] else "FAIL"
        lines.extend([
            f"Case: {label} [{status}]",
            f"  E0 (m*g*L*sin(theta))   = {n['E0']:.6f} J",
            f"  K_trans (0.5*m*v^2)     = {n['K_trans']:.6f} J",
            f"  K_rot (0.5*I*omega^2)   = {n['K_rot']:.6f} J",
            f"  E_loss (f_k*(L-r*phi))  = {n['E_loss']:.6f} J",
            f"  K_trans + K_rot + E_loss= {n['E_total_check']:.6f} J",
            f"  Residual |E_chk - E0|   = {n['energy_err_abs']:.3e} J (rel = {n['energy_err_rel']:.3e})",
        ])

    lines.extend([
        "",
        "[3] TIME-STEP CONVERGENCE TEST (theta = 15 deg, k = 1.0, mu_s = 0.30)",
        "-" * 80,
        f"Status: {'PASS' if conv_report['pass_convergence'] else 'FAIL'} (monotonic error reduction with dt)",
        f"{'dt (s)':>10} {'v_num (m/s)':>13} {'v_ana (m/s)':>13} {'rel_err_v':>14} {'energy_err_rel':>16} {'order p':>10}",
    ])
    for idx, row in enumerate(conv_report["convergence"]):
        p_str = "---" if idx == 0 else f"{conv_report['orders'][idx - 1]:.3f}"
        lines.append(
            f"{row['dt']:10.4f} {row['v_num']:13.6f} {row['v_ana']:13.6f} "
            f"{row['rel_err_v']:14.4e} {row['energy_err_rel']:16.4e} {p_str:>10}"
        )

    lines.extend([
        "",
        "[4] CRITICAL ANGLE theta_crit (deg) = arctan(mu_s * (1 + k) / k)",
        "-" * 80,
        f"{'mu_s':>6} {'Surface':<18} {'k=0.50':>10} {'k=0.75':>10} {'k=1.00':>10} {'k_eff=0.531':>12}",
    ])
    for mu_ref, desc in REFERENCE_SURFACES:
        lines.append(
            f"{mu_ref:6.2f} {desc:<18} "
            f"{critical_angle_deg(mu_ref, 0.50):10.4f} "
            f"{critical_angle_deg(mu_ref, 0.75):10.4f} "
            f"{critical_angle_deg(mu_ref, 1.00):10.4f} "
            f"{critical_angle_deg(mu_ref, k_eff_sand):12.4f}"
        )

    lines.extend([
        "",
        "[5] COMPOSITE DRUM EXAMPLE (20 kg Steel Drum + 300 kg Dry Sand)",
        "-" * 80,
        f"  m_shell = {m_shell:.1f} kg (k_shell = {k_shell:.2f}), m_sand = {m_sand:.1f} kg (k_sand = {k_sand:.2f})",
        f"  m_total = {m_shell + m_sand:.1f} kg",
        f"  k_eff   = (20*1.0 + 300*0.5) / 320 = {k_eff_sand:.6f} (~{k_eff_sand:.3f})",
        "================================================================================",
    ])

    filepath = os.path.join(output_dir, "verification_summary.txt")
    with open(filepath, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    return rep_15, rep_35


def run_all_exports(base_config, output_dir):
    """Generate all Gnuplot .dat datasets and verification reports under output_dir."""
    os.makedirs(output_dir, exist_ok=True)
    export_velocity_time(output_dir, base_config, 15.0, "vel_time_15deg.dat")
    export_velocity_time(output_dir, base_config, 35.0, "vel_time_35deg.dat")
    export_accel_vs_angle(output_dir, base_config)
    export_detail_points(output_dir, base_config)
    export_safety_map(output_dir)
    conv_report = export_convergence(output_dir, base_config)
    rep_15, rep_35 = export_verification_summary(output_dir, base_config, conv_report)

    all_pass = (
        rep_15["pass_analytical"]
        and rep_15["pass_energy"]
        and rep_35["pass_analytical"]
        and rep_35["pass_energy"]
        and conv_report["pass_convergence"]
    )
    print(f"Exported all simulation datasets to '{output_dir}/'.")
    print(f"Verification overall status: {'PASS' if all_pass else 'FAIL'}")
    print(f"  - 15 deg pure rolling : rel_err_v={rep_15['rel_err_v']:.3e}, energy_rel={rep_15['numerical']['energy_err_rel']:.3e}")
    print(f"  - 35 deg slipping     : rel_err_v={rep_35['rel_err_v']:.3e}, energy_rel={rep_35['numerical']['energy_err_rel']:.3e}")
    print(f"  - dt convergence      : monotonic={conv_report['pass_convergence']}")
    if not all_pass:
        raise SystemExit(1)


def run_single_cli(config):
    """Execute single parameterized run with 3 automated verification checks."""
    report = verify_case(config)
    n = report["numerical"]
    a = report["analytical"]
    print(f"Single Run: theta={config['theta_deg']} deg, k={config['k']}, mu_s={config['mu_s']}, "
          f"L={config['L']} m, r={config['r']} m, m={config['m']} kg, dt={config['dt']} s")
    print(f"  Regime        : {n['regime']} (theta_crit = {n['theta_crit_deg']:.4f} deg)")
    print(f"  Kinematics    : a={n['a']:.6f} m/s^2, alpha={n['alpha']:.6f} rad/s^2, f={n['f_friction']:.4f} N")
    print(f"  End state     : t_end={n['t_end']:.6f} s, v_end={n['v_end']:.6f} m/s, omega*r={n['omega_r_end']:.6f} m/s")
    print(f"  [Check 1] Analytical rel_err_v = {report['rel_err_v']:.4e} (ana v_end={a['v_end']:.6f} m/s) "
          f"[{'PASS' if report['pass_analytical'] else 'FAIL'}]")
    print(f"  [Check 2] Energy balance rel_err = {n['energy_err_rel']:.4e} "
          f"(E0={n['E0']:.4f} J, K_tr={n['K_trans']:.4f} J, K_rot={n['K_rot']:.4f} J, E_loss={n['E_loss']:.4f} J) "
          f"[{'PASS' if report['pass_energy'] else 'FAIL'}]")
    print(f"  [Check 3] 3-step dt convergence ({config['dt']}, {config['dt']/2}, {config['dt']/4}) "
          f"[{'PASS' if report['pass_convergence'] else 'FAIL'}]:")
    for row in report["convergence"]:
        print(f"    dt={row['dt']:.6f} s -> v_num={row['v_num']:.6f} m/s, rel_err_v={row['rel_err_v']:.4e}")


def build_parser(default_cfg):
    """Build argparse CLI parser bound to DEFAULT_CONFIG values."""
    parser = argparse.ArgumentParser(
        description="Euler-Cromer simulation of 200 L ISO 15750-1 steel drum unloading dynamics."
    )
    parser.add_argument("--theta", type=float, default=default_cfg["theta_deg"], help="Ramp angle in degrees")
    parser.add_argument("--k", type=float, default=default_cfg["k"], help="Inertia factor I/(m*r^2)")
    parser.add_argument("--mu_s", type=float, default=default_cfg["mu_s"], help="Static friction coefficient")
    parser.add_argument("--L", type=float, default=default_cfg["L"], help="Ramp length (m)")
    parser.add_argument("--r", type=float, default=default_cfg["r"], help="Drum radius (m)")
    parser.add_argument("--m", type=float, default=default_cfg["m"], help="Drum mass (kg)")
    parser.add_argument("--dt", type=float, default=default_cfg["dt"], help="Time step (s)")
    parser.add_argument("--output-dir", type=str, default="data", help="Directory for exported .dat/.txt files")
    parser.add_argument("--run-all", action="store_true", help="Export all datasets and verification summary")
    return parser


def main():
    parser = build_parser(DEFAULT_CONFIG)
    args = parser.parse_args()

    config = dict(DEFAULT_CONFIG)
    config.update(
        {
            "theta_deg": args.theta,
            "k": args.k,
            "mu_s": args.mu_s,
            "L": args.L,
            "r": args.r,
            "m": args.m,
            "dt": args.dt,
        }
    )

    if args.run_all:
        run_all_exports(config, args.output_dir)
    else:
        run_single_cli(config)


if __name__ == "__main__":
    main()
