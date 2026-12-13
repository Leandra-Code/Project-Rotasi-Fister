reset
set encoding utf8
set terminal pdfcairo enhanced color font 'Helvetica,11' size 5in,3.4in
set output 'plots/fig2_accel_angle.pdf'

set border 3 lw 1.0
set tics out nomirror
set grid lt 1 lc rgb '#D9D9D9' lw 0.6

set xlabel "Ramp Inclination Angle {/Symbol q} (°)"
set ylabel "Translational Acceleration a (m s^{-2})"
set xrange [5:45]
set yrange [0:5.8]
set key top left box opaque spacing 1.2 font 'Helvetica,10'

# Critical angle vertical markers (mu_s = 0.30)
set arrow 1 from 30.9638, graph 0 to 30.9638, graph 1 nohead dt 2 lw 1.2 lc rgb '#D55E00'
set arrow 2 from 34.9920, graph 0 to 34.9920, graph 1 nohead dt 2 lw 1.2 lc rgb '#009E73'
set arrow 3 from 41.9872, graph 0 to 41.9872, graph 1 nohead dt 2 lw 1.2 lc rgb '#0072B2'

set label 1 "{/Symbol q}_{crit} = 30.96°\n(k = 1.00)" at 29.8, 1.45 right tc rgb '#D55E00' font 'Helvetica,8.5'
set label 2 "{/Symbol q}_{crit} = 34.99°\n(k = 0.75)" at 34.2, 0.72 right tc rgb '#009E73' font 'Helvetica,8.5'
set label 3 "{/Symbol q}_{crit} = 41.99°\n(k = 0.50)" at 41.2, 2.25 right tc rgb '#0072B2' font 'Helvetica,8.5'

plot 'data/accel_vs_angle.dat' using 1:2 with lines lw 2.2 lc rgb '#0072B2' title "k = 0.50 (Solid fill)", \
     'data/accel_vs_angle.dat' using 1:3 with lines lw 2.2 dt 4 lc rgb '#009E73' title "k = 0.75 (Thick-wall/composite)", \
     'data/accel_vs_angle.dat' using 1:4 with lines lw 2.2 dt 2 lc rgb '#D55E00' title "k = 1.00 (Empty steel drum)"

set output
