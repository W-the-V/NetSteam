// NetSteam on Azure Container Apps
//   - Azure Container Registry (Basic) holding the app image
//   - Container Apps environment (Consumption) + Log Analytics for logs,
//     or an existing environment shared with other apps (existingEnvironmentId)
//   - Container App running the image; scales to zero when idle
//   - Azure Database for PostgreSQL Flexible Server (+ "netsteam" database)
//   - Managed identities: one the app uses to pull from the registry, and one
//     GitHub Actions logs in as (OIDC) to push images and roll out revisions.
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

@description('Container image to run. Leave the default on first setup; GitHub Actions replaces it with the real app image. setup.ps1 passes the current image on re-runs.')
param containerImage string = 'mcr.microsoft.com/k8se/quickstart:latest'

@description('Resource ID of an existing Container Apps environment to deploy into. Empty = create a new environment (and Log Analytics workspace) for NetSteam. The environment must be in the same region as `location`.')
param existingEnvironmentId string = ''

@description('Workload profile to run on, for environments that use workload profiles (e.g. Consumption). Empty for consumption-only environments.')
param workloadProfileName string = ''

@description('Custom domains for the app, e.g. [{ name: \'netsteam-demo.com\', certificateId: \'<managed certificate resource ID>\' }]. Use an empty certificateId for a domain whose certificate is not issued yet (it is added unbound). setup.ps1 builds this list, keeping domains already on the app.')
param customDomains array = []

@description('Minimum replicas. 1 = always running, instant page loads. 0 = scale to zero when idle (cheapest; first request after idle takes a few seconds).')
@minValue(0)
@maxValue(1)
param minReplicas int = 1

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

// Short unique suffix so globally named resources don't collide.
var suffix = take(uniqueString(resourceGroup().id), 6)
var registryName = '${replace(appName, '-', '')}${suffix}'
var postgresName = '${appName}-pg-${suffix}'
var containerAppName = '${appName}-app'
var databaseName = 'netsteam'
var useExistingEnvironment = !empty(existingEnvironmentId)

// The placeholder image listens on port 80; the NetSteam image listens on 8080.
var isPlaceholderImage = startsWith(containerImage, 'mcr.microsoft.com/k8se/quickstart')
var targetPort = isPlaceholderImage ? 80 : 8080

// Built-in role definition IDs
var roles = {
  acrPull: '7f951dda-4ed3-4680-a7ca-43fe172d538d'
  acrPush: '8311e382-0749-4cb8-b61a-304f252e45ec'
  contributor: 'b24988ac-6180-42a0-ab88-20f7382dd24c'
  reader: 'acdd72a7-3385-48ef-bd42-f606fba81ae7'
}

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

// Lets Azure services (the Container App) reach the server. TLS is still required.
resource allowAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: postgres
  name: 'AllowAllAzureServicesAndResourcesWithinAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
  // The server accepts one change at a time ("ServerIsBusy" on re-runs), so
  // don't update the firewall rule and the database in parallel.
  dependsOn: [
    database
  ]
}

var databaseUrl = 'postgres://${uriComponent(postgresAdminLogin)}:${uriComponent(postgresAdminPassword)}@${postgres.properties.fullyQualifiedDomainName}:5432/${databaseName}'

// ---------------------------------------------------------------- Registry

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: registryName
  location: location
  sku: {
    name: 'Basic'
  }
  properties: {
    adminUserEnabled: false
  }
}

resource pullIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${appName}-acr-pull'
  location: location
}

resource pullRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, pullIdentity.id, roles.acrPull)
  scope: registry
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.acrPull)
    principalId: pullIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// ---------------------------------------------------------------- Container Apps

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = if (!useExistingEnvironment) {
  name: '${appName}-logs'
  location: location
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = if (!useExistingEnvironment) {
  name: '${appName}-env'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs!.properties.customerId
        sharedKey: logs!.listKeys().primarySharedKey
      }
    }
  }
}

resource containerApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: containerAppName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${pullIdentity.id}': {}
    }
  }
  properties: {
    managedEnvironmentId: useExistingEnvironment ? existingEnvironmentId : environment!.id
    workloadProfileName: empty(workloadProfileName) ? null : workloadProfileName
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: targetPort
        transport: 'auto'
        allowInsecure: false
        customDomains: [
          for domain in customDomains: {
            name: domain.name
            bindingType: empty(domain.certificateId) ? 'Disabled' : 'SniEnabled'
            certificateId: empty(domain.certificateId) ? null : domain.certificateId
          }
        ]
      }
      registries: [
        {
          server: registry.properties.loginServer
          identity: pullIdentity.id
        }
      ]
      secrets: [
        { name: 'database-url', value: databaseUrl }
        { name: 'jwt-secret', value: jwtSecret }
      ]
    }
    template: {
      containers: [
        {
          // The deploy workflow updates this container by name.
          name: 'web'
          image: containerImage
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: [
            { name: 'NODE_ENV', value: 'production' }
            { name: 'PORT', value: '8080' }
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'JWT_SECRET', secretRef: 'jwt-secret' }
            { name: 'JWT_EXPIRES_IN', value: jwtExpiresIn }
          ]
        }
      ]
      scale: {
        minReplicas: minReplicas
        maxReplicas: 1
      }
    }
  }
  dependsOn: [
    pullRole
    database
    allowAzure
  ]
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

// Push images to the registry
resource deployPushRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, deployIdentity.id, roles.acrPush)
  scope: registry
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.acrPush)
    principalId: deployIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// Roll out new revisions of this Container App only
resource deployAppRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(containerApp.id, deployIdentity.id, roles.contributor)
  scope: containerApp
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.contributor)
    principalId: deployIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// Read-only view of the resource group (the CLI looks up the environment)
resource deployReaderRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, deployIdentity.id, roles.reader)
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.reader)
    principalId: deployIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// Read access to a shared environment in another resource group
module deployEnvironmentReader 'modules/environment-reader.bicep' = if (useExistingEnvironment) {
  name: 'netsteam-env-reader'
  scope: resourceGroup(split(existingEnvironmentId, '/')[4])
  params: {
    environmentName: last(split(existingEnvironmentId, '/'))
    principalId: deployIdentity.properties.principalId
  }
}

// ---------------------------------------------------------------- Outputs

output containerAppName string = containerApp.name
output appUrl string = 'https://${containerApp.properties.configuration.ingress.fqdn}'
output environmentId string = useExistingEnvironment ? existingEnvironmentId : environment!.id
output registryName string = registry.name
output registryLoginServer string = registry.properties.loginServer
output postgresServer string = postgres.properties.fullyQualifiedDomainName
output deployClientId string = deployIdentity.properties.clientId
output tenantId string = subscription().tenantId
output subscriptionId string = subscription().subscriptionId
