$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
node build.mjs
if ($LASTEXITCODE -ne 0) { throw 'Web build failed' }
$sdk = 'tools\webview2'
if (-not (Test-Path -LiteralPath "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
    Invoke-WebRequest -Uri 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' -OutFile 'tools\webview2.zip'
    Expand-Archive -LiteralPath 'tools\webview2.zip' -DestinationPath $sdk -Force
}
foreach ($part in @('Core', 'WinForms')) {
    Copy-Item -LiteralPath "$sdk\lib\net462\Microsoft.Web.WebView2.$part.dll" -Destination 'dist' -Force
}
Copy-Item -LiteralPath "$sdk\runtimes\win-x64\native\WebView2Loader.dll" -Destination 'dist' -Force
Copy-Item -LiteralPath "$sdk\LICENSE.txt" -Destination 'dist\WebView2-LICENSE.txt' -Force
Copy-Item -LiteralPath "$sdk\NOTICE.txt" -Destination 'dist\WebView2-NOTICE.txt' -Force
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /out:dist\WAKE.exe /win32icon:src\WAKE.ico /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:dist\Microsoft.Web.WebView2.Core.dll /reference:dist\Microsoft.Web.WebView2.WinForms.dll src\Windows.cs
if ($LASTEXITCODE -ne 0) { throw 'Windows build failed' }
Get-ChildItem -LiteralPath 'dist'
