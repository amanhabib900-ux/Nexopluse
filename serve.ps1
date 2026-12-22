param(
  [int]$Port = 4173
)

$Root = $PSScriptRoot
$Prefix = "http://localhost:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()
Write-Host "NexoPulse running at $Prefix (Ctrl+C to stop)"

$Mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.ico'  = 'image/x-icon'
}

try {
  while ($Listener.IsListening) {
    $Ctx = $Listener.GetContext()
    try {
      $ReqPath = $Ctx.Request.Url.AbsolutePath.TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = 'index.html' }
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $ReqPath))

      if (-not $FullPath.StartsWith($Root) -or -not (Test-Path $FullPath -PathType Leaf)) {
        $Ctx.Response.StatusCode = 404
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes('Not Found')
        $Ctx.Response.ContentLength64 = $Bytes.Length
        if ($Ctx.Request.HttpMethod -ne 'HEAD') {
          $Ctx.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        }
        $Ctx.Response.Close()
        continue
      }

      $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
      $Ctx.Response.ContentType = if ($Mime.ContainsKey($Ext)) { $Mime[$Ext] } else { 'application/octet-stream' }
      $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
      $Ctx.Response.ContentLength64 = $Bytes.Length
      if ($Ctx.Request.HttpMethod -ne 'HEAD') {
        $Ctx.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      }
      $Ctx.Response.Close()
    } catch {
      try { $Ctx.Response.Abort() } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
