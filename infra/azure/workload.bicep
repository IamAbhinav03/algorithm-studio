param location string
param tags object

@secure()
param postgresAdminPassword string

@secure()
param postgresAppPassword string

param bootstrapEnabled bool

param postgresZone string
param postgresLocation string

param alertEmail string

var suffix = uniqueString(subscription().subscriptionId, resourceGroup().id)
var prefix = 'astudio'
var appSubnetName = 'app-integration'
var databaseSubnetName = 'postgres'
var endpointSubnetName = 'private-endpoints'
var remoteDatabase = postgresLocation != location
var postgresRegionalSuffix = remoteDatabase ? '-isc' : ''
var postgresAdmin = 'studio_bootstrap'
var databaseName = 'algorithm_studio'
var containerName = 'practice-pdfs'
var dnsZoneNames = [
  'studio.private.postgres.database.azure.com'
  'privatelink.blob.${environment().suffixes.storage}'
  'privatelink.vaultcore.azure.net'
]
var secretsUserRole = '4633458b-17de-408a-b874-0445c86b69e6'
var blobContributorRole = 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'

resource network 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: '${prefix}-vnet'
  location: location
  tags: tags
  properties: {
    addressSpace: { addressPrefixes: ['10.42.0.0/24'] }
    subnets: [
      {
        name: appSubnetName
        properties: {
          addressPrefix: '10.42.0.0/26'
          delegations: [
            {
              name: 'app-service'
              properties: { serviceName: 'Microsoft.Web/serverFarms' }
            }
          ]
        }
      }
      {
        name: databaseSubnetName
        properties: {
          addressPrefix: '10.42.0.64/27'
          delegations: [
            {
              name: 'postgres-flexible-server'
              properties: { serviceName: 'Microsoft.DBforPostgreSQL/flexibleServers' }
            }
          ]
        }
      }
      {
        name: endpointSubnetName
        properties: {
          addressPrefix: '10.42.0.96/28'
          privateEndpointNetworkPolicies: 'Disabled'
        }
      }
    ]
  }
}

resource appSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: network
  name: appSubnetName
}
resource databaseSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: network
  name: databaseSubnetName
}
resource endpointSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {
  parent: network
  name: endpointSubnetName
}

resource zones 'Microsoft.Network/privateDnsZones@2024-06-01' = [for zone in dnsZoneNames: {
  name: zone
  location: 'global'
  tags: tags
}]

resource zoneLinks 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = [for (zone, index) in dnsZoneNames: {
  name: '${zone}/study-network'
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: { id: network.id }
  }
  dependsOn: [zones[index]]
}]

resource databaseNetwork 'Microsoft.Network/virtualNetworks@2024-05-01' = if (remoteDatabase) {
  name: '${prefix}-database-vnet'
  location: postgresLocation
  tags: tags
  properties: {
    addressSpace: { addressPrefixes: ['10.42.1.0/27'] }
    subnets: [
      {
        name: databaseSubnetName
        properties: {
          addressPrefix: '10.42.1.0/27'
          delegations: [
            {
              name: 'postgres-flexible-server'
              properties: { serviceName: 'Microsoft.DBforPostgreSQL/flexibleServers' }
            }
          ]
        }
      }
    ]
  }
}

resource remoteDatabaseSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = if (remoteDatabase) {
  parent: databaseNetwork
  name: databaseSubnetName
}

resource databaseDnsLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = if (remoteDatabase) {
  name: '${dnsZoneNames[0]}/database-network'
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: { id: databaseNetwork!.id }
  }
  dependsOn: [zones[0]]
}

resource appToDatabase 'Microsoft.Network/virtualNetworks/virtualNetworkPeerings@2024-05-01' = if (remoteDatabase) {
  parent: network
  name: 'app-to-database'
  properties: {
    remoteVirtualNetwork: { id: databaseNetwork!.id }
    allowVirtualNetworkAccess: true
    allowForwardedTraffic: false
    allowGatewayTransit: false
    useRemoteGateways: false
  }
}

resource databaseToApp 'Microsoft.Network/virtualNetworks/virtualNetworkPeerings@2024-05-01' = if (remoteDatabase) {
  parent: databaseNetwork
  name: 'database-to-app'
  properties: {
    remoteVirtualNetwork: { id: network.id }
    allowVirtualNetworkAccess: true
    allowForwardedTraffic: false
    allowGatewayTransit: false
    useRemoteGateways: false
  }
  dependsOn: [appToDatabase]
}

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: '${prefix}-pg-${suffix}${postgresRegionalSuffix}'
  location: postgresLocation
  tags: tags
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    availabilityZone: empty(postgresZone) ? null : postgresZone
    version: '16'
    administratorLogin: postgresAdmin
    administratorLoginPassword: postgresAdminPassword
    authConfig: {
      activeDirectoryAuth: 'Disabled'
      passwordAuth: 'Enabled'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: { mode: 'Disabled' }
    storage: {
      type: 'Premium_LRS'
      storageSizeGB: 32
      autoGrow: 'Disabled'
    }
    network: {
      delegatedSubnetResourceId: remoteDatabase ? remoteDatabaseSubnet!.id : databaseSubnet.id
      privateDnsZoneArmResourceId: zones[0].id
      publicNetworkAccess: 'Disabled'
    }
  }
  dependsOn: [zoneLinks[0], databaseDnsLink]
}

resource database 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  name: databaseName
  parent: postgres
  properties: { charset: 'UTF8', collation: 'en_US.utf8' }
}

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: '${prefix}${suffix}'
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    publicNetworkAccess: 'Disabled'
    networkAcls: { bypass: 'None', defaultAction: 'Deny' }
  }
}

