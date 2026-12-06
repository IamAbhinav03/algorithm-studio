# Algorithm Studio on Azure

This plan targets **Central India** in the selected Azure subscription ending in **e007227**. The subscription-scoped template creates resources only when the complete subscription ID matches the one in [main.bicep](main.bicep). The resource group is **rg-algorithm-studio**. The initial footprint is one Linux B1 App Service, one PostgreSQL Flexible Server B1ms, one hot locally redundant Blob account, and one standard Key Vault. This is an infrastructure template. The app still needs packaging and Azure Blob integration.

## Public website, private data

The React frontend and FastAPI share one public HTTPS host. The app has a system-assigned managed identity. It can read this project's vault secrets and access the one private PDF container. PostgreSQL uses a database-specific runtime login whose connection URL is stored in Key Vault after bootstrap. Azure management access alone does not provide a network route to PostgreSQL or data-plane permissions.

| Subnet in the 10.42.0.0/24 VNet | Purpose |
| --- | --- |
| 10.42.0.0/26 | Delegated App Service outbound integration |
| 10.42.0.64/27 | Delegated PostgreSQL, with private DNS and public access disabled |
| 10.42.0.96/28 | One private endpoint for Blob and one for Key Vault |

The deployment links three private DNS zones and disables public access on PostgreSQL, Blob and Key Vault. No App Service private endpoint is needed for the public website. There is no VPN gateway, VM, NAT gateway, container registry, deployment slot, database replica, or zone-redundant server in this estimate. Confirm the VNet CIDR does not overlap with a network before connecting the two. Direct database administration from your laptops would require a later approved private route.

The base database uses Premium SSD, **32 GiB**, with storage autogrow disabled. That is Azure's minimum for Flexible Server. A one-metric Azure Monitor warning fires at **5,000,000,000 bytes** of total PostgreSQL server storage usage. It can be viewed in Azure Monitor. Supply the optional **alertEmail** parameter to also email an operator. This is an early warning rather than a hard per-database quota, and the metric includes transaction and server logs. [PostgreSQL storage limits](https://learn.microsoft.com/cli/azure/postgres/flexible-server#az-postgres-flexible-server-create) · [Storage metric](https://learn.microsoft.com/azure/postgresql/monitor/concepts-monitoring)

## Monthly estimate

Central India pay-as-you-go retail rates in USD, checked 6 December 2026. Modelled at 730 running hours, 5 GB of hot PDF storage, 10,000 reads, 10,000 writes, 5 GB of combined Private Link processing, 100,000 private DNS queries, and up to 10,000 Key Vault operations in a month. The estimate assumes Internet egress stays within the remaining free allowance and database backups stay within the 32 GiB included allowance.

| Meter | Calculation | USD/month |
| --- | --- | ---: |
| App Service Basic B1 Linux | 730 h × $0.018 | $13.14 |
| PostgreSQL Burstable B1ms | 730 h × $0.0245 | $17.89 |
| PostgreSQL Premium LRS disk | 32 GiB × $0.131 | $4.19 |
| PostgreSQL backup storage | Seven-day retention, up to 32 GiB of backups included | $0.00 |
| Private endpoints | Blob and Key Vault, 2 × 730 h × $0.01 | $14.60 |
| Private DNS zones | 3 × $0.50 | $1.50 |
| Blob capacity and operations | 5 GB × $0.02, 10k writes × $0.055 per 10k, 10k reads × $0.0044 per 10k | $0.16 |
| Private Link data processing | 5 GB × $0.01 | $0.05 |
| Private DNS queries | 0.1 million × $0.40 | $0.04 |
| Key Vault Standard operations | 10,000 × $0.03 per 10,000 | $0.03 |
| Azure Monitor threshold | One platform metric series, $0 within the free allocation or $0.10 after it | $0.00–$0.10 |
| **Total** | **Before tax, with the usage above** | **$51.60–$51.70** |

The fixed App Service, PostgreSQL compute/disk, private endpoints and zones are about **$51.32** of this total. Excess backup space, public data transfer beyond the remaining allowance, additional requests, and monitoring beyond this template can add charges. This estimate does not assume Azure credits or a PostgreSQL free offer. If the subscription qualifies for the 12-month 750-hour B1ms and 32 GB storage benefit, check the effective price in Cost Management before relying on it.

Rates come from [Azure Retail Prices API](https://learn.microsoft.com/rest/api/cost-management/retail-prices/azure-retail-prices). Relevant meter names are Linux Basic B1, PostgreSQL Flexible Server Burstable B1MS, PostgreSQL Flex Server Storage Data Stored, Virtual Network Private Link Standard Private Endpoint, Azure DNS Private Zone, General Block Blob v2 Hot LRS and Key Vault Operations. [PostgreSQL backup pricing](https://azure.microsoft.com/pricing/details/postgresql/flexible-server/) · [Bandwidth allowance](https://azure.microsoft.com/pricing/details/bandwidth/) · [Azure Monitor pricing](https://azure.microsoft.com/pricing/details/monitor/)

## Verify without creating resources

From the repository root, compile locally and review an Azure template-level what-if. The example password is a public placeholder used only for preview. The real PostgreSQL bootstrap password must be supplied securely during deployment.

```sh
az bicep build --file infra/azure/main.bicep --outfile /tmp/algorithm-studio-azure-template.json

az deployment sub what-if \
  --subscription 71b6474a-cd94-463f-a820-b9162e007227 \
  --location centralindia \
  --name astudio-preview \
  --template-file /tmp/algorithm-studio-azure-template.json \
  --parameters 'postgresAdminPassword=PreviewOnly-NonSecret-4867!' \
  --result-format ResourceIdOnly \
  --validation-level Template
```

A template-level preview checks the declared changes. Before a real deployment, check Azure Policy, provider registrations, and available capacity with provider-level validation. [Azure what-if validation](https://learn.microsoft.com/azure/azure-resource-manager/templates/deploy-what-if)

## Release steps after approval

1. Check provider registrations and quota in the selected subscription and review the provider-level preview. Use the compiled template after budget approval.
2. Bootstrap a restricted PostgreSQL app role from the VNet and set **studio-db-url** in the private vault using TLS with the database hostname. Use the privileged database account only for bootstrap and migrations. The template sets a Key Vault reference for this secret without storing a password in App Service settings.
3. Build the React bundle, configure FastAPI to serve it from the same origin, and connect the PDF adapter to Blob Storage using managed identity. Deploy the package using an Azure-authenticated deployment method. The SCM and FTP basic publishing credentials are disabled.
4. Run migrations from inside the VNet. Verify private DNS and connectivity from the app, and confirm public-network access to the data services is denied. Keep the local test roles disabled. Verify lessons anonymously and enable private practice features once real user authentication is configured.
5. Add the two operators' named Azure identities with the necessary project roles. Blob and Key Vault data roles and database grants are separate from Azure management access. Verify a restore into a temporary database and document the prior build used for rollback before accepting live data.
