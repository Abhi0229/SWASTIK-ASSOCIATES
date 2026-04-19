$path = "c:\Users\abhis\OneDrive\Desktop\SWASTIKASSOCIATES\swastik-associates\frontend"

# Traditional Hindu Swastik path - rounded corners, flowing arms (100x100 viewBox)
$swastikPath = "M 40,5 L 60,5 L 85,5 Q 95,5 95,15 L 95,19 Q 95,25 89,25 L 67,25 Q 60,25 60,32 L 60,34 Q 60,40 66,40 L 95,40 L 95,85 Q 95,95 85,95 L 81,95 Q 75,95 75,89 L 75,67 Q 75,60 68,60 L 66,60 Q 60,60 60,66 L 60,89 Q 60,95 54,95 L 15,95 Q 5,95 5,85 L 5,81 Q 5,75 11,75 L 33,75 Q 40,75 40,68 L 40,66 Q 40,60 34,60 L 11,60 Q 5,60 5,54 L 5,15 Q 5,5 15,5 L 19,5 Q 25,5 25,11 L 25,33 Q 25,40 32,40 L 34,40 Q 40,40 40,34 L 40,5 Z"

# 40x40 display SVG (navbar / footer) - solid gold, no gradient ID conflict
$svgNavbar = @"
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="40" height="40" style="flex-shrink:0" aria-label="Swastik"><path fill="#C9A84C" d="$swastikPath"/><circle fill="#C9A84C" cx="78" cy="33" r="6"/><circle fill="#C9A84C" cx="68" cy="78" r="6"/><circle fill="#C9A84C" cx="23" cy="68" r="6"/><circle fill="#C9A84C" cx="33" cy="23" r="6"/></svg>
"@.Trim()

# 60x60 display SVG (admin login card)
$svgLogin = @"
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="60" height="60" style="flex-shrink:0" aria-label="Swastik"><path fill="#C9A84C" d="$swastikPath"/><circle fill="#C9A84C" cx="78" cy="33" r="6"/><circle fill="#C9A84C" cx="68" cy="78" r="6"/><circle fill="#C9A84C" cx="23" cy="68" r="6"/><circle fill="#C9A84C" cx="33" cy="23" r="6"/></svg>
"@.Trim()

# Old SVGs to replace (the sharp geometric ones from before)
$oldNavbar40 = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40" style="flex-shrink:0" aria-label="Swastik"><path fill="#C9A84C" d="M16,2 L24,2 L38,2 L38,10 L24,10 L24,16 L38,16 L38,38 L30,38 L30,24 L24,24 L24,38 L16,38 L2,38 L2,30 L16,30 L16,24 L2,24 L2,2 L10,2 L10,16 L16,16 Z"/></svg>'
$oldLogin60  = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="60" height="60" style="flex-shrink:0" aria-label="Swastik"><path fill="#C9A84C" d="M16,2 L24,2 L38,2 L38,10 L24,10 L24,16 L38,16 L38,38 L30,38 L30,24 L24,24 L24,38 L16,38 L2,38 L2,30 L16,30 L16,24 L2,24 L2,2 L10,2 L10,16 L16,16 Z"/></svg>'

Get-ChildItem -Path $path -Recurse -Include "*.html" | ForEach-Object {
    $c = [System.IO.File]::ReadAllText($_.FullName, [System.Text.Encoding]::UTF8)
    $n = $c
    $n = $n.Replace($oldNavbar40, $svgNavbar)
    $n = $n.Replace($oldLogin60,  $svgLogin)
    if ($c -ne $n) {
        [System.IO.File]::WriteAllText($_.FullName, $n, [System.Text.Encoding]::UTF8)
        Write-Host "Logo updated: $($_.Name)"
    }
}

# Also update favicon in all HTML files
$oldFaviconPath = "M16,2 L24,2 L38,2 L38,10 L24,10 L24,16 L38,16 L38,38 L30,38 L30,24 L24,24 L24,38 L16,38 L2,38 L2,30 L16,30 L16,24 L2,24 L2,2 L10,2 L10,16 L16,16 Z"
$newFaviconPath = $swastikPath -replace "'", "%27"

Get-ChildItem -Path $path -Recurse -Include "*.html" | ForEach-Object {
    $c = [System.IO.File]::ReadAllText($_.FullName, [System.Text.Encoding]::UTF8)
    $n = $c.Replace($oldFaviconPath, $newFaviconPath)
    if ($c -ne $n) {
        [System.IO.File]::WriteAllText($_.FullName, $n, [System.Text.Encoding]::UTF8)
        Write-Host "Favicon updated: $($_.Name)"
    }
}

Write-Host "All done."
