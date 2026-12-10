---
title: Organizing Azure resources at scale: subscriptions, resource groups, naming, security and cost
slug: organizing-azure-resources-at-scale
topic: Building with AI
order: 3
tldr: Building one feature at a time with AI tends to leave Azure resources named after whatever task was in progress. That is fine for one person and a few features, but a company or platform should decide the layout first. The recommended shape is one subscription per workload per environment, one resource group per set of resources that are deployed and deleted together, a fixed naming pattern from the Microsoft Cloud Adoption Framework, required tags, and access and budgets set at the group or subscription level instead of resource by resource.
description: How a company should organize Azure resources before building AI workloads at scale: subscriptions vs resource groups, Cloud Adoption Framework naming, tags, security boundaries and cost controls, compared with the module-by-module approach.
dateModified: 2026-12-10
timeSpent: About 1 hour to agree the layout before the first resource exists
timeBasis: estimate
techStack: Azure management groups, Azure subscriptions, Azure resource groups, Cloud Adoption Framework naming, Azure Policy, Azure RBAC, Azure Cost Management, Bicep or Terraform, CLAUDE.md
runningCost: $0: the layout, tags, policies and budgets are free; you pay only for the resources inside
skillLevel: Intermediate: basic Azure portal and role assignment knowledge
takeawayPrompt: Before we build anything in Azure, help me design a resource layout for [company or app] that every future feature will follow. Propose management groups, one subscription per workload per environment, resource groups for resources that are deployed and deleted together, and a naming pattern based on the Microsoft Cloud Adoption Framework with an example for each resource type we will use. List the tags every resource must carry and the Azure Policy rules that enforce them, give access to groups at resource group scope instead of to individuals, and add a budget and cost anomaly alert to each subscription. Write it all as a one-page standard in CLAUDE.md, and check every new resource name and scope against it before you give me portal steps or Bicep. Ask me your questions first and flag anything that would be hard to rename or move later.
---

## Why does resource organization matter when AI builds module by module?

An AI coding assistant builds what is in front of it. Ask for a contact form and it creates a resource group, a function app, a database and an identity named for the contact form. Ask for an AI agent next week and it creates another set named for the agent. Each set is tidy on its own. Together they become a collection of one-off decisions: different naming styles, a logging workspace per feature, budgets in some places and not others, and permissions granted one resource at a time.

