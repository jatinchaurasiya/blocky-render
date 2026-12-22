# Downloads Esri World Imagery tiles and stitches the two sheets the map shots use.
# Run from the project folder: powershell -ExecutionPolicy Bypass -File tools\build_maps.ps1
# Credit wherever the video is published: Map imagery (c) Esri, Maxar, Earthstar Geographics.
$tmp = Join-Path $env:TEMP 'dark_toons_tiles'
node tools\fetch_tiles.mjs "$tmp\gulf" 7 72 87 44 59
ffmpeg -y -loglevel error -framerate 1 -i "$tmp\gulf\%04d.jpg" -vf "tile=16x16" -frames:v 1 -q:v 3 public\maps\gulf_sat.jpg
node tools\fetch_tiles.mjs "$tmp\world" 4 0 15 2 9
ffmpeg -y -loglevel error -framerate 1 -i "$tmp\world\%04d.jpg" -vf "tile=16x8" -frames:v 1 -q:v 3 public\maps\world_sat.jpg
Get-ChildItem public\maps