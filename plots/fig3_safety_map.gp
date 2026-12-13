reset
set encoding utf8
set terminal pdfcairo enhanced color font 'Helvetica,11' size 5in,3.4in
set output 'plots/fig3_safety_map.pdf'

set border 3 lw 1.0
set tics out nomirror
set grid lt 1 lc rgb '#D9D9D9' lw 0.6

set xlabel "Static Friction Coefficient {/Symbol m}_{s} (–)"
set ylabel "Critical Ramp Angle {/Symbol q}_{crit} (°)"
set xrange [0.10:0.60]
set yrange [0:68]
set key top left box opaque spacing 1.2 font 'Helvetica,9.5'

# Reference surface friction lines
set arrow 1 from 0.20, graph 0 to 0.20, graph 1 nohead dt 3 lw 1.0 lc rgb '#666666'
set arrow 2 from 0.30, graph 0 to 0.30, graph 1 nohead dt 3 lw 1.0 lc rgb '#666666'
set arrow 3 from 0.45, graph 0 to 0.45, graph 1 nohead dt 3 lw 1.0 lc rgb '#666666'

set label 1 "Oily\n(0.20)" at 0.20, 4.5 center tc rgb '#444444' font 'Helvetica,8.5'
set label 2 "Dry concrete\n(0.30)" at 0.30, 4.5 center tc rgb '#444444' font 'Helvetica,8.5'
set label 3 "Rubber mat\n(0.45)" at 0.45, 4.5 center tc rgb '#444444' font 'Helvetica,8.5'

# Zone annotations
set label 4 "Slipping Hazard Zone" at 0.42, 60.5 center tc rgb '#D55E00' font 'Helvetica,10'
set label 5 "Safe Pure Rolling Zone" at 0.38, 17.0 center tc rgb '#0072B2' font 'Helvetica,10'

plot 'data/safety_map.dat' using 1:2 with lines lw 2.2 lc rgb '#0072B2' title "k = 0.50 (Solid fill)", \
     'data/safety_map.dat' using 1:3 with lines lw 2.2 dt 4 lc rgb '#009E73' title "k = 0.75 (Composite)", \
     'data/safety_map.dat' using 1:4 with lines lw 2.2 dt 2 lc rgb '#D55E00' title "k = 1.00 (Empty drum)"

set output
