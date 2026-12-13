reset
set encoding utf8
set terminal pdfcairo enhanced color font 'Helvetica,11' size 5in,3.4in
set output 'plots/fig1_velocity_time.pdf'

set border 3 lw 1.0
set tics out nomirror
set grid lt 1 lc rgb '#D9D9D9' lw 0.6

set multiplot layout 1,2 margins 0.12, 0.98, 0.17, 0.85 spacing 0.14

# Panel (a): Pure Rolling (theta = 15 deg)
set title "(a) Pure Rolling ({/Symbol q} = 15°)" font 'Helvetica,11'
set xlabel "Time t (s)"
set ylabel "Velocity (m s^{-1})"
set xrange [0:2.3]
set yrange [0:3.2]
set key top left box opaque spacing 1.2 font 'Helvetica,9'
set label 1 "v(t) = {/Symbol w}(t)r\n(no slip)" at 1.25, 0.95 tc rgb '#333333' font 'Helvetica,9'

plot 'data/vel_time_15deg.dat' using 1:2 with lines lw 2.4 lc rgb '#0072B2' title "v(t)", \
     'data/vel_time_15deg.dat' using 1:3 with lines lw 1.8 dt 2 lc rgb '#D55E00' title "{/Symbol w}(t)r"

# Panel (b): Rolling + Slipping (theta = 35 deg)
unset label 1
set title "(b) Rolling + Slipping ({/Symbol q} = 35°)" font 'Helvetica,11'
set xlabel "Time t (s)"
unset ylabel
set xrange [0:1.35]
set yrange [0:5.2]
set key top left box opaque spacing 1.2 font 'Helvetica,9'
set arrow 1 from 1.10, 2.13 to 1.10, 4.06 heads size screen 0.018,20 lw 1.2 lc rgb '#333333'
set label 2 "Slip\n(v > {/Symbol w}r)" at 1.04, 2.85 right tc rgb '#333333' font 'Helvetica,9'

plot 'data/vel_time_35deg.dat' using 1:2 with lines lw 2.2 lc rgb '#0072B2' title "v(t)", \
     'data/vel_time_35deg.dat' using 1:3 with lines lw 2.0 dt 2 lc rgb '#D55E00' title "{/Symbol w}(t)r"

unset multiplot
set output
