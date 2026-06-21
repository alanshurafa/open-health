param(
    [int]$Port = 3020,
    [ValidateSet("start", "dev")]
    [string]$Mode = "start"
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$pgBin = Join-Path $env:USERPROFILE "scoop\apps\postgresql\current\bin"
$pgData = Join-Path $env:USERPROFILE "scoop\apps\postgresql\current\data"
$pgLog = Join-Path $env:USERPROFILE "scoop\apps\postgresql\current\postgresql-open-health.log"
$databaseUrl = "postgres://postgres:mysecretpassword@localhost:5432/open-health"

if (!(Test-Path (Join-Path $pgBin "pg_ctl.exe"))) {
    throw "PostgreSQL was not found under Scoop. Run: scoop install postgresql"
}

Push-Location $repoRoot
try {
    if (!(Test-NetConnection -ComputerName localhost -Port 5432 -InformationLevel Quiet)) {
        & (Join-Path $pgBin "pg_ctl.exe") -D $pgData -l $pgLog start | Out-Host
        Start-Sleep -Seconds 4
    }

    $env:PGPASSWORD = "mysecretpassword"
    $exists = & (Join-Path $pgBin "psql.exe") -h localhost -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'open-health'"
    if ($exists -ne "1") {
        & (Join-Path $pgBin "createdb.exe") -h localhost -U postgres "open-health"
    }

    $env:DATABASE_URL = $databaseUrl
    npx prisma db push --skip-generate
    if ($Mode -eq "start") {
        if (!(Test-Path (Join-Path $repoRoot ".next\BUILD_ID"))) {
            npm run build
        }
        npm run start -- -p $Port
    }
    else {
        npm run dev -- -p $Port
    }
}
finally {
    Pop-Location
}
