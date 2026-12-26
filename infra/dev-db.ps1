# Starts a private PostgreSQL for development, for PCs without Docker.
# Uses its own data folder and port 55432, so an existing PostgreSQL is not touched.
#   powershell -ExecutionPolicy Bypass -File infra\dev-db.ps1          (start)
#   powershell -ExecutionPolicy Bypass -File infra\dev-db.ps1 -Stop    (stop)
param([string]$DataDir = "$env:LOCALAPPDATA\linelekunda-dev-db", [switch]$Stop)
$ErrorActionPreference = 'Stop'
$bin = Get-ChildItem "$env:ProgramFiles\PostgreSQL" -Directory | Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
if (-not $bin) { throw 'PostgreSQL is not installed' }
$bin = Join-Path $bin.FullName 'bin'
if ($Stop) { & "$bin\pg_ctl.exe" -D $DataDir -m fast stop; exit $LASTEXITCODE }
$env:PGPASSWORD = 'linelekunda'
if (-not (Test-Path "$DataDir\PG_VERSION")) {
  $pw = New-TemporaryFile
  [IO.File]::WriteAllText($pw, $env:PGPASSWORD)
  & "$bin\initdb.exe" -D $DataDir -U linelekunda -E UTF8 --locale=C -A scram-sha-256 "--pwfile=$pw" | Out-Null
  $code = $LASTEXITCODE; Remove-Item $pw
  if ($code) { throw 'initdb failed' }
}
& "$bin\pg_isready.exe" -q -h 127.0.0.1 -p 55432
if ($LASTEXITCODE) {
  Start-Process "$bin\pg_ctl.exe" -WindowStyle Hidden -ArgumentList "-D `"$DataDir`" -l `"$DataDir\server.log`" -w -o `"-p 55432 -c listen_addresses=127.0.0.1`" start"
  foreach ($i in 1..30) { Start-Sleep 1; & "$bin\pg_isready.exe" -q -h 127.0.0.1 -p 55432; if (-not $LASTEXITCODE) { break } }
  if ($LASTEXITCODE) { throw "Database did not start. See $DataDir\server.log" }
}
foreach ($db in 'linelekunda', 'linelekunda_test') {
  $found = & "$bin\psql.exe" -h 127.0.0.1 -p 55432 -U linelekunda -d postgres -tAc "select 1 from pg_database where datname='$db'"
  if ($found -ne '1') { & "$bin\createdb.exe" -h 127.0.0.1 -p 55432 -U linelekunda $db }
}
'Database ready on 127.0.0.1:55432'
