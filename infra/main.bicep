// NetSteam on Azure
//   - App Service plan (Linux) + Web App running Node 24 LTS
//   - Azure Database for PostgreSQL Flexible Server (+ "netsteam" database)
//   - User-assigned managed identity that GitHub Actions logs in as (OIDC),
//     with rights to deploy to the Web App only.
//
// Deploy with infra/setup.ps1 (it generates the secrets for you).

@description('Base name for all resources. Lowercase letters, numbers and hyphens.')
@minLength(3)
@maxLength(20)
param appName string = 'netsteam'

@description('Azure region for all resources.')
param location string = resourceGroup().location

@description('GitHub repository allowed to deploy, as owner/name.')
param githubRepo string = 'W-the-V/NetSteam'

@description('GitHub Actions environment name the deploy job uses.')
param githubEnvironment string = 'production'

@description('App Service plan SKU. F1 = Free (app sleeps when idle, 60 CPU-min/day); B1 = Basic (~$13/mo, Always On).')
param appServiceSku string = 'F1'

// Free and Shared tiers don't support Always On.
var alwaysOn = !contains(['F1', 'D1'], toUpper(appServiceSku))

@description('PostgreSQL administrator login name.')
param postgresAdminLogin string = 'netsteamadmin'

@description('PostgreSQL administrator password.')
@secure()
param postgresAdminPassword string

@description('Secret used to sign login JWTs.')
@secure()
param jwtSecret string

@description('JWT lifetime in seconds.')
param jwtExpiresIn string = '604800'

// Short unique suffix so global names (web app, postgres) don't collide.
var suffix = take(uniqueString(resourceGroup().id), 6)
var webAppName = '${appName}-${suffix}'
var postgresName = '${appName}-pg-${suffix}'
var databaseName = 'netsteam'

// ---------------------------------------------------------------- PostgreSQL

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: postgresName
  location: location
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    version: '16'
    administratorLogin: postgresAdminLogin
    administratorLoginPassword: postgresAdminPassword
    storage: {
      storageSizeGB: 32
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: {
      mode: 'Disabled'
    }
    network: {
      publicNetworkAccess: 'Enabled'
    }
  }
}

resource database 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: postgres
  name: databaseName
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

// Lets Azure services (the Web App) reach the server. TLS is still required.
resource allowAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: postgres
  name: 'AllowAllAzureServicesAndResourcesWithinAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// ---------------------------------------------------------------- App Service

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: '${appName}-plan'
  location: location
  kind: 'linux'
  sku: {
    name: appServiceSku
  }
  properties: {
    reserved: true // Linux
  }
}

var databaseUrl = 'postgres://${uriComponent(postgresAdminLogin)}:${uriComponent(postgresAdminPassword)}@${postgres.properties.fullyQualifiedDomainName}:5432/${databaseName}'

resource webApp 'Microsoft.Web/sites@2023-12-01' = {
  name: webAppName
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|24-lts'
      // Runs migrations + seeders (both tracked, so safe on every start), then the server.
      appCommandLine: 'npm run start:azure'
      alwaysOn: alwaysOn
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      http20Enabled: true
      appSettings: [
        { name: 'NODE_ENV', value: 'production' }
        { name: 'DATABASE_URL', value: databaseUrl }
        { name: 'JWT_SECRET', value: jwtSecret }
        { name: 'JWT_EXPIRES_IN', value: jwtExpiresIn }
        // The package from CI already contains node_modules and the React build.
        { name: 'SCM_DO_BUILD_DURING_DEPLOYMENT', value: 'false' }
        { name: 'WEBSITE_RUN_FROM_PACKAGE', value: '1' }
      ]
    }
  }
  dependsOn: [
    database
    allowAzure
  ]
}

// Deploys go through Entra ID (OIDC), so turn off password-based publishing.
resource scmBasicAuth 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2023-12-01' = {
  parent: webApp
  name: 'scm'
  properties: {
    allow: false
  }
}

resource ftpBasicAuth 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2023-12-01' = {
  parent: webApp
  name: 'ftp'
  properties: {
    allow: false
  }
}

// ---------------------------------------------------------------- GitHub OIDC identity

resource deployIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${appName}-github-deploy'
  location: location
}

resource githubFederation 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: deployIdentity
  name: 'github-${githubEnvironment}'
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:${githubRepo}:environment:${githubEnvironment}'
    audiences: [
      'api://AzureADTokenExchange'
    ]
  }
}

// Built-in "Website Contributor" role, scoped to this Web App only.
var websiteContributorRoleId = 'de139f84-1756-47ae-9be6-808fbbe84772'

resource deployRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(webApp.id, deployIdentity.id, websiteContributorRoleId)
  scope: webApp
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', websiteContributorRoleId)
    principalId: deployIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// ---------------------------------------------------------------- Outputs

output webAppName string = webApp.name
output webAppUrl string = 'https://${webApp.properties.defaultHostName}'
output postgresServer string = postgres.properties.fullyQualifiedDomainName
output deployClientId string = deployIdentity.properties.clientId
output tenantId string = subscription().tenantId
output subscriptionId string = subscription().subscriptionId
