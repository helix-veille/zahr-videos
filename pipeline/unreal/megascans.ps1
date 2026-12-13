# Range les surfaces Megascans téléchargées depuis Fab (jeux de textures .zip) dans <PH>\tex\ms_<clé>\
# sous les noms attendus par build_scene.py : diff, nor, rough, ao, disp (.jpg).
# Usage : .\megascans.ps1            (lit le dossier Téléchargements, écrit dans C:\ZAHR-rendu\ph)
param([string]$From = "$env:USERPROFILE\Downloads", [string]$PH = "C:\ZAHR-rendu\ph")
$map = [ordered]@{ black_marble_tiles = 'marble'; slate_rock = 'rock'; gray_plaster = 'plaster'; varnished_wood_planks = 'parquet'; clean_wood_planks = 'planks'; forest_floor = 'ground' }
$kinds = [ordered]@{ BaseColor = 'diff'; Normal = 'nor'; Roughness = 'rough'; AO = 'ao'; Displacement = 'disp' }
foreach ($p in $map.Keys) {
    $zip = Get-ChildItem $From -Filter "$p*_?k.zip" | Sort-Object Length -Descending | Select-Object -First 1   # la plus haute résolution présente
    if (-not $zip) { "$p : absent"; continue }
    $tmp = "$PH\ms\$($map[$p])"; Expand-Archive $zip.FullName $tmp -Force
    $dst = "$PH\tex\ms_$($map[$p])"; New-Item -ItemType Directory -Force $dst | Out-Null
    $got = foreach ($k in $kinds.Keys) {
        $f = Get-ChildItem $tmp -Recurse -Filter "*_$k.jpg" | Select-Object -First 1
        if ($f) { Copy-Item $f.FullName "$dst\$($kinds[$k]).jpg" -Force; $kinds[$k] }
    }
    "$p -> ms_$($map[$p]) ($($zip.Name)) : $($got -join ', ')"
}
