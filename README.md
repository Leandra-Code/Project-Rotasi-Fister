# Simulasi Dinamika Rotasi Bongkar-Muat Drum Baja 200 L (ISO 15750-1)

Proyek ini memodelkan dinamika translasi dan rotasi drum baja standar 200 L (**ISO 15750-1**) yang menggelinding menuruni bidang miring (ramp bongkar-muat) menggunakan metode integrasi **Euler-Cromer** (semi-implicit Euler) dalam Python murni.

## Spesifikasi Kasus & Model Fisika

- **Geometri & Konstanta Default**:
  - Jari-jari drum $r = 0.29\ \text{m}$
  - Panjang ramp $L = 3.0\ \text{m}$
  - Percepatan gravitasi $g = 9.81\ \text{m/s}^2$
  - Massa drum kosong $m = 20.0\ \text{kg}$ ($k = I/(mr^2) = 1.0$)
  - Rasio gesekan kinetis $\mu_k = 0.8\,\mu_s$

- **Sudut Kritis Transisi Slip**:
  $$\theta_{\text{crit}} = \arctan\!\left(\frac{\mu_s (1 + k)}{k}\right)$$

1. **Rezim 1 — Pure Rolling ($\theta \le \theta_{\text{crit}}$)**:
   - $a = \frac{g \sin\theta}{1 + k}$, $\quad \alpha = \frac{a}{r}$
   - $f = \frac{m g \sin\theta \cdot k}{1 + k}$
   - Disipasi energi mekanik: $E_{\text{loss}} = 0$

2. **Rezim 2 — Rolling with Slipping ($\theta > \theta_{\text{crit}}$)**:
   - $f_k = \mu_k m g \cos\theta$
   - $a = g (\sin\theta - \mu_k \cos\theta)$, $\quad \alpha = \frac{\mu_k g \cos\theta}{k r}$
   - Disipasi gesekan kinetis sampai dasar ramp: $E_{\text{loss}} = f_k (L - r\phi_{\text{end}})$

## Struktur Direktori

```text
.
├── src/
│   └── sim_drum.py               # Solver Euler-Cromer & skrip ekspor/verifikasi
├── data/
│   ├── vel_time_15deg.dat        # Trayektori t, v, omega*r (pure rolling, 15 deg)
│   ├── vel_time_35deg.dat        # Trayektori t, v, omega*r (slipping, 35 deg)
│   ├── accel_vs_angle.dat        # Sweep theta 5..45 deg untuk k = 0.50, 0.75, 1.00
│   ├── detail_points.txt         # Titik uji detail pada theta = 10, 20, 35 deg
│   ├── safety_map.dat            # Sweep mu_s 0.10..0.60 -> theta_crit tiap k
│   ├── convergence.dat           # Uji konvergensi dt = 0.1..0.001 s
│   └── verification_summary.txt  # Ringkasan verifikasi analitik, energi, & k_eff
├── plots/
│   ├── fig1_velocity_time.gp     # Multiplot v(t) & omega(t)*r (15 deg vs 35 deg)
│   ├── fig1_velocity_time.pdf    # Hasil render PDF Gambar 1
│   ├── fig2_accel_angle.gp       # Percepatan a vs theta & penanda theta_crit
│   ├── fig2_accel_angle.pdf      # Hasil render PDF Gambar 2
│   ├── fig3_safety_map.gp        # Peta keselamatan theta_crit vs mu_s
│   ├── fig3_safety_map.pdf       # Hasil render PDF Gambar 3
│   ├── fig4_convergence.gp       # Kurva konvergensi log-log galat vs dt
│   └── fig4_convergence.pdf      # Hasil render PDF Gambar 4
├── paper/
│   ├── main.tex                  # Naskah laporan IEEEtran (LaTeX + TikZ)
│   ├── references.bib            # Daftar pustaka BibTeX terverifikasi (3 sumber)
│   ├── fister_kiwkiwkiw.pdf      # PDF laporan hasil kompilasi
│   └── fig1..fig4_*.pdf          # 4 salinan PDF grafik agar siap kompilasi langsung
├── animation/
│   ├── drum_simulation_demo.mp4  # Video animasi penjelasan 3D (1080p 60fps)
│   ├── index.html                # Penampil animasi 3D interaktif (Three.js)
│   ├── styles.css                # Gaya HUD & layout presentasi 16:9
│   ├── render_video.mjs          # Skrip ekspor video headless (Playwright + FFmpeg)
│   └── js/                       # Modul data Euler-Cromer, shader, kamera, & adegan 3D
└── README.md
```

## Animasi Penjelasan

Video animasi penjelasan 3D (1080p 60fps) yang digerakkan langsung oleh data numerik Euler-Cromer (`vel_time_15deg.dat` vs. `vel_time_35deg.dat`) tersedia di [animation/drum_simulation_demo.mp4](animation/drum_simulation_demo.mp4).

Untuk menjalankan versi interaktifnya (dengan kontrol **Play/Pause**, **Replay**, **Slow-Motion**, **Scene 1: Dynamics / Scene 2: Instrumentation**, dan **Auto-Camera**) di browser:

```bash
python -m http.server 8080 --bind 127.0.0.1
```

Lalu buka `http://127.0.0.1:8080/animation/` di Chrome/Edge.

## Cara Menjalankan (Reproduksibilitas)

Persyaratan: **Python 3.8+** (hanya menggunakan pustaka standar `math`, `argparse`, `os`, `csv`) dan **Gnuplot 5.4+ / 6.0+** (dengan terminal `pdfcairo`).

1. **Ekspor seluruh dataset dan ringkasan verifikasi (`data/`)**:
   ```bash
   python src/sim_drum.py --run-all
   ```

2. **Render seluruh grafik publikasi PDF via Gnuplot (`plots/`)**:
   ```bash
   gnuplot plots/fig1_velocity_time.gp
   gnuplot plots/fig2_accel_angle.gp
   gnuplot plots/fig3_safety_map.gp
   gnuplot plots/fig4_convergence.gp
   ```

3. **Menjalankan kasus tunggal dengan parameter kustom via CLI**:
   ```bash
   python src/sim_drum.py --theta 35 --k 1.0 --mu_s 0.30 --L 3.0 --r 0.29 --m 20.0 --dt 0.001
   ```

   Opsi CLI yang tersedia:
   - `--theta` : sudut kemiringan ramp (derajat, default `15.0`)
   - `--k` : faktor momen inersia tak berdimensi $I/(mr^2)$ (default `1.0`)
   - `--mu_s` : koefisien gesek statis (default `0.30`)
   - `--L` : panjang ramp dalam meter (default `3.0`)
   - `--r` : jari-jari drum dalam meter (default `0.29`)
   - `--m` : massa drum dalam kg (default `20.0`)
   - `--dt` : langkah waktu integrasi dalam detik (default `0.001`)
   - `--output-dir` : direktori tujuan keluaran `.dat` (default `data`)
   - `--run-all` : menghasilkan seluruh berkas dataset dan laporan verifikasi

4. **Kompilasi laporan LaTeX IEEEtran (`paper/`)**:
   ```bash
   cd paper
   pdflatex main.tex
   bibtex main
   pdflatex main.tex
   pdflatex main.tex
   ```
   *(Atau unggah seluruh isi folder `paper/` ke Overleaf lalu jalankan Build/Recompile.)*
