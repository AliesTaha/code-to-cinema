#!/bin/sh
# render_proofs.sh: re-render every proof image of the android rig. Run from the project root:  sh assets/characters/tools/render_proofs.sh
P=assets/characters/pose_test.html; O=assets/characters
r() { q="$1"; out="$2"; w="${3:-1280}"; h="${4:-720}"; node tools/render.mjs still --page $P --q "$q" --w $w --h $h --out "$O/$out" 2>&1 | grep -E "still|ERROR|error" | grep -v favicon | grep -v "Failed to load resource"; }
for v in front side three; do r "pose=seated&views=$v" pose_seated_$v.png; done
r "pose=seated&views=back,right,top,hands" pose_seated_more.png 1920 1080
r "pose=seated&views=hip,elbow,chestS,handsL" pose_seated_details.png 1920 1080
r "pose=standing&views=fullfront,full,fullside,fullback&cols=4" pose_standing_idle.png 1920 720
r "pose=walk&views=full&times=0.24" pose_walk_midstride.png
r "pose=walk&views=fullside&times=0,0.12,0.24,0.36,0.48,0.6,0.72,0.84&cols=8" pose_walk_strip.png 1920 420
r "pose=idleclip&views=full&times=1.25" pose_idle_clip.png
r "pose=pen&views=three,pen1,pen5,pen3" pose_seated_pen.png 1920 1080
r "pose=read&views=three,side" pose_seated_read.png 1920 540
r "pose=standup&views=side&times=0,0.2,0.35,0.5,0.65,0.8,0.9,1&cols=4" pose_standup_strip.png 1920 1080
r "pose=look&views=upper,upper34" pose_look_round.png 1920 540
r "pose=handpen&views=hRfront,hR34,hR34b,hRpalm&cols=4" pose_pen_grip_hand.png 1920 480
r "pose=seated&world=1&views=three,side" pose_seated_worldspace.png 1920 540
r "pose=tpose&mat=clay&face=1&views=tHeadF,tHead,tHead45,tHeadS&cols=4" xbot_face_proto.png 1920 480
r "pose=seated&mat=film&views=ecuFace,ecuFace2,ecuHands,three" pose_film_material_test.png 1920 1080
