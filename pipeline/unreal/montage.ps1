# Montage ffmpeg de la vidéo villa : accroche, maquette blanche -> projet réel, textes, carton de fin ZAHR.
# Usage : .\montage.ps1 -Frames C:\ZAHR-rendu\rendus\video -Out ..\..\videos\zahr-villa-unreal.mp4
# Entrées : <Frames>\real\f.00000.jpeg ... (film complet) et <Frames>\clay\f.000NN.jpeg (passage maquette blanche).
param([string]$Frames = "C:\ZAHR-rendu\rendus\video", [string]$Out = "$PSScriptRoot\..\..\videos\zahr-villa-unreal.mp4",
      [double]$ClayAt = 2.667, [int]$Fps = 30, [int]$Crf = 20,
      [string]$Music = "", [double]$MusicStart = 13.15, [string]$Voice = "", [double[]]$VoiceAt = @(0.3, 2.9, 9.0, 19.6, -7.3),
      [int[]]$Cuts = @(80, 239, 318, 398, 478, 557, 637, 716, 756, 796, 876, 955))   # premières images de chaque plan (render_video.py)   # musique facultative : extrait démarré à MusicStart (s), coupes calées dessus
$ff = (Get-Command ffmpeg -ErrorAction SilentlyContinue).Source
if (-not $ff) { $ff = (Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter ffmpeg.exe -ErrorAction SilentlyContinue | Select-Object -First 1).FullName }
if (-not $ff) { throw "ffmpeg introuvable" }
# Le flou de mouvement mélange les deux caméras sur les 2 images d'une coupe : on les remplace par leurs voisines nettes.
foreach ($c in $Cuts) { $p = { param($i) "$Frames\real\f.{0:D5}.jpeg" -f $i }; if (Test-Path (& $p ($c + 1))) { Copy-Item (& $p ($c - 2)) (& $p ($c - 1)) -Force; Copy-Item (& $p ($c + 1)) (& $p $c) -Force } }
$n = (Get-ChildItem "$Frames\real" -Filter *.jpeg).Count; $dur = $n / $Fps
$clay = Get-ChildItem "$Frames\clay" -Filter *.jpeg | Sort-Object Name
$c0 = [int]($clay[0].BaseName.Split('.')[1]); $cd = $clay.Count / $Fps
$w = Join-Path $env:TEMP "zahr_montage"; New-Item -ItemType Directory -Force $w | Out-Null
Copy-Item C:\Windows\Fonts\segoeuib.ttf "$w\b.ttf" -Force; Copy-Item C:\Windows\Fonts\segoeuil.ttf "$w\l.ttf" -Force
$utf = New-Object Text.UTF8Encoding $false
$txt = @{ t1 = "ET SI VOTRE PLAN PRENAIT VIE ?"; t2 = "Du plan 3D…"; t3 = "…au projet réel"; e1 = "ZAHR"; e2 = "donne vie à vos projets immobiliers"; e3 = "zahr.fr" }
foreach ($k in $txt.Keys) { [IO.File]::WriteAllText("$w\$k.txt", $txt[$k], $utf) }
function T($file, $font, $size, $y, $a, $b) {   # texte centré, apparition et disparition en fondu
    "drawtext=fontfile=$font.ttf:textfile=$file.txt:fontsize=${size}:fontcolor=white:shadowcolor=black@0.55:shadowx=2:shadowy=3:x=(w-text_w)/2:y=${y}:enable='between(t,$a,$b)':alpha='if(lt(t,$a+0.35),(t-$a)/0.35,if(gt(t,$b-0.35),($b-t)/0.35,1))'"
}
$e = [Math]::Round($dur - 4.6, 2); $fin = [Math]::Round($dur, 2); $fo = [Math]::Round($dur - 0.7, 2)
$cf = [Math]::Round($cd * 0.42, 2); $cdur = [Math]::Round($cd * 0.45, 2)
$fc = @(
  "[1:v]format=yuva420p,fade=t=out:st=${cf}:d=${cdur}:alpha=1,setpts=PTS+$ClayAt/TB[c]",
  "[0:v][c]overlay=eof_action=pass,eq=contrast=1.04:saturation=1.04,noise=alls=5:allf=t[v0]",
  "[v0]drawbox=x=0:y=0:w=iw:h=ih:color=black@0.55:t=fill:enable='between(t,$e,$fin)'[v1]",
  ("[v1]" + (T t1 b 76 "h*0.44" 0.15 ($ClayAt - 0.1)) + "," + (T t2 l 64 "h*0.80" ($ClayAt + 0.3) ($ClayAt + $cf + 0.4)) + "," +
   (T t3 b 64 "h*0.80" ($ClayAt + $cf + $cdur) ($ClayAt + $cd + 1.6)) + "," +
   (T e1 b 150 "h*0.33" ($e + 0.3) $fin) + "," + (T e2 b 50 "h*0.52" ($e + 0.9) $fin) + "," + (T e3 b 62 "h*0.64" ($e + 1.6) $fin) +
   ",fade=t=in:st=0:d=0.25,fade=t=out:st=${fo}:d=0.7,format=yuv420p[v]")
) -join ";"
New-Item -ItemType Directory -Force (Split-Path $Out) | Out-Null
Push-Location $w
$au = @(); $am = @("-an"); $ai = 2; $mix = @()
if ($Music) {
    $au += "-ss", $MusicStart, "-t", $dur, "-i", $Music; $ao = [Math]::Round($dur - 1.6, 2)
    $fc += ";[${ai}:a]afade=t=in:st=0:d=0.15,afade=t=out:st=${ao}:d=1.6,loudnorm=I=-16:TP=-1.5[mu]"; $ai++
}
if ($Voice) {   # voix off : <Voice>\v1.wav ... placées aux instants -VoiceAt (secondes ; négatif = compté depuis la fin)
    $vs = Get-ChildItem $Voice -Filter "v*.wav" | Sort-Object Name; $k = 0; $lab = @()
    foreach ($v in $vs) {
        $at = $VoiceAt[$k]; if ($at -lt 0) { $at = $dur + $at }; $ms = [int]($at * 1000)
        $au += "-i", $v.FullName; $fc += ";[${ai}:a]aresample=48000,adelay=${ms}:all=1[vo$k]"; $lab += "[vo$k]"; $ai++; $k++
    }
    $fc += ";" + ($lab -join "") + "amix=inputs=$($lab.Count):normalize=0,loudnorm=I=-13:TP=-1.5,asplit[vo][sc]"
    if ($Music) { $fc += ";[mu][sc]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450[mud];[mud][vo]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]" } else { $fc += ";[vo]anull[a];[sc]anullsink" }
    $am = @("-map", "[a]", "-c:a", "aac", "-b:a", "192k")
} elseif ($Music) { $fc += ";[mu]anull[a]"; $am = @("-map", "[a]", "-c:a", "aac", "-b:a", "192k") }
& $ff -y -hide_banner -loglevel error -framerate $Fps -start_number 0 -i "$Frames\real\f.%05d.jpeg" -framerate $Fps -start_number $c0 -i "$Frames\clay\f.%05d.jpeg" @au `
    -filter_complex $fc -map "[v]" @am -r $Fps -c:v libx264 -preset slow -crf $Crf -maxrate 14M -bufsize 28M -pix_fmt yuv420p -movflags +faststart $Out
Pop-Location
"$Out : $([math]::Round((Get-Item $Out).Length / 1MB, 1)) Mo, $([math]::Round($dur, 1)) s"
