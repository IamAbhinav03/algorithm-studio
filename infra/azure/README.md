# Algorithm Studio on Azure

This plan targets **Central India** in the selected Azure subscription ending in **e007227**. The subscription-scoped template creates resources only when the complete subscription ID matches the one in [main.bicep](main.bicep). The resource group is **rg-algorithm-studio**. The initial footprint is one Linux B1 App Service, one PostgreSQL Flexible Server B1ms, one hot locally redundant Blob account, and one standard Key Vault.

The live App Service is in Central India and the live PostgreSQL server is in South Central India. See the [application architecture](../../docs/architecture.md) and [production sign-in instructions](../../docs/google-workspace.md). The checkout that holds the local operator handbook has instance-specific notes in `docs/deployment.local.md`.

## Public website, private data

The React frontend and FastAPI share one public HTTPS host. The app has a system-assigned managed identity. It can read the runtime database secret and access the one private PDF container. PostgreSQL uses a database-specific runtime login whose connection URL is stored in Key Vault after bootstrap. Azure management access alone does not provide a network route to PostgreSQL or data-plane permissions.

| Subnet in the 10.42.0.0/24 VNet | Purpose |
| --- | --- |
| 10.42.0.0/26 | Delegated App Service outbound integration |
| 10.42.0.64/27 | Delegated PostgreSQL, with private DNS and public access disabled |
| 10.42.0.96/28 | One private endpoint for Blob and one for Key Vault |

The deployment links three private DNS zones and disables public access on PostgreSQL, Blob and Key Vault. No App Service private endpoint is needed for the public website. If the Central India B1ms tier is unavailable, setting `postgresLocation=indiasouthcentral` keeps App Service in Central India and uses a separate delegated database subnet and global VNet peering. The existing PostgreSQL private DNS zone links to both networks. The two VNet peerings bill for traffic as it crosses the connection. There is no VPN gateway, VM, NAT gateway, container registry, deployment slot, database replica, or zone-redundant server in this estimate. Confirm the VNet CIDR does not overlap with a network before connecting the two. Direct database administration from your laptops would require a later approved private route.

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
               'postgresAppPassword=PreviewOnly-NonSecret-8036!' \
  --result-format ResourceIdOnly \
  --validation-level Template
```

A template-level preview checks the declared changes. Before a real deployment, check Azure Policy, provider registrations, and available capacity with provider-level validation. [Azure what-if validation](https://learn.microsoft.com/azure/azure-resource-manager/templates/deploy-what-if)

## First release

1. Validate the template in the selected subscription. Supply generated administrator and runtime passwords through protected ARM parameters, with `bootstrapEnabled=true`. Key Vault secrets are created through Azure Resource Manager. App Service resolves them through its private network and managed identity.
2. Build from a clean release checkout with Node.js 22.12 or newer. Run `npm ci --prefix studio`, then `infra/azure/build-release.sh /absolute/path/to/release.zip`. The archive contains the React build, FastAPI app, migrations and Git revision.
3. Upload the ZIP with `az webapp deploy --type zip` using Microsoft Entra authentication. The first startup applies migrations with the bootstrap credential and prepares the restricted PostgreSQL login without seeding any accounts or challenges. Later requests use the runtime login.
   If the remote Oryx build is unavailable, build with `STUDIO_BUNDLE_PYTHON=1` to bundle the Linux x86-64 Python 3.12 wheels, and set `SCM_DO_BUILD_DURING_DEPLOYMENT=false` before uploading that ZIP.
4. Verify `/_release`, `/health` and `/lessons`. Verify that `/api/challenges` returns the catalogue after sign-in and rejects anonymous requests. Check that both Private Link connections are approved.
5. Remove the `STUDIO_BOOTSTRAP_DATABASE_URL` app setting and the corresponding bootstrap role assignment. Verify the app again after the restart. Keep `bootstrapEnabled=false` for routine infrastructure updates. Coordinate any database credential rotation with role updates and vault references.
6. Before accepting student work, configure the Workspace client and policy, verify real sign-in and student eligibility, and confirm access for the named operators. Rehearse restoration into a disposable database. For application rollback, redeploy the previous ZIP from the previous Git revision after checking schema compatibility.

App-only releases reuse the existing private resources. When a release adds migrations, run them with the designated database administrator from inside the private network before starting the new application. Public lessons do not require sign-in. Teaching staff publish course challenges. To publish the built-in merge sort sample, run `python -m app.publish_sample` from the release environment with its runtime database connection. The command is safe to repeat and creates no sign-in account.
