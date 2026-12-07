# Google Workspace sign-in on the live site

The production app uses a server-side OpenID Connect flow. Use the Cloud project that belongs to the approved Google Workspace organization. The app sends users to Google and exchanges the returned code on the server, so the browser never receives the OAuth client secret.

## 1. Confirm the Workspace policy

Ask the Workspace administrator for two values:

- The exact Workspace hosted domain that Google returns in the `hd` claim for eligible accounts. The app checks this claim on the signed ID token.
- The complete student address grammar, including the position of the undergraduate batch marker and any exceptions. Test the proposed regular expression on sanitized examples of a valid student, a professor, and an address that comes close but should fail. The app matches the entire lowercase email address.

A verified Workspace account can sign in with no role. Only a matching address gets the student role on first sign-in. If you intend to test student access, set the approved rule before that student's first sign-in. Changing the rule later does not backfill roles for existing accounts. A Workspace administrator may also need to approve the OAuth app under the organization's app access policy. [Google ID token verification](https://developers.google.com/identity/sign-in/web/backend-auth)

## 2. Create the Google OAuth web client

1. Open the [Google Auth Platform](https://console.cloud.google.com/auth/overview) in the approved Cloud project. Under **Branding**, enter the application name and the team's approved support and contact addresses.
2. Under **Audience**, choose **Internal** if the project is owned by the Workspace organization. If Internal is missing, have the Workspace administrator check the project's organization and policy before continuing. If Google asks you to verify ownership of an application domain, use an institution-controlled domain approved by the administrator and coordinate the app origin and exact callback with the deployment operator.
3. Under **Data Access**, use the identity scopes `openid`, `email` and `profile`. The app does not request Workspace API access.
4. Under **Clients**, select **Create client → Web application**. Enter the following in **Authorized redirect URIs**. The server-side flow needs this redirect entry. It does not require an Authorized JavaScript origins entry.
5. Copy the client ID and use the client secret directly in the hidden terminal prompt in the next section. If Google only shows the secret when the client is created, complete that step while you still have access to it.

```text
https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/api/auth/google/callback
```

The URI must match the scheme, hostname and path exactly. The app builds it from `STUDIO_PUBLIC_ORIGIN`. Use a separate OAuth client and callback for local development. [Google OAuth client setup](https://developers.google.com/workspace/guides/create-credentials?hl=en)

## 3. Put the secret in the private Key Vault

Use the approved subscription in [main.bicep](../infra/azure/main.bicep). Start a Bash shell for the commands below. The secret name is `studio-google-oauth-secret` in Key Vault `astudio-zfiljxxwfxtk4`. App Service receives a reference to that secret. Keep the actual value out of Git, chat, shell arguments and frontend configuration.

A browser or ordinary laptop outside the Azure VNet cannot use the vault's private data endpoint. An authorized operator can still write the secret through Azure Resource Manager, the management API. The example below uses a secure ARM parameter and a temporary file readable only by the local user, removed at the end. It leaves the vault's network rules in place. Use a trusted interactive terminal. A role with `Microsoft.KeyVault/vaults/secrets/write` at the vault is required. The next step also requires permission to assign an Azure role. [Key Vault network boundaries](https://learn.microsoft.com/azure/key-vault/general/network-security)

```bash
export STUDIO_AZ_SUB='<full ID of approved subscription ending e007227>'
export STUDIO_AZ_RG='rg-algorithm-studio'
export STUDIO_AZ_APP='astudio-web-zfiljxxwfxtk4'
export STUDIO_AZ_VAULT='astudio-zfiljxxwfxtk4'
export STUDIO_AZ_SECRET='studio-google-oauth-secret'

case "$STUDIO_AZ_SUB" in *e007227) ;; *) echo "Check the subscription ID"; exit 1;; esac
az account show --subscription "$STUDIO_AZ_SUB" --query '{name:name,id:id}' -o table

python3 - <<'PY'
import getpass
import json
import os
import subprocess
import tempfile
from pathlib import Path

vault = os.environ["STUDIO_AZ_VAULT"]
name = os.environ["STUDIO_AZ_SECRET"]
secret = getpass.getpass("Google OAuth client secret (input is hidden): ").strip()
if not secret:
    raise SystemExit("The secret was empty.")

template = {
    "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
    "contentVersion": "1.0.0.0",
    "parameters": {"oauthSecret": {"type": "secureString"}},
    "resources": [{
        "type": "Microsoft.KeyVault/vaults/secrets",
        "apiVersion": "2023-07-01",
        "name": f"{vault}/{name}",
        "properties": {"value": "[parameters('oauthSecret')]"},
    }],
}
with tempfile.TemporaryDirectory(prefix="studio-oauth-") as location:
    folder = Path(location)
    (folder / "template.json").write_text(json.dumps(template))
    parameter_file = folder / "params.json"
    with open(parameter_file, "x", opener=lambda path, flags: os.open(path, flags, 0o600)) as file:
        json.dump({"oauthSecret": {"value": secret}}, file)
    subprocess.run([
        "az", "deployment", "group", "create",
        "--subscription", os.environ["STUDIO_AZ_SUB"],
        "--resource-group", os.environ["STUDIO_AZ_RG"],
        "--name", "studio-google-oauth-secret",
        "--template-file", str(folder / "template.json"),
        "--parameters", "@" + str(parameter_file),
        "--only-show-errors", "--query", "properties.provisioningState", "-o", "tsv",
    ], check=True)
PY
```

Grant **Key Vault Secrets User** on this one secret to the App Service's system-assigned managed identity. Check for an existing matching assignment before creating one.

```bash
app_principal=$(az webapp identity show -g "$STUDIO_AZ_RG" -n "$STUDIO_AZ_APP" \
  --subscription "$STUDIO_AZ_SUB" --query principalId -o tsv)
vault_id=$(az keyvault show -g "$STUDIO_AZ_RG" -n "$STUDIO_AZ_VAULT" \
  --subscription "$STUDIO_AZ_SUB" --query id -o tsv)
secret_scope="$vault_id/secrets/$STUDIO_AZ_SECRET"

az role assignment list --scope "$secret_scope" --subscription "$STUDIO_AZ_SUB" \
  --query "[?principalId=='$app_principal' && roleDefinitionName=='Key Vault Secrets User'].id" -o tsv
# Run only if the preceding command returned no matching assignment.
az role assignment create --assignee-object-id "$app_principal" \
  --assignee-principal-type ServicePrincipal --role "Key Vault Secrets User" \
  --scope "$secret_scope" --subscription "$STUDIO_AZ_SUB" --output none
```

In **App Service → Settings → Environment variables → App settings**, add the setting below. The value is a reference, so it contains the vault and secret names instead of the credential.

```text
STUDIO_GOOGLE_CLIENT_SECRET
@Microsoft.KeyVault(SecretUri=https://astudio-zfiljxxwfxtk4.vault.azure.net/secrets/studio-google-oauth-secret)
```

Save and check that the reference resolves. To check via CLI:

```bash
app_id=$(az webapp show -g "$STUDIO_AZ_RG" -n "$STUDIO_AZ_APP" \
  --subscription "$STUDIO_AZ_SUB" --query id -o tsv)
ref="https://management.azure.com${app_id}/config/configreferences/appsettings"
az rest --method get --url "$ref/STUDIO_GOOGLE_CLIENT_SECRET?api-version=2024-11-01" \
  --subscription "$STUDIO_AZ_SUB" --query properties.status -o tsv
```

Wait for `Resolved` before adding the client ID and domain. An unresolved reference can appear to the application as a nonempty string, so the sign-in button by itself cannot verify secret access. Role changes can take time to propagate. After correcting RBAC or networking, use the [App Service reference refresh endpoint](https://learn.microsoft.com/azure/app-service/app-service-key-vault-references#understand-rotation) at `$ref/refresh?api-version=2022-03-01` with an authenticated POST. [App Service Key Vault references](https://learn.microsoft.com/azure/app-service/app-service-key-vault-references)

## 4. Set the rest of the app settings

Add the non-secret values in the same App Service settings screen. Keep fixture and test logins off. Save changes together to limit restarts.

| Setting | Production value |
| --- | --- |
| `STUDIO_PUBLIC_ORIGIN` | `https://astudio-web-zfiljxxwfxtk4.azurewebsites.net` |
| `STUDIO_GOOGLE_CLIENT_ID` | The production Web application client ID from Google |
| `STUDIO_GOOGLE_HOSTED_DOMAIN` | The approved exact Workspace hosted domain |
| `STUDIO_STUDENT_EMAIL_PATTERN` | The confirmed regular expression. Leave unset if identity-only testing is intended. |
| `STUDIO_ENABLE_TEST_LOGIN` | `false` |
| `STUDIO_ENABLE_FIXTURES` | `false` |

Application-only releases should preserve these App Service settings. The infrastructure template declares an app-settings collection, so review those values before running an infrastructure deployment on an already configured app. Keep the versionless Key Vault reference for rotation. Create the replacement OAuth credential at Google, write the replacement vault version securely, refresh the reference, verify actual sign-in, then retire the old credential at Google.

## 5. Test with real accounts

1. Open [auth methods](https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/api/auth/methods). Expect `google: true`, with test login and fixtures false.
2. Open [Sign in](https://astudio-web-zfiljxxwfxtk4.azurewebsites.net/sign-in) in a private browser session. Sign in as an approved, first-time student and check `/api/me` in that same window. Confirm the student role. Repeat with a verified non-student and confirm they have no automatic teaching role. Verify that an account outside the approved Workspace cannot establish a session.
3. Verify logout and confirm that a fresh anonymous window still receives `401` from `/api/me` and `/api/staff/challenges`.
4. To create the first app administrator, have the exact named Workspace user sign in first. From an authorized environment with a private network route and the app's database tooling, run `python -m app.manage_auth bootstrap-admin '<verified Workspace email>'`. Use the production database through its approved credential path. Keep the database private and avoid rerunning fixture seeding or migrations for this role operation. A database operator should verify the identity first. Afterward the app administrator can grant TA and professor access through the Access page.

| Symptom | Check |
| --- | --- |
| `redirect_uri_mismatch` | Compare the Google callback character for character with the app's origin plus `/api/auth/google/callback`. |
| Google restricts the account | Check the Cloud project organization, audience and Workspace admin controls. |
| Callback returns to sign-in with a Workspace error | Check the hosted domain, the Key Vault reference and the production client ID. From the app's runtime, check DNS and HTTPS access to the token and Google signing-key endpoints without logging OAuth codes or secrets. Try again in a fresh browser session. |
| Sign-in works but student actions are unavailable | Check the approved address rule against the lowercase verified address and whether the account had already signed in before the rule was set. |
| Sign-in needs to be disabled | Remove the production client ID setting and verify that `google` returns false. Existing app sessions are separate from Google and must be revoked in the app if immediate sign-out is required. |

As of this guide's preparation, the live app reports all sign-in methods disabled. These steps describe configuration and acceptance checks. A real production Google exchange has yet to be verified.

## Separate Google sign-in for a designated administrator

Set `STUDIO_GOOGLE_ADMIN_EMAIL` to the one Gmail address authorized to claim the administrator role. The sign-in page shows a separate administrator link. The server checks the signed Google token for the exact verified address and records the Google account ID on first login. Future logins must match that ID. The first login grants the role, so removing the role from the account will not cause it to be granted again on sign-in.

If the existing OAuth project uses an **Internal** audience, create a Web application client in a separate Google Cloud project. Use **External** with the designated account as a test user, or **Personal** if the designated account creates the project and Google offers that audience. Register the same redirect URI as above. Set `STUDIO_GOOGLE_ADMIN_CLIENT_ID` to that client ID and store its secret in Key Vault under a separate name using the steps above. Point `STUDIO_GOOGLE_ADMIN_CLIENT_SECRET` at the new secret and grant the app identity access to that secret. If both admin-specific client settings are omitted, the administrator flow uses the Workspace client, which must have a Google audience that permits the Gmail account. [Google OAuth audiences](https://support.google.com/cloud/answer/15549945)
