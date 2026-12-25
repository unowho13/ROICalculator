---
title: What you need to build AI agents at work: the tools, roles and licenses to ask for first
slug: what-you-need-to-build-ai-agents-at-work
topic: Working with AI agents
order: 4
tldr: Building an internal AI agent touches four admin worlds at once (your PC, Azure, Microsoft 365 and Entra ID, and Power Platform) plus GitHub, and a locked-down company laptop or a missing role can stop the work for days. This is the running list of every install, role, license and network opening my agent builds actually needed, written for someone doing the same inside a company, with the least you can ask for and what to do when the answer is no.
description: A running checklist of what a person needs to build internal AI agents at a company: workstation installs (Python, Git, Azure CLI, sqlcmd, PowerShell 7 and PnP.PowerShell), Azure roles, Microsoft Entra ID and Microsoft 365 admin roles, Power Platform and Copilot Studio licenses and roles, GitHub settings, network openings and test accounts, with least-privilege requests and workarounds when a company device blocks them.
dateModified: 2026-12-24
timeSpent: Reference list, collected across five builds; read in 10 minutes, but asking IT for these can take days
timeBasis: estimate
platforms: Platform Agnostic
techStack: Windows PC with PowerShell, Python, Git, Azure CLI, sqlcmd, PnP.PowerShell, Azure Cloud Shell, Azure (Functions, SQL, Foundry, Bot Service, Key Vault), Microsoft Entra ID, Microsoft 365 (Teams, SharePoint), Power Platform and Copilot Studio, GitHub Actions with OIDC
runningCost: $0 to read. The real cost is calendar time waiting for access, which is why it belongs in the plan before the build starts
skillLevel: Beginner to intermediate: anyone planning an internal agent, and the IT or security team who approves the access
takeawayPrompt: I want to build [this AI agent] inside my company on [these platforms]. Before we start, list everything I personally need: software to install on my PC, Azure roles and their scope, Microsoft Entra ID and Microsoft 365 admin roles or admin actions, Power Platform and Copilot Studio licenses and roles, GitHub permissions, network access and test accounts. For each one, give the least privilege that works, who usually grants it, and a workaround if my company device or policy blocks it. Format it as a request I can send to IT, and ask me your questions first.
---

## Why does this list matter before building an AI agent?

Because the build itself is often the fast part. When I built [an internal procurement agent in Azure](/insights/permission-aware-internal-ai-agent-teams/) and then [rebuilt it in Copilot Studio](/insights/permission-aware-ai-agent-copilot-studio-mcp/), most of my hands-on time went to sign-in, permissions and platform setup, not code. I could do all of it in one sitting only because it was my own demo tenant: I'm the Azure subscription Owner and the Microsoft 365 Global Administrator.

Someone doing the same work for a company usually has none of that. Their laptop may block PowerShell scripts and software installs, Azure Cloud Shell may be turned off, and every admin step belongs to a different team. Each one is a ticket, and each ticket can take days.

This page is the list I wish I'd had: everything my builds actually needed, grouped by who owns it, with the least you can ask for. It's a living page; I add to it as new builds find new needs. It sits alongside the [pre-build requirements checklist](/insights/what-to-consider-before-building-an-ai-agent/), which covers what the agent should do. This page covers what *you* need to build it.

## What is the short version?

| Area | What you'll need | Who usually grants it |
| --- | --- | --- |
| Your PC | Python, Git, Azure CLI, a SQL command-line tool, PowerShell 7 with one module, a few Python packages, permission to run scripts | Desktop or endpoint team |
| Azure | A resource group per environment where you can deploy, plus a narrow right to assign roles inside it | Cloud platform team |
| Microsoft Entra ID | App registrations, admin consent, federated credentials, a security group, test users | Identity team |
| Microsoft 365 | A SharePoint site and a per-site grant for the agent, Teams custom app upload, model provider settings | Microsoft 365 / collaboration team |
| Power Platform | An environment with Dataverse, a maker role, Copilot Studio licensing, data loss prevention rules that allow custom connectors | Power Platform admins |
| GitHub | A repository with Actions, environments with approvers, and a trust to Azure without secrets | Engineering enablement |
| Network | Outbound access to Microsoft sign-in, Azure and the database port from wherever you run tests | Network team |
| People | Two or more test users with different access, and licenses for them while you test | Identity + licensing |

## What do you need on your own PC?

These are the installs my builds used. On a managed laptop, each may need a software request.

