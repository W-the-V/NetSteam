# Deploying NetSteam to Azure

Pushes to `main` build, test and deploy the app to Azure Container Apps automatically.

```
push to main ──► CI (ci.yml) ───────────success──► Deploy to Azure (azure-deploy.yml)
                 • backend: lint, API tests         • docker build (Dockerfile, Node 24)
                   + coverage floors, audit         • image booted against Postgres 16:
                 • frontend: unit/a11y tests          migrate, seed, HTTP smoke test
                   + coverage floors, build,        • push to Azure Container Registry (OIDC)
                   audit, lint                      • az containerapp update → new revision
                 • e2e: production image +          • Playwright @smoke tests on the live site
                   Postgres, Playwright (23 tests)    (read-only); on failure, roll back
                 • infra: Bicep compiles,             to the previous image
                   setup script parses
```

Pull requests run CI only. You can also start a deploy by hand from
**Actions → Deploy to Azure → Run workflow**.

## What runs in Azure

| Resource | Purpose | Approx. cost |
|---|---|---|
| Container App `netsteam-app` (0.5 vCPU, 1 GiB) | Runs the image: Express serves the API and the React build. One replica always running | ~$5–15/mo beyond the free grant (idle rate when no traffic) |
| Container Apps environment | Shared: NetSteam runs in the existing `bullseye-env` (resource group `bullseye-demo`, Central US), whose Log Analytics workspace also collects NetSteam's logs | (existing) |
| Container Registry **Basic** | Stores the app images | ~$5/mo |
| PostgreSQL Flexible Server **B1ms**, PG 16, 32 GB | Database `netsteam`, TLS required | ~$15/mo |
| 2 user-assigned managed identities | One lets the app pull images. The other is what GitHub Actions logs in as (push images, update this app only) | free |

### Shared environment

This Azure subscription allows only **one** Container Apps environment, and
`bullseye-env` already uses it. NetSteam therefore runs as a separate app inside
that environment: it has its own revisions, scaling, secrets and URL, but:

- Deleting `bullseye-env` or the `bullseye-demo` resource group also takes NetSteam down.
- NetSteam's resources (registry, database) are created in the environment's region, Central US.
- The GitHub deploy identity gets **Reader** on `bullseye-env`, and nothing more in `bullseye-demo`.

On a subscription that allows another environment, run
`./infra/setup.ps1 -EnvironmentName ''` to give NetSteam its own environment and
Log Analytics workspace (in `-Location`).

### Always on

One replica always runs (`-MinReplicas 1`, the default), so pages load instantly. To save
money, run the setup script with `-MinReplicas 0`: the app then scales to zero when idle,
and the first request after an idle period takes a few seconds while a container starts.

When the container starts, it runs `sequelize db:migrate`, then `db:seed:all`, then the
server. Migrations and seeders are tracked in the database, so each one runs only once.

Configuration (Container App → Containers → Environment variables):
`NODE_ENV=production`, `PORT=8080`, `DATABASE_URL` and `JWT_SECRET` (stored as
Container App secrets), `JWT_EXPIRES_IN`.

## One-time setup

Prerequisites:
- [Azure CLI](https://aka.ms/installazurecli), and an Azure subscription where you are
  **Owner** (or Contributor + User Access Administrator). The template assigns roles.
- Optional: [GitHub CLI](https://cli.github.com/), logged in with `gh auth login`.
  With it, the script sets the GitHub secrets for you.

Run from the repo root:

```powershell
./infra/setup.ps1
```

Options: `-CustomDomains <domain>, <domain>` (see [Custom domain](#custom-domain)), `-EnvironmentResourceGroup bullseye-demo -EnvironmentName bullseye-env -ResourceGroup netsteam-rg -AppName netsteam -MinReplicas 1 -GitHubRepo W-the-V/NetSteam`
(and `-Location eastus2`, used only with `-EnvironmentName ''`).

The script:
1. Deploys `infra/main.bicep` (PostgreSQL takes ~5–10 min). On the first run, the
   Container App starts with a Microsoft placeholder image, because the NetSteam
   image doesn't exist until the first deploy pushes it.
2. Generates a DB password and JWT secret and saves them in `infra/.secrets.local.json`.
   The file is git-ignored. Keep it, because re-runs reuse it.
3. Creates the `production` environment in GitHub and sets:
   - **Secrets:** `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`
   - **Variables:** `AZURE_RESOURCE_GROUP`, `AZURE_CONTAINERAPP_NAME`, `AZURE_ACR_NAME`,
     `AZURE_ACR_LOGIN_SERVER`, `AZURE_APP_URL`

   Without `gh`, the script prints these values. Add them under
   *Settings → Secrets and variables → Actions*, and create an environment
   named `production` under *Settings → Environments*.

Then push to `main`, or run **Actions → Deploy to Azure → Run workflow**.

Re-running the script is safe. It keeps the secrets and the image currently deployed.

## Custom domain

The setup script adds custom domains and issues free managed TLS certificates:

```powershell
./infra/setup.ps1 -CustomDomains netsteam-demo.com, www.netsteam-demo.com
```

1. If a domain's DNS records aren't in place yet, the script skips that domain and prints
   the records to add at your registrar:
   - root domain: `A @ → <environment IP>` and `TXT asuid → <verification ID>`
   - subdomain (`www`): `CNAME www → <app hostname>` and `TXT asuid.www → <verification ID>`

   If your DNS is on Cloudflare, set the records to **DNS only** (grey cloud).
2. Once DNS resolves, it adds the domain and requests a certificate (HTTP validation for
   the root domain, CNAME for subdomains). Issuing a certificate can take ~20 minutes. If
   it is still pending, re-run the script later to bind it.
3. Domains already on the app, with their certificates, are kept on every re-run, so later
   runs don't need `-CustomDomains`. To remove a domain:
   `az containerapp hostname delete -g netsteam-rg -n netsteam-app --hostname <domain>`.

When a domain has a certificate, the script uses it for `AZURE_APP_URL`. Without the GitHub
CLI, update that variable in GitHub by hand.

## Day-to-day

- **Pull requests:** CI only (lint, tests). Nothing is deployed.
- **Merge or push to `main`:** CI, then image build, smoke test and deploy.
- **Optional:** under *Settings → Environments → production*, add required reviewers to approve deploys by hand.
- **Logs:** `az containerapp logs show -g netsteam-rg -n netsteam-app --follow`
- **Shell in the container:** `az containerapp exec -g netsteam-rg -n netsteam-app --command sh`
- **Run the image locally:** `docker build -t netsteam .` then
  `docker run -p 8080:8080 -e DATABASE_URL=... -e DB_SSL=false -e CSP_UPGRADE_INSECURE=false -e JWT_SECRET=... netsteam`
- **Connect to the DB from your PC:** add your IP first:
  `az postgres flexible-server firewall-rule create -g netsteam-rg -n <server> --rule-name me --start-ip-address <ip>`
- **Tear everything down:** `az group delete -n netsteam-rg`

## Local development

Unchanged. See the main [README](../README.md#running-locally).