This site was built exactly that way, as described in [Building a website with Claude](/insights/building-a-website-with-claude/) and [Adding a secure contact form with AI](/insights/ai-built-secure-contact-form/). For a single owner with a handful of features, that is a reasonable trade. At company scale, most of these choices become hard to undo: [most Azure resources cannot be renamed](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-naming), and moving them between groups or subscriptions is [supported only for some resource types](https://learn.microsoft.com/azure/azure-resource-manager/management/move-resource-group-and-subscription). The layout is worth an hour of planning before the first resource exists, and the AI can follow it from then on.

## What are the levels, and what is each one for?

Azure has four levels. Each is a scope where access, policy and budgets can be set once and apply to everything below it.

| Level | What goes in it | What it is the boundary for | Example name |
|---|---|---|---|
| Management group | Subscriptions that share the same rules (for example, all customer-facing workloads) | Organization-wide policy, such as allowed regions | `mg-workloads` |
| Subscription | One workload in one environment, or a shared platform service | Security isolation, quotas, billing, budgets | `sub-invoicebot-prod` |
| Resource group | Resources that are deployed, changed and deleted together | Team access, cost reporting, locks | `rg-invoicebot-prod-eus2` |
| Resource | One service instance | Exceptions only | `func-invoicebot-prod-eus2-001` |

The examples use a made-up workload called "invoicebot" in the East US 2 region.

## Should every resource get its own resource group, or should everything share one?

Neither. One resource group for everything gives no boundary at all: anyone who can manage the group can manage every workload in it, and costs can only be separated by tags. One resource group per resource looks granular, but it puts the boundary in the wrong place. Access then has to be granted resource by resource, which is hard to review and runs into the fixed [limit of 5,000 role assignments per subscription](https://learn.microsoft.com/azure/role-based-access-control/troubleshoot-limits). A function app, its storage account and its Key Vault also cannot be deployed or deleted as one unit.

The rule that holds up is lifecycle: **a resource group holds resources that share an owner, an environment and a lifecycle.** If you would delete them together, they belong together. Shared services with a different lifecycle, such as central logging, networking or DNS, get their own groups, usually in their own platform subscription.

## How many subscriptions does a company need?

More than one, and fewer than one per resource group. Microsoft's landing zone guidance says that [ideally each application environment gets its own subscription](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/landing-zone/design-area/management-application-environments), so dev and prod for the same workload sit in separate subscriptions under the same management group. A subscription is the strongest boundary that is easy to create: it separates access, policy, quotas and the bill.

For AI workloads there is an extra reason. [Azure OpenAI model quota](https://learn.microsoft.com/azure/ai-foundry/openai/quotas-limits) is tracked per subscription and shared by every deployment of the same model in it. If dev and prod share a subscription, a load test in dev can use up the tokens-per-minute that prod needs.

A practical starting layout:

- A **platform subscription** for shared logging, networking, DNS and identity.
- **One subscription per workload per environment** for anything customer-facing or holding sensitive data, such as `sub-invoicebot-dev` and `sub-invoicebot-prod`.
- A **shared non-production subscription** for small internal tools, with one resource group per tool, when separate subscriptions would be overhead.
- A **sandbox subscription** with a low budget for experiments, cleaned out on a schedule.

Companies that create subscriptions often automate it, which Microsoft calls [subscription vending](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/landing-zone/design-area/subscription-vending). Teams with Visual Studio subscriptions can also put non-production subscriptions on [Azure Dev/Test pricing](https://azure.microsoft.com/pricing/dev-test/) for lower rates on some services.

## What naming convention should you use?

Use the pattern from the [Cloud Adoption Framework naming guidance](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-naming) and its [list of resource abbreviations](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-abbreviations): resource type, workload, environment, region, instance. Pick one order, write it down and never vary it.

| Resource | Pattern | Example |
|---|---|---|
| Resource group | `rg-<workload>-<env>-<region>` | `rg-invoicebot-prod-eus2` |
| Function app | `func-<workload>-<env>-<region>-<###>` | `func-invoicebot-prod-eus2-001` |
| Storage account | `st<workload><env><###>` (no hyphens allowed) | `stinvoicebotprod001` |
| Key Vault | `kv-<workload>-<env>-<##>` | `kv-invoicebot-prod-01` |
| Managed identity | `id-<workload>-<purpose>-<env>` | `id-invoicebot-api-prod` |
| Log Analytics workspace | `log-<scope>-<env>-<region>` | `log-platform-prod-eus2` |

Three rules matter more than the exact pattern:

- **Name after the workload, not the task.** "invoicebot" lasts; "phase2-test" or "new-form" does not.
- **Put only stable facts in the name.** Owner, cost center and data classification change, so they go in tags.
- **Check length and uniqueness early.** Storage accounts allow 3 to 24 lowercase letters and numbers, and storage accounts, Key Vaults and web apps need names that are unique across all of Azure.

## Which tags should be required?

Tags carry what names should not. A small required set is enough: `workload`, `env`, `owner`, `costCenter` and `dataClassification`. Require them on every resource group with [Azure Policy](https://learn.microsoft.com/azure/governance/policy/overview).

Tags on a resource group are [not inherited by its resources](https://learn.microsoft.com/azure/azure-resource-manager/management/tag-resources) by default. There are two fixes. A [tag policy](https://learn.microsoft.com/azure/azure-resource-manager/management/tag-policies) can copy the group's tags onto each resource. Cost Management [tag inheritance](https://learn.microsoft.com/azure/cost-management-billing/costs/enable-tag-inheritance) applies them to cost records only, without changing the resources, on Enterprise Agreement and Microsoft Customer Agreement accounts.

## Where should security boundaries go?

Set access where the lifecycle boundary already is:

- **Grant roles to groups, at resource group or subscription scope.** Assign to Microsoft Entra groups rather than people, and only go down to a single resource for a real exception.
- **One managed identity per app per environment.** The dev API's [managed identity](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/overview) has no rights in prod. No connection strings or passwords.
- **One Key Vault per workload per environment,** so a dev secret can never be read by prod code, or the reverse.
- **Just-in-time access to prod.** Use [Privileged Identity Management](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-configure) so admin rights on production are requested and expire.
- **Guardrails above the workload.** Policies on the management group for allowed regions and SKUs, and [resource locks](https://learn.microsoft.com/azure/azure-resource-manager/management/lock-resources) on production groups so a cleanup script cannot delete them.

## How do you keep costs visible and capped?

- **A budget on every subscription and every production resource group.** [Budgets](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets) send alerts; they do not stop spending.
- **Cost anomaly alerts** on each subscription, to catch a runaway resource in days instead of at month end.
- **Tags for showback,** so cost reports split by workload, team and environment without manual work.
- **Hard limits where they exist.** A daily cap on Log Analytics ingestion, low tokens-per-minute quotas on model deployments in dev, and a spending cap in the application code for anything that calls a paid AI model per request, as described in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/#how-do-you-keep-the-agent-s-cost-under-control). A budget can also trigger an [action group](https://learn.microsoft.com/azure/cost-management-billing/manage/cost-management-budget-scenario) that runs your own shutdown automation, but cost data arrives hours late, so treat that as a backstop rather than a cap.
- **Shared services counted once.** Central logging or networking is billed to the platform subscription and allocated, instead of being rebuilt per feature.

## When is the module-by-module approach good enough?

When one person owns everything, there are only a few workloads, nothing is regulated and the bill is small. It gets things live fastest, and each feature can be costed and deleted on its own. This site still has a dev and prod copy of each feature and costs close to $0 a month in Azure, so the approach is not careless. It is just organized by feature instead of by plan. The site's AI agents, started after this post was written, follow the layout and naming pattern above and reuse shared logging where they can.

The signals that it is time to plan the layout: a second person needs access, a second workload wants to share a database or logging, costs need to be split by department or customer, someone asks for an audit, or there are more resource groups than anyone can explain from memory.

## How do you get an AI assistant to follow the layout?

Write the decisions down once and make them part of every request:

1. Write a one-page standard: the subscription layout, the naming pattern, the required tags, who gets which role at which scope, and the budget per environment.
2. Put it in the repository's instructions file, such as `CLAUDE.md`, so the assistant reads it before proposing any resource.
3. Define resources as code with [Bicep](https://learn.microsoft.com/azure/azure-resource-manager/bicep/overview) or Terraform, with names built from parameters instead of typed by hand.
4. Enforce the tag and region rules with Azure Policy, so a mistake is blocked instead of found later.
5. Ask the assistant to check each new resource name and scope against the standard before it gives you portal steps.

## Frequently asked questions

### Should every Azure resource have its own resource group?

No. Group resources that share an owner, an environment and a lifecycle. One group per resource multiplies role assignments and budgets without adding real isolation.

### Should dev and prod be in the same subscription?

Ideally not. Microsoft's landing zone guidance recommends a subscription per application environment, so access, policies, quotas and costs stay separate. Separate resource groups in one subscription can work for small, low-risk internal tools.

### Can you rename an Azure resource later?

Most resources cannot be renamed. The usual path is to create a new resource with the right name and move the data, which is why the naming pattern should be fixed before the first deployment.

### Do resource group tags apply to the resources inside it?

Not by default. Use an Azure Policy that inherits tags from the resource group, or turn on Cost Management tag inheritance for cost reports only.

### Does an Azure budget stop spending when it is reached?

No. Budgets only send alerts, though an alert can trigger your own shutdown automation through an action group. Hard limits have to come from quotas, caps such as a Log Analytics daily cap, or limits in the application code.

### What naming convention does Microsoft recommend?

The Cloud Adoption Framework recommends names built from a resource type abbreviation, the workload, the environment, the region and an instance number, such as `rg-invoicebot-prod-eus2`, with other details kept in tags.

### What should a small team set up first?

A naming pattern, five required tags, separate dev and prod subscriptions for anything customer-facing, a budget and anomaly alert on each subscription, and roles granted to groups at resource group scope. That takes about an hour and avoids most rework later.
