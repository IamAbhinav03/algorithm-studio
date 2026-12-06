targetScope = 'subscription'

@description('Dedicated resource group for Algorithm Studio.')
param resourceGroupName string = 'rg-algorithm-studio'

@secure()
@description('PostgreSQL bootstrap administrator password. Supply through a protected input.')
param postgresAdminPassword string

@secure()
@description('Password for the restricted PostgreSQL application login.')
param postgresAppPassword string

@description('Temporarily permit the application to initialise the database.')
param bootstrapEnabled bool = false

@description('Optional placement override for the PostgreSQL server in Central India.')
@allowed(['', '1', '2', '3'])
param postgresZone string = ''

@description('Region for PostgreSQL. The public web app stays in Central India.')
@allowed(['centralindia', 'indiasouthcentral'])
param postgresLocation string = 'centralindia'

@description('Optional email for the database storage warning. The Azure Monitor warning is always created.')
param alertEmail string = ''

var approvedSubscription = '71b6474a-cd94-463f-a820-b9162e007227'
var location = 'centralindia'
var tags = {
  project: 'algorithm-studio'
  environment: 'initial-release'
}

var approvedTarget = subscription().subscriptionId == approvedSubscription

resource workloadGroup 'Microsoft.Resources/resourceGroups@2024-03-01' = if (approvedTarget) {
  name: resourceGroupName
  location: location
  tags: tags
}

module workload 'workload.bicep' = if (approvedTarget) {
  name: 'algorithm-studio-workload'
  scope: workloadGroup
  params: {
    location: location
    tags: tags
    postgresAdminPassword: postgresAdminPassword
    postgresAppPassword: postgresAppPassword
    bootstrapEnabled: bootstrapEnabled
    postgresZone: postgresZone
    postgresLocation: postgresLocation
    alertEmail: alertEmail
  }
}

output webAppHost string = approvedTarget ? workload!.outputs.webAppHost : ''
output postgresHost string = approvedTarget ? workload!.outputs.postgresHost : ''
output blobAccount string = approvedTarget ? workload!.outputs.blobAccount : ''
output vaultName string = approvedTarget ? workload!.outputs.vaultName : ''
output bootstrapRoleAssignmentId string = approvedTarget ? workload!.outputs.bootstrapRoleAssignmentId : ''
