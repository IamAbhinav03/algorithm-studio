param postgresId string
param location string
param alertEmail string

resource actionGroup 'Microsoft.Insights/actionGroups@2023-01-01' = if (!empty(alertEmail)) {
  name: 'astudio-storage'
  location: 'Global'
  properties: {
    groupShortName: 'StudioDB'
    enabled: true
    emailReceivers: [
      { name: 'project-operator', emailAddress: alertEmail, useCommonAlertSchema: true }
    ]
  }
}

resource storageWarning 'Microsoft.Insights/metricAlerts@2018-03-01' = {
  name: 'astudio-postgres-storage-5gb'
  location: 'global'
  properties: {
    description: 'PostgreSQL total server storage used is at or above 5 GB, including logs. This alert does not enforce a database quota.'
    severity: 2
    enabled: true
    scopes: [postgresId]
    targetResourceRegion: location
    targetResourceType: 'Microsoft.DBforPostgreSQL/flexibleServers'
    evaluationFrequency: 'PT15M'
    windowSize: 'PT15M'
    autoMitigate: true
    criteria: {
      'odata.type': 'Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria'
      allOf: [
        {
          name: 'StorageUsed'
          metricName: 'storage_used'
          metricNamespace: 'Microsoft.DBforPostgreSQL/flexibleServers'
          criterionType: 'StaticThresholdCriterion'
          operator: 'GreaterThanOrEqual'
          threshold: 5000000000
          timeAggregation: 'Maximum'
        }
      ]
    }
    actions: empty(alertEmail) ? [] : [{ actionGroupId: actionGroup!.id }]
  }
}
