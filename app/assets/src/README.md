The shipped app icon reuses the exact build 11 (C3-v9-oikea-palkit) artwork:
same navy gradient, flag-cloud silhouette, official 18:11 cross, and yellow
soft sun with short palkit rays. Only position and uniform scale changed, to
follow the Apple Weather layout (large cloud, sun in the upper right, about
a quarter of the sun covered).

Parameters used for this revision:
- cloud scale S=830 (width 0.88*S = 730 px, 71% of the 1024 canvas)
- sun radius r=170 (diameter / cloud width = 0.466; build 11 was 0.55)
- cloud visual centre approximately (475, 515)
- sun centre (715, 309)
- visible rays, degrees clockwise from up: 0, 45, 90, 135, 315
- rays behind the cloud omitted: 180, 225, 270

The source generator lives with the original icon work
(suomisaa-icons/work/gen_c3_v9.py and its parents). Do not hand-edit
icon.png; regenerate from that artwork.