| Tool | Used for | If it's blocked |
| --- | --- | --- |
| [Python 3.11 or later](https://www.python.org/downloads/) | Test scripts that sign in as a test user, the eval harness, data generation | Run them in Azure Cloud Shell, GitHub Codespaces or a dev VM |
| [Git](https://git-scm.com/downloads) | Getting the repository and its updates | Download a ZIP from GitHub, or work in Codespaces |
| [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) | Signing in to Azure from scripts; the eval harness calls the model with your sign-in | Azure Cloud Shell has it built in |
| [sqlcmd](https://learn.microsoft.com/sql/tools/sqlcmd/sqlcmd-utility) | Loading demo data and checking row-level security per user | Azure portal Query editor for small scripts |
| [PowerShell 7.4+](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows) and [PnP.PowerShell](https://pnp.github.io/powershell/) | Creating the SharePoint libraries, uploading documents, granting the agent one site | Cloud Shell (PowerShell) can install the module; or ask the SharePoint admin to run the script |
| Python packages (msal, mssql-python, pypdf, azure-identity, azure-ai-projects, microsoft-agents-copilotstudio-client) | Sign-in, SQL, reading PDFs, calling Foundry and Copilot Studio | A proxy-approved package mirror, or Codespaces |
| A browser with separate profiles | Signing in as each test user without mixing sessions | Private windows, but they can break Teams sign-in (third-party cookies) |

Three company settings catch people out even after the installs are approved:

- **Script execution policy.** PowerShell may refuse to run downloaded scripts, and `winget` may be blocked. Ask for the policy that allows signed scripts, or run the scripts in Cloud Shell.
- **The local sign-in redirect.** Test scripts that sign in as a user open a browser and listen on `http://localhost`. Some endpoint tools block that, and some identity policies block the simpler device-code sign-in (my own security defaults did).
- **Proxy inspection.** Package downloads and Azure calls can fail through a corporate proxy that rewrites certificates. Python and the Azure CLI need the company's root certificate configured.

## What do you need in Azure?

A whole subscription is more than you need. What I used:

- **Contributor on one resource group per environment** (dev and prod), to deploy the function apps, database, Key Vault, monitoring and Foundry resources. I create resource groups with [Bicep](/insights/azure-portal-vs-cli-vs-bicep/) and [name them consistently](/insights/organizing-azure-resources-at-scale/), so a platform team can pre-create them for you.
- **Role Based Access Control Administrator on that group, limited by a condition** to the few roles the app grants itself (storage data, Key Vault secrets, monitoring, website and Foundry roles). This replaces the usual ask for Owner, which security teams rightly refuse. The same pattern limits my automated deploy identity; one build failed because I'd asked for a role outside that list, which is exactly what the condition is for.
- **One-time subscription actions** someone with subscription rights does once: registering resource providers (for example, Microsoft.Web or Microsoft.BotService) and creating budgets.
- **Azure Cloud Shell.** Many setup steps are easiest there because the CLI, PowerShell and sign-in are ready. Some companies disable it or require a storage account for it; ask early.
- **Model access in Microsoft Foundry.** The model deployment needs quota in your region, and the people running tests need a data-plane role such as Foundry User.
- **The database's Entra admin and a firewall opening.** To load data and test from your PC, your IP address has to be added to the Azure SQL firewall and removed afterward. Many companies require private networking instead, so plan to test from inside the network or from a build agent.

## What do you need in Microsoft Entra ID and Microsoft 365?

This is where most of my setup time went, and every item is normally an identity or Microsoft 365 admin's job.

- **App registrations.** Each agent needed one or two: a sign-in app for users, and a tools app the agent's identity uses to act as the user. Many companies turn off app registration for regular users, so ask for the Application Developer role or for the identity team to create them from your script.
- **Admin consent.** Delegated permissions such as Microsoft Graph Sites.Selected and Azure SQL user_impersonation need an admin to consent once (a Cloud Application Administrator or similar).
- **Federated credentials instead of secrets.** The apps trust a managed identity or GitHub Actions directly, so there are no client secrets to store. The exception was the Copilot Studio custom connector, which still needs one secret with an expiry date. Expect security review on any secret.
- **A security group** for everyone who should see the agent, and **test users** with different access levels. Many companies won't create test accounts in production; a separate test tenant is often the realistic answer.
- **SharePoint.** A site for the documents, and a per-site grant so the agent can read only that site (Sites.Selected). Granting it takes a SharePoint admin or a site owner with an app that's allowed to grant it.
- **Teams.** Uploading a custom app to the organization's app catalog takes a Teams administrator, or a policy that lets you upload custom apps for testing.
- **Model providers.** To use Claude models in Copilot Studio, an admin has to allow Anthropic as a model provider in the Microsoft 365 admin center and in the environment's settings.

## What do you need for Power Platform and Copilot Studio?

- **An environment with Dataverse.** My first attempt at a separate sandbox failed because the tenant had no spare Dataverse database capacity; [I built in the default environment](/insights/permission-aware-ai-agent-copilot-studio-mcp/) instead. A company will usually give you a developer or sandbox environment, but adding Dataverse needs a Power Platform administrator.
- **A maker role** (Environment Maker or similar) in that environment.
- **Licensing.** Building and testing needs a Copilot Studio license or Microsoft 365 Copilot for the maker. Testers using it as themselves may also need one, or the answers draw on Copilot Credits billed to the organization.
- **Data loss prevention rules.** Company policies often block custom connectors or group them away from Microsoft 365 data. An MCP tools server behind a custom connector needs to be allowed.
- **Sharing.** The custom connector and the agent both have to be shared with the user group. My test user hit a confusing Dataverse "read access" error until the connector itself was shared.

## What do you need in GitHub?

- **A repository with Actions enabled** and permission to create **environments** with required reviewers, so no deploy runs without a human approval.
- **Keyless deploys.** GitHub Actions signs in to Azure with an OpenID Connect trust, which needs a federated credential on an Azure identity (identity team) and repository variables (repo admin). No Azure secrets go into GitHub.
- **Visibility.** My agents' repository is public as a portfolio. A company repository will be internal, and some organizations restrict Actions or the runners you can use.

## What if your company device blocks most of this?

Work through this in order. Each step needs less from your own laptop than the one before:

1. **Azure Cloud Shell** for the CLI, PowerShell and SQL scripts: nothing to install.
2. **GitHub Codespaces or a dev container**: a full Linux workstation in the browser with Python, Git and the CLI preinstalled, defined in the repository so everyone gets the same one.
3. **A dev VM or Microsoft Dev Box** inside the company network, which also solves database firewall and private networking.
4. **Let the pipeline do it**: anything repeatable (deploys, data loads, eval runs as a service identity) can run in GitHub Actions with approvals, leaving only test-user sign-ins as hands-on work.

The one thing that usually can't be pushed off your PC is signing in as a test user, because it needs a browser and that user's password and MFA.

## How do you ask IT for this without getting a no?

- **Send one request with everything in it,** grouped by team, with the least privilege, the scope (one resource group, one site, one environment) and how long you need it. Piecemeal tickets each wait in a different queue.
- **Say what you won't do.** For example: no secrets in code, deploys need approval, budgets and kill switches are in place, and test users get removed afterward. My [environment hardening](/insights/hardening-cloud-environment-for-ai/) list is a good starting point.
- **Offer time-limited access.** A role through Privileged Identity Management for the build week is easier to approve than a permanent one.
- **Plan the calendar.** Waiting for access is a real cost of an internal agent, and it belongs in the [project estimate](/tools/ai-project-cost-calculator/), not the surprises section. It should also be settled before the first sprint: once AI writes the code, [access and testing set the pace](/insights/software-sprints-when-ai-writes-the-code/).

## Frequently asked questions

### Do I need to be a Global Administrator to build an internal AI agent?

No. I happened to be one in my own demo tenant, but each admin step can be done once by the right admin from a script you hand them. What you personally need is a deploy role on a resource group, a maker role in a Power Platform environment and the right licenses.

### Can I build an AI agent at work if PowerShell is blocked on my laptop?

Yes. Azure Cloud Shell and GitHub Codespaces both run in the browser with the tools preinstalled. The only step that usually needs your own machine is signing in as a test user in a browser.

### Which single item takes the longest to get approved?

In most companies it's identity: app registrations, admin consent and anything with a secret. Ask for those first, with a short note on the exact permissions and why each is needed.

### Why ask for Role Based Access Control Administrator instead of Owner?

Because a condition can limit it to the handful of roles your app grants itself, on one resource group. Owner would let you grant anything, which is a common way for a compromised account to take over a subscription.

### Do testers need Copilot licenses for a Copilot Studio agent?

Not to use it, but without a Microsoft 365 Copilot license their answers are billed as Copilot Credits to the organization. In my build both test users had trial licenses, so their answers cost nothing extra.

### Will this list change?

Yes. It's a running list, updated as each new build turns up a new need, and the agent build Insights link back here for their setup requirements.
