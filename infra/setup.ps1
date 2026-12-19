<#
.SYNOPSIS
  One-time Azure setup for NetSteam: creates all Azure resources and wires up
  GitHub Actions so pushes to main deploy automatically.

.DESCRIPTION
  1. Creates (or reuses) a resource group.
  2. Deploys infra/main.bicep: Container Apps, container registry, PostgreSQL,
     GitHub OIDC identity. The first run starts a placeholder container; the
     GitHub Actions deploy replaces it with the NetSteam image.
  3. Saves the values GitHub Actions needs as repository secrets/variables
     (uses the GitHub CLI if installed and logged in, otherwise prints them).

  Safe to re-run: Bicep deployments are idempotent. Re-running with new
  generated secrets would rotate the DB password and JWT secret, so the script
  reuses the ones it saved in infra/.secrets.local.json.

.EXAMPLE
  ./infra/setup.ps1
  ./infra/setup.ps1 -CustomDomains netsteam-demo.com, www.netsteam-demo.com
  ./infra/setup.ps1 -EnvironmentName ''   # create a dedicated environment instead
#>
[CmdletBinding()]
param(
  [string]$ResourceGroup = 'netsteam-rg',
  # Region for NetSteam's resources. When sharing an environment, its region is
  # used instead (a Container App must be in its environment's region).
  [string]$Location = 'eastus2',
  # Existing Container Apps environment to deploy into. This subscription allows
  # only one environment, so NetSteam shares bullseye-env. Pass -EnvironmentName ''
  # to create a dedicated environment instead.
  [string]$EnvironmentResourceGroup = 'bullseye-demo',
  [string]$EnvironmentName = 'bullseye-env',
  # 1 = always one replica running, so pages load instantly (default).
  # 0 = scale to zero when idle: cheapest, but the first visit after idle waits
  # a few seconds for a container to start.
  [ValidateRange(0, 1)]
  [int]$MinReplicas = 1,
  # Custom domains to add (DNS records must exist first; the script prints them).
  # Domains already on the app are always kept, so re-runs don't need this.
  [string[]]$CustomDomains = @(),
  [string]$AppName = 'netsteam',
  [string]$GitHubRepo = 'W-the-V/NetSteam',
  [string]$GitHubEnvironment = 'production'
)

# 'Continue' because Windows PowerShell 5.1 turns stderr from native tools
# (az/gh warnings) into terminating errors under 'Stop'. Exit codes are
# checked explicitly instead.
$ErrorActionPreference = 'Continue'
$infraDir = $PSScriptRoot
$secretsFile = Join-Path $infraDir '.secrets.local.json'

function New-RandomSecret([int]$Length = 32) {
  $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'.ToCharArray()
  $bytes = New-Object byte[] $Length
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $s = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
  # Guarantee upper, lower and digit for PostgreSQL's complexity rules.
  return 'Aa1' + $s
}

function Assert-Command($name, $hint) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "$name not found. $hint"
  }
}

Assert-Command 'az' 'Install the Azure CLI: https://aka.ms/installazurecli'

# --- Azure login --------------------------------------------------------------
$account = az account show -o json 2>$null | ConvertFrom-Json
if (-not $account) {
  az login | Out-Null
  $account = az account show -o json | ConvertFrom-Json
  if (-not $account) { throw 'Azure login failed.' }
}
Write-Host "Subscription: $($account.name) ($($account.id))" -ForegroundColor Cyan

# --- Secrets (generated once, reused on re-runs) ------------------------------
if (Test-Path $secretsFile) {
  $secrets = Get-Content $secretsFile -Raw | ConvertFrom-Json
  Write-Host "Reusing secrets from $secretsFile"
} else {
  $secrets = [pscustomobject]@{
    postgresAdminPassword = New-RandomSecret 32
    jwtSecret             = New-RandomSecret 48
  }
  $secrets | ConvertTo-Json | Out-File -Encoding utf8 $secretsFile
  Write-Host "Generated secrets -> $secretsFile (git-ignored; keep it safe)"
}