resource blobs 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  name: 'default'
  parent: storage
  properties: {
    deleteRetentionPolicy: { enabled: true, days: 7 }
    containerDeleteRetentionPolicy: { enabled: true, days: 7 }
  }
}

resource pdfs 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  name: containerName
  parent: blobs
  properties: { publicAccess: 'None' }
}

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: '${prefix}-${suffix}'
  location: location
  tags: tags
  properties: {
    tenantId: tenant().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    softDeleteRetentionInDays: 7
    publicNetworkAccess: 'Disabled'
    networkAcls: { bypass: 'None', defaultAction: 'Deny' }
  }
}

resource runtimeSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'studio-db-url'
  properties: {
    contentType: 'PostgreSQL connection URL'
    value: 'postgresql://studio_runtime:${uriComponent(postgresAppPassword)}@${postgres.properties.fullyQualifiedDomainName}/${database.name}?sslmode=verify-full&sslrootcert=system&connect_timeout=5'
  }
}

resource bootstrapSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'studio-bootstrap-db-url'
  properties: {
    contentType: 'PostgreSQL administrative connection URL'
    value: 'postgresql://${postgresAdmin}:${uriComponent(postgresAdminPassword)}@${postgres.properties.fullyQualifiedDomainName}/${database.name}?sslmode=verify-full&sslrootcert=system&connect_timeout=5'
  }
}

module blobEndpoint 'private-endpoint.bicep' = {
  name: 'private-blob'
  params: {
    name: 'pe-blob'
    location: location
    subnetId: endpointSubnet.id
    serviceId: storage.id
    groupId: 'blob'
    dnsZoneId: zones[1].id
    tags: tags
  }
}

module vaultEndpoint 'private-endpoint.bicep' = {
  name: 'private-vault'
  params: {
    name: 'pe-vault'
    location: location
    subnetId: endpointSubnet.id
    serviceId: vault.id
    groupId: 'vault'
    dnsZoneId: zones[2].id
    tags: tags
  }
}

resource plan 'Microsoft.Web/serverfarms@2022-09-01' = {
  name: '${prefix}-linux'
  location: location
  tags: tags
  kind: 'linux'
  sku: { name: 'B1', tier: 'Basic', capacity: 1 }
  properties: { reserved: true }
}

resource app 'Microsoft.Web/sites@2022-09-01' = {
  name: '${prefix}-web-${suffix}'
  location: location
  tags: tags
  kind: 'app,linux'
  identity: { type: 'SystemAssigned' }
  properties: {
    httpsOnly: true
    publicNetworkAccess: 'Enabled'
    serverFarmId: plan.id
    virtualNetworkSubnetId: appSubnet.id
    vnetRouteAllEnabled: true
    siteConfig: {
      linuxFxVersion: 'PYTHON|3.12'
      alwaysOn: true
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      scmMinTlsVersion: '1.2'
      http20Enabled: true
      remoteDebuggingEnabled: false
      appCommandLine: 'bash startup.sh'
      healthCheckPath: '/health'

    }
  }
}

resource appSettings 'Microsoft.Web/sites/config@2022-09-01' = {
  parent: app
  name: 'appsettings'
  properties: union({
    STUDIO_ENABLE_FIXTURES: 'false'
    STUDIO_ENABLE_TEST_LOGIN: 'false'
    STUDIO_ENABLE_REWARDS: 'false'
    STUDIO_PUBLIC_ORIGIN: 'https://${app.properties.defaultHostName}'
    STUDIO_BLOB_ACCOUNT: storage.name
    STUDIO_BLOB_CONTAINER: containerName
    STUDIO_DATABASE_URL: '@Microsoft.KeyVault(SecretUri=${vault.properties.vaultUri}secrets/${runtimeSecret.name})'
    SCM_DO_BUILD_DURING_DEPLOYMENT: 'true'
  }, bootstrapEnabled ? {
    STUDIO_BOOTSTRAP_DATABASE_URL: '@Microsoft.KeyVault(SecretUri=${vault.properties.vaultUri}secrets/${bootstrapSecret.name})'
  } : {})
}

resource ftpPublishing 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2022-09-01' = {
  name: 'ftp'
  parent: app
  properties: { allow: false }
}

resource scmPublishing 'Microsoft.Web/sites/basicPublishingCredentialsPolicies@2022-09-01' = {
  name: 'scm'
  parent: app
  properties: { allow: false }
}

resource appVaultAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(runtimeSecret.id, app.id, secretsUserRole)
  scope: runtimeSecret
  properties: {
    principalId: app.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', secretsUserRole)
  }
}

resource appBootstrapAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (bootstrapEnabled) {
  name: guid(bootstrapSecret.id, app.id, secretsUserRole)
  scope: bootstrapSecret
  properties: {
    principalId: app.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', secretsUserRole)
  }
}

resource appBlobAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(pdfs.id, app.id, blobContributorRole)
  scope: pdfs
  properties: {
    principalId: app.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', blobContributorRole)
  }
}

module storageWarning 'storage-warning.bicep' = {
  name: 'postgres-storage-warning'
  params: {
    postgresId: postgres.id
    location: postgresLocation
    alertEmail: alertEmail
  }
}

output webAppHost string = app.properties.defaultHostName
output postgresHost string = postgres.properties.fullyQualifiedDomainName
output blobAccount string = storage.name
output vaultName string = vault.name
output databaseName string = database.name
output bootstrapRoleAssignmentId string = bootstrapEnabled ? appBootstrapAccess!.id : ''
