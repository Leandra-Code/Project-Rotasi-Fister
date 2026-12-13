reset
set encoding utf8
set terminal pdfcairo enhanced color font 'Helvetica,11' size 5in,3.4in
set output 'plots/fig4_convergence.pdf'

set border 3 lw 1.0
set tics out nomirror
set grid lt 1 lc rgb '#D9D9D9' lw 0.6

set logscale xy
set format x "10^{%T}"
set format y "10^{%T}"
set xrange [5e-4:2e-1]
set yrange [1e-4:1e-1]

set xlabel "Time Step {/Symbol D}t (s)"
set ylabel "Relative Velocity Error |v_{num} - v_{ana}| / v_{ana}"
set key bottom right box opaque spacing 1.2 font 'Helvetica,10'

set label 1 "Observed slope ≈ 1.00\n(First-order Euler-Cromer)" at 1.4e-3, 1.8e-2 left tc rgb '#333333' font 'Helvetica,9.5'

plot 'data/convergence.dat' using 1:4 with linespoints pt 7 ps 1.1 lw 2.0 lc rgb '#0072B2' title "Euler-Cromer ({/Symbol q} = 15°, k = 1.0)", \
     0.38 * x with lines dt 2 lw 1.6 lc rgb '#D55E00' title "Reference O({/Symbol D}t)"

set output