# --- Resource providers & group -----------------------------------------------
foreach ($ns in 'Microsoft.App', 'Microsoft.ContainerRegistry', 'Microsoft.OperationalInsights', 'Microsoft.DBforPostgreSQL', 'Microsoft.ManagedIdentity') {
  az provider register --namespace $ns --only-show-errors | Out-Null
}

# A resource group's own region is only metadata; resources go to $Location
# (passed to Bicep below), so an existing group in another region is reused.
$groupExists = az group exists --name $ResourceGroup
if ($groupExists -eq 'true') {
  Write-Host "Using existing resource group $ResourceGroup" -ForegroundColor Cyan
} else {
  Write-Host "Creating resource group $ResourceGroup in $Location..." -ForegroundColor Cyan
  az group create --name $ResourceGroup --location $Location -o none
  if ($LASTEXITCODE -ne 0) { throw 'Could not create the resource group.' }
}

# --- Shared Container Apps environment ---------------------------------------
$envParams = @()
if ($EnvironmentName) {
  $sharedEnv = az resource show --resource-group $EnvironmentResourceGroup --name $EnvironmentName `
    --resource-type Microsoft.App/managedEnvironments -o json 2>$null | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0 -or -not $sharedEnv) {
    throw "Container Apps environment '$EnvironmentName' not found in resource group '$EnvironmentResourceGroup'."
  }
  # 'Central US' -> 'centralus'
  $Location = ($sharedEnv.location -replace '\s', '').ToLower()
  $envParams = @("existingEnvironmentId=$($sharedEnv.id)")
  $profileNames = @($sharedEnv.properties.workloadProfiles | ForEach-Object { $_.name })
  if ($profileNames -contains 'Consumption') { $envParams += 'workloadProfileName=Consumption' }
  Write-Host "Sharing Container Apps environment $EnvironmentName ($Location)" -ForegroundColor Cyan
}

# --- Keep the running image on re-runs ---------------------------------------
# Bicep sets the container image; reuse whatever GitHub Actions last deployed so
# re-running this script doesn't roll the app back to the placeholder.
$containerAppName = "$AppName-app"
$existingApp = az resource show --resource-group $ResourceGroup --name $containerAppName `
  --resource-type Microsoft.App/containerApps -o json 2>$null | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { $existingApp = $null }
$imageParam = @()
if ($existingApp) {
  $currentImage = $existingApp.properties.template.containers[0].image
  Write-Host "Keeping current image: $currentImage"
  $imageParam = @("containerImage=$currentImage")
}

# --- Custom domains -----------------------------------------------------------
# Keep every domain already on the app (with its certificate), then add the
# ones passed in -CustomDomains whose DNS records are in place.
function Test-ApexDomain([string]$name) { return ($name.Split('.').Count -eq 2) }

$domains = [ordered]@{}   # hostname -> certificate resource ID ('' = not bound yet)
if ($existingApp) {
  foreach ($d in @($existingApp.properties.configuration.ingress.customDomains)) {
    if ($d -and $d.name) { $domains[$d.name.ToLower()] = [string]$d.certificateId }
  }
}
$requested = @($CustomDomains | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ -and -not $domains.Contains($_) })

if ($requested.Count -gt 0 -and -not $existingApp) {
  Write-Host 'Custom domains can be added once the app exists. Re-run this script with -CustomDomains after this run.' -ForegroundColor Yellow
  $requested = @()
}
# Managed certificates in the environment (issued or still pending), by hostname
$certs = $null
if ($existingApp -and ($requested.Count -gt 0 -or @($domains.Values | Where-Object { -not $_ }).Count -gt 0)) {
  $certs = az rest --method get --url "https://management.azure.com$($existingApp.properties.managedEnvironmentId)/managedCertificates?api-version=2024-03-01" -o json 2>$null | ConvertFrom-Json
}
function Get-ManagedCert([string]$name) {
  return @($certs.value | Where-Object { $_.properties.subjectName -eq $name }) | Select-Object -First 1
}
$pendingCerts = @()
foreach ($name in @($domains.Keys)) {
  if ($domains[$name]) { continue }
  $cert = Get-ManagedCert $name
  if ($cert -and $cert.properties.provisioningState -eq 'Succeeded') {
    $domains[$name] = [string]$cert.id   # issued since last run: bind it now
  } elseif ($cert) {
    $pendingCerts += $name               # still being issued: leave it alone
  }
}

