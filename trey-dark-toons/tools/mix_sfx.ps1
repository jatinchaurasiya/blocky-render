param([string]$Video = 'out\gulf_dark_0-78s.mp4', [string]$Out = 'out\gulf_dark_0-78s_sfx.mp4', [double]$Len = 78.55)
$S = @{ wh='syn_whoosh.wav'; boom='syn_boom.wav'; tick='syn_tick.wav'; tock='syn_tock.wav'; pop='User_Interface_Click_Software_Interface_Pop_Up_Notification.wav'; neg='User_Interface_Alert_Notification_Message_Recieved_Negative_.wav'; chime='Chimes_UI_Glitch.wav'; open='Sci_Fi_Games_UI_Menu_Very_Short_Open_10.wav'; ok='User_Interface_Beep_Notification_Confirm_Positive.wav'; click='User_Interface_Click_Select_Smartphone_Short_03.wav'; msg='User_Interface_Alert_Notification_Message_Text.wav' }
$G = @{ wh=-13; boom=-9; tick=-13; tock=-13; pop=-9; neg=1; chime=-6; open=-8; ok=-8; click=-3; msg=-10 }
$L = @{ wh=0.9; boom=1.8; tick=0.06; tock=0.06; pop=1.0; neg=1.43; chime=2.2; open=1.6; ok=1.2; click=0.7; msg=1.1 }
$ev = New-Object System.Collections.ArrayList
function E($k,$t){ [void]$ev.Add(@($k,[double]$t)) }
foreach ($c in 5.45,8.3,16.07,20.37,22.57,26.2,35.7,39.42,43.4,48.2,50.3,54.9,61.84,65.55,68.65,75.26) { E 'wh' ($c-0.3) }
foreach ($c in 45.1,46.6,52.54,59.29,62.95,71.95) { E 'wh' ($c-0.3) }
E 'boom' 4.0; E 'boom' 9.9; E 'boom' 74.07; E 'boom' 76.96; E 'boom' 31.0
foreach ($t0 in 0.45,16.5,26.6,33.2,36.1,43.7,50.7,56.5,63.1,69.6,72.3) { for ($i=0;$i -lt 6;$i++){ E ($(if($i%2){'tock'}else{'tick'})) ($t0+$i*0.075) } }
E 'open' 20.4; E 'pop' 20.95; E 'click' 21.5
E 'open' 22.6; E 'click' 23.2; E 'click' 23.7; E 'click' 24.2; E 'click' 24.7; E 'pop' 25.0
E 'ok' 36.4; E 'chime' 39.45
E 'open' 48.2; E 'click' 48.7; E 'click' 48.95; E 'click' 49.2; E 'click' 49.45; E 'pop' 49.3
for ($i=0;$i -lt 14;$i++){ E ($(if($i%2){'tock'}else{'tick'})) (50.3+$i*0.135+0.15) }
for ($i=0;$i -lt 9;$i++){ E 'tick' (56.3+$i*0.33) }; E 'neg' 59.35
E 'open' 65.6; E 'click' 66.0; E 'pop' 67.05; E 'msg' 67.4
E 'open' 75.3; E 'click' 75.8
$in = @('-i',$Video); $fc = @(); $lab = @(); $n = 1
foreach ($e in $ev) { $k=$e[0]; $ms=[int]([Math]::Max(0.0,[double]$e[1])*1000); $in += @('-i',"public\sfx\$($S[$k])"); $fd=[Math]::Min(0.08,$L[$k]/3); $fo=$L[$k]-$fd
  $fc += "[$n`:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:$($L[$k]),afade=t=out:st=$fo`:d=$fd,apad=pad_dur=0.2,volume=$($G[$k])dB,adelay=$ms|$ms[s$n]"; $lab += "[s$n]"; $n++ }
$mixS = "$($lab -join '')amix=inputs=$($lab.Count):normalize=0"
$enc = New-Object Text.UTF8Encoding $false
[IO.File]::WriteAllText("$PWD\out\sfx_filter.txt", (($fc + "[0:a]aformat=sample_rates=48000:channel_layouts=stereo[v]" + "$mixS[sfx]" + "[v][sfx]amix=inputs=2:normalize=0,alimiter=limit=0.89[a]") -join ";`n"), $enc)
[IO.File]::WriteAllText("$PWD\out\sfx_only.txt", (($fc + "$mixS[a]") -join ";`n"), $enc)
"events $($ev.Count)"
& ffmpeg -y -loglevel error @in '-/filter_complex' out\sfx_filter.txt -map 0:v -map '[a]' -c:v copy -c:a aac -b:a 192k -t $Len $Out; "mix $LASTEXITCODE"
& ffmpeg -y -loglevel error @in '-/filter_complex' out\sfx_only.txt -map '[a]' -t $Len out\sfx_stem.wav; "stem $LASTEXITCODE"
