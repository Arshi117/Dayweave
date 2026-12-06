# DW-009 (S6): logo B, the letter D holding a time block (decision D4).
# Geometry is drawn in the 64-unit design grid of docs/plans/DW-003-sketches and
# matches src/shared/logo-mark.ts, which draws the tray icon at runtime.
Add-Type -AssemblyName System.Drawing
$taskBuild = Join-Path (Split-Path $PSScriptRoot) 'build'
New-Item -ItemType Directory $taskBuild -Force | Out-Null

function New-RoundedRect([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = [Drawing.Drawing2D.GraphicsPath]::new()
  $d = 2 * $r
  $path.AddArc($x, $y, $d, $d, 180, 90); $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-LogoBitmap([int]$size) {
  $bitmap = [Drawing.Bitmap]::new($size, $size)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.ScaleTransform(($size / 64.0), ($size / 64.0))
  # Large sizes keep a small margin like other desktop icons; small ones use every pixel.
  $inset = if ($size -ge 48) { 2 } else { 0 }
  $tile = New-RoundedRect $inset $inset (64 - 2 * $inset) (64 - 2 * $inset) (16 - $inset)
  $letter = [Drawing.Drawing2D.GraphicsPath]::new()
  $letter.AddLine(19, 15, 30, 15); $letter.AddArc(13, 15, 34, 34, 270, 180); $letter.AddLine(30, 49, 19, 49); $letter.CloseFigure()
  $block = New-RoundedRect 26 27 13 10 3
  $ink = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(43, 44, 39))
  $paper = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(251, 249, 245))
  $amber = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(224, 168, 120))
  $graphics.FillPath($ink, $tile); $graphics.FillPath($paper, $letter); $graphics.FillPath($amber, $block)
  $graphics.Dispose(); $tile.Dispose(); $letter.Dispose(); $block.Dispose(); $ink.Dispose(); $paper.Dispose(); $amber.Dispose()
  return $bitmap
}

$taskImages = @()
foreach ($taskSize in @(16, 24, 32, 48, 64, 128, 256)) {
  $bitmap = New-LogoBitmap $taskSize
  $stream = [IO.MemoryStream]::new(); $bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
  $taskImages += , @($taskSize, $stream.ToArray())
  $bitmap.Dispose(); $stream.Dispose()
}
# electron-builder needs at least 512 px for the macOS icon.
$large = New-LogoBitmap 512
$large.Save((Join-Path $taskBuild 'icon.png'), [Drawing.Imaging.ImageFormat]::Png)
$large.Dispose()

$taskOutput = [IO.File]::Create((Join-Path $taskBuild 'icon.ico'))
$taskWriter = [IO.BinaryWriter]::new($taskOutput)
$taskWriter.Write([uint16]0); $taskWriter.Write([uint16]1); $taskWriter.Write([uint16]$taskImages.Count)
$taskOffset = 6 + 16 * $taskImages.Count
foreach ($taskImage in $taskImages) {
  $taskDimension = if ($taskImage[0] -eq 256) { 0 } else { $taskImage[0] }
  $taskWriter.Write([byte]$taskDimension); $taskWriter.Write([byte]$taskDimension)
  $taskWriter.Write([byte]0); $taskWriter.Write([byte]0); $taskWriter.Write([uint16]1); $taskWriter.Write([uint16]32)
  $taskWriter.Write([uint32]$taskImage[1].Length); $taskWriter.Write([uint32]$taskOffset)
  $taskOffset += $taskImage[1].Length
}
foreach ($taskImage in $taskImages) { $taskWriter.Write([byte[]]$taskImage[1]) }
$taskWriter.Dispose(); $taskOutput.Dispose()
Write-Output 'Generated Dayweave application icon (logo B).'