if ($requested.Count -gt 0) {
  $verificationId = $existingApp.properties.customDomainVerificationId
  $appFqdn = $existingApp.properties.configuration.ingress.fqdn
  $envId = $existingApp.properties.managedEnvironmentId
  $staticIp = az resource show --ids $envId --query properties.staticIp -o tsv

  foreach ($name in $requested) {
    $apex = Test-ApexDomain $name
    $txt = @(Resolve-DnsName -Name "asuid.$name" -Type TXT -DnsOnly -ErrorAction SilentlyContinue | ForEach-Object { $_.Strings })
    if ($apex) {
      $target = @(Resolve-DnsName -Name $name -Type A -DnsOnly -ErrorAction SilentlyContinue | ForEach-Object { $_.IPAddress })
      $routeOk = $target -contains $staticIp
    } else {
      $target = @(Resolve-DnsName -Name $name -Type CNAME -DnsOnly -ErrorAction SilentlyContinue | ForEach-Object { $_.NameHost })
      $routeOk = $target -contains $appFqdn
    }
    if (($txt -contains $verificationId) -and $routeOk) {
      $cert = Get-ManagedCert $name
      $domains[$name] = if ($cert -and $cert.properties.provisioningState -eq 'Succeeded') { [string]$cert.id } else { '' }
      if ($cert -and -not $domains[$name]) { $pendingCerts += $name }
      Write-Host "Adding custom domain $name" -ForegroundColor Cyan
    } else {
      $host_ = if ($apex) { '@' } else { $name.Split('.')[0] }
      Write-Host "Skipping $name - DNS records not found yet. Add these at your registrar, wait for DNS, then re-run:" -ForegroundColor Yellow
      if ($apex) { Write-Host "    A      $host_            $staticIp" }
      else       { Write-Host "    CNAME  $host_            $appFqdn" }
      Write-Host "    TXT    asuid$(if ($apex) { '' } else { ".$host_" })    $verificationId"
    }
  }
}

$domainList = @($domains.Keys | ForEach-Object { [ordered]@{ name = $_; certificateId = $domains[$_] } })
$domainParamsFile = Join-Path ([IO.Path]::GetTempPath()) "netsteam-domains-$PID.json"
$domainParamsJson = ConvertTo-Json -Depth 6 -InputObject ([ordered]@{
  '$schema'      = 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#'
  contentVersion = '1.0.0.0'
  parameters     = [ordered]@{ customDomains = [ordered]@{ value = $domainList } }
})
[IO.File]::WriteAllText($domainParamsFile, $domainParamsJson)

# --- Deploy infrastructure ----------------------------------------------------
Write-Host 'Deploying infrastructure (PostgreSQL takes ~5-10 minutes)...' -ForegroundColor Cyan
$deployment = az deployment group create `
  --resource-group $ResourceGroup `
  --name "netsteam-$(Get-Date -Format yyyyMMddHHmmss)" `
  --template-file (Join-Path $infraDir 'main.bicep') `
  --parameters appName=$AppName location=$Location minReplicas=$MinReplicas githubRepo=$GitHubRepo githubEnvironment=$GitHubEnvironment `
               postgresAdminPassword=$($secrets.postgresAdminPassword) `
               jwtSecret=$($secrets.jwtSecret) $imageParam $envParams `
  --parameters "@$domainParamsFile" `
  --query properties.outputs -o json | ConvertFrom-Json
$deployExit = $LASTEXITCODE
Remove-Item $domainParamsFile -ErrorAction SilentlyContinue
if ($deployExit -ne 0 -or -not $deployment) { throw 'Bicep deployment failed (see errors above).' }

