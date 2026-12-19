# Deploying NetSteam to Azure

Pushes to `main` build, test and deploy the app to Azure automatically.

```
push to main ──► CI (ci.yml) ──success──► Deploy to Azure (azure-deploy.yml)
                 lint, tests,              • Vite build + backend prod deps (Node 24)
                 npm audit                 • deploy.zip booted against Postgres 16:
                                             migrate, seed, HTTP smoke test
                                           • az webapp deploy (OIDC, no passwords)
                                           • waits for /api/home on the live site
```

Pull requests run CI only. You can also start a deploy by hand from
**Actions → Deploy to Azure → Run workflow**.

## What runs in Azure

| Resource | Purpose | Approx. cost |
|---|---|---|
| App Service plan **F1** Free (Linux). Use `-AppServiceSku B1` for Basic | Hosts the Express server, which also serves the React build. F1 sleeps when idle and allows 60 CPU-min/day; B1 is always on | F1 free, B1 ~$13/mo |
| Web App `netsteam-xxxxxx`, Node 24 LTS | The app. HTTPS only, FTP/basic-auth publishing off | (in plan) |
| PostgreSQL Flexible Server **B1ms**, PG 16, 32 GB | Database `netsteam`, TLS required | ~$15/mo |
| User-assigned managed identity | What GitHub Actions logs in as. Can only deploy to this Web App | free |

On each start, App Service runs `npm run start:azure`, which runs
`sequelize db:migrate`, then `db:seed:all`, then the server. Migrations and seeders are
tracked in the database, so each one runs only once, even across restarts.

Configuration (App Service → Environment variables):
`NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`,
`SCM_DO_BUILD_DURING_DEPLOYMENT=false`, `WEBSITE_RUN_FROM_PACKAGE=1`.

## One-time setup

Prerequisites:
- [Azure CLI](https://aka.ms/installazurecli), and an Azure subscription where you are
  **Owner** (or Contributor + User Access Administrator). The template assigns a role.
- Optional: [GitHub CLI](https://cli.github.com/), logged in with `gh auth login`.
  With it, the script sets the GitHub secrets for you.

Run from the repo root:

```powershell
./infra/setup.ps1
```

Options: `-AppServiceSku F1|B1 -ResourceGroup netsteam-rg -Location centralus -AppName netsteam -GitHubRepo W-the-V/NetSteam`.

The script:
1. Creates the resource group and deploys `infra/main.bicep` (PostgreSQL takes ~5–10 min).
2. Generates a DB password and JWT secret and saves them in `infra/.secrets.local.json`.
   The file is git-ignored. Keep it, because re-runs reuse it.
3. Creates the `production` environment in GitHub and sets:
   - **Secrets:** `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`
   - **Variables:** `AZURE_WEBAPP_NAME`, `AZURE_RESOURCE_GROUP`

   Without `gh`, the script prints these values. Add them under
   *Settings → Secrets and variables → Actions*, and create an environment
   named `production` under *Settings → Environments*.

Then push to `main`, or run **Actions → Deploy to Azure → Run workflow**.

### If setup fails with `SubscriptionIsOverQuotaForSku`

New subscriptions can start with an App Service quota of 0. In the portal, open
[Quotas](https://aka.ms/azure-quota), set the provider to **App Service**, pick your
region, and request 1 instance of the tier you want (F1 or B1). Then re-run the script.

## Day-to-day

- **Pull requests:** CI only (lint, tests). Nothing is deployed.
- **Merge or push to `main`:** CI, then package, smoke test and deploy.
- **Optional:** under *Settings → Environments → production*, add required reviewers to approve deploys by hand.
- **Logs:** `az webapp log tail -g netsteam-rg -n <AZURE_WEBAPP_NAME>`
- **Shell on the server:** `az webapp ssh -g netsteam-rg -n <AZURE_WEBAPP_NAME>`
- **Connect to the DB from your PC:** add your IP first:
  `az postgres flexible-server firewall-rule create -g netsteam-rg -n <server> --rule-name me --start-ip-address <ip>`
- **Tear everything down:** `az group delete -n netsteam-rg`

## Local development

Unchanged. See the main [README](../README.md#running-locally).