# --- Issue free managed certificates for domains that don't have one ----------
foreach ($name in $pendingCerts) {
  Write-Host "Certificate for $name is still being issued. Re-run this script later to bind it." -ForegroundColor Yellow
}
$unbound = @($domains.Keys | Where-Object { -not $domains[$_] -and $pendingCerts -notcontains $_ })
if ($unbound.Count -gt 0) {
  az extension show --name containerapp -o none 2>$null
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'Installing the Azure CLI containerapp extension...'
    az extension add --name containerapp --only-show-errors
  }
  foreach ($name in $unbound) {
    $method = if (Test-ApexDomain $name) { 'HTTP' } else { 'CNAME' }
    Write-Host "Issuing managed certificate for $name ($method validation, can take ~20 min)..." -ForegroundColor Cyan
    az containerapp hostname bind --resource-group $ResourceGroup --name $containerAppName `
      --hostname $name --environment $deployment.environmentId.value --validation-method $method -o none
    if ($LASTEXITCODE -ne 0) {
      Write-Host "Certificate for $name not issued yet. Re-run this script later to retry." -ForegroundColor Yellow
    }
  }
}

# Public URL: first custom domain with a certificate, else the default hostname.
$appUrl = $deployment.appUrl.value
$boundDomain = az resource show --resource-group $ResourceGroup --name $containerAppName `
  --resource-type Microsoft.App/containerApps `
  --query "properties.configuration.ingress.customDomains[?bindingType=='SniEnabled'].name | [0]" -o tsv 2>$null
if ($boundDomain) { $appUrl = "https://$boundDomain" }

$values = [ordered]@{
  AZURE_CLIENT_ID       = $deployment.deployClientId.value
  AZURE_TENANT_ID       = $deployment.tenantId.value
  AZURE_SUBSCRIPTION_ID = $deployment.subscriptionId.value
}
$variables = [ordered]@{
  AZURE_RESOURCE_GROUP      = $ResourceGroup
  AZURE_CONTAINERAPP_NAME   = $deployment.containerAppName.value
  AZURE_ACR_NAME            = $deployment.registryName.value
  AZURE_ACR_LOGIN_SERVER    = $deployment.registryLoginServer.value
  AZURE_APP_URL             = $appUrl
}

# --- GitHub configuration -----------------------------------------------------
$ghReady = $false
if (Get-Command gh -ErrorAction SilentlyContinue) {
  gh auth status 2>$null | Out-Null
  $ghReady = ($LASTEXITCODE -eq 0)
}

if ($ghReady) {
  Write-Host "Configuring GitHub repo $GitHubRepo..." -ForegroundColor Cyan
  # Create the deployment environment the Azure identity trusts.
  gh api --method PUT "repos/$GitHubRepo/environments/$GitHubEnvironment" --silent
  if ($LASTEXITCODE -ne 0) { throw "Could not create GitHub environment '$GitHubEnvironment'." }
  foreach ($k in $values.Keys) {
    gh secret set $k --repo $GitHubRepo --body $values[$k]
    if ($LASTEXITCODE -ne 0) { throw "Could not set secret $k." }
  }
  foreach ($k in $variables.Keys) {
    gh variable set $k --repo $GitHubRepo --body $variables[$k]
    if ($LASTEXITCODE -ne 0) { throw "Could not set variable $k." }
  }
  Write-Host 'GitHub secrets and variables set.' -ForegroundColor Green
} else {
  Write-Host ''
  Write-Host 'GitHub CLI not available/logged in. Add these in GitHub:' -ForegroundColor Yellow
  Write-Host "  https://github.com/$GitHubRepo/settings/secrets/actions"
  Write-Host '  Secrets:'
  foreach ($k in $values.Keys) { Write-Host "    $k = $($values[$k])" }
  Write-Host '  Variables:'
  foreach ($k in $variables.Keys) { Write-Host "    $k = $($variables[$k])" }
}

Write-Host ''
Write-Host 'Done.' -ForegroundColor Green
Write-Host "  App URL:     $appUrl"
Write-Host "  Registry:    $($deployment.registryLoginServer.value)"
Write-Host "  PostgreSQL:  $($deployment.postgresServer.value)"
Write-Host '  Push to main (or run the "Deploy to Azure" workflow) to deploy the app.'
