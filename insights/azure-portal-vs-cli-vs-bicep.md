---
title: Azure portal vs CLI vs Bicep: three ways to do the same thing, and when to use each
slug: azure-portal-vs-cli-vs-bicep
topic: Building with AI
order: 6
tldr: The Azure portal is clicking, the Azure CLI is the same actions typed as commands, and Bicep is a file that declares the end state you want Azure to match. Use the portal to look around and for one-off settings, the CLI for repeatable checks and quick reads, and Bicep for anything you build more than once or need to review before it changes. Azure Cloud Shell gives you the CLI in the browser, already signed in, with nothing to install.
description: A plain-English guide to the Azure portal, Azure CLI, Azure Cloud Shell, Bash vs PowerShell, Microsoft Graph via az rest, and Bicep infrastructure as code, with when to use each, using a real security audit as the worked example.
dateModified: 2026-12-13
timeSpent: About 10 minutes to read; no build time
timeBasis: estimate
platforms: Azure
techStack: Azure portal, Azure Cloud Shell, Azure CLI, Azure PowerShell, Microsoft Graph, Bicep, GitHub Actions
runningCost: $0: the portal, CLI and Bicep are free; Cloud Shell may create a small storage account if you choose to keep files between sessions
skillLevel: Beginner: you have signed in to the Azure portal at least once
takeawayPrompt: I am new to managing Azure from the command line. For the task I describe next, tell me whether it is best done in the portal, with Azure CLI commands in Cloud Shell, or as a Bicep file, and why. If it is a check, write it as read-only CLI commands with a comment above each one saying what it reads and why it matters. If it creates or changes resources I will build more than once, write it as Bicep, give me the what-if command to preview it, and tell me what the preview should show before I run it for real. Explain every command in plain English, and never mix reads and changes in the same script.
---

## What are the portal, the CLI and Bicep?

They are three ways to do the same work in Azure:

{.grid}
| Tool | What it is | Feels like |
|---|---|---|
| [Azure portal](https://portal.azure.com) | The website: menus, forms and buttons | Clicking through settings |
| [Azure CLI](https://learn.microsoft.com/cli/azure/) (`az`) | A command-line tool that does what the portal does | Typing `az role assignment list` instead of opening the Access control page |
| [Bicep](https://learn.microsoft.com/azure/azure-resource-manager/bicep/overview) | A file that describes the resources you want and their settings | Writing down the end state and letting Azure make it so |

The portal and the CLI are instructions: do this, then that. Bicep is a declaration: this is what should exist. Run the same Bicep file twice and the second run changes nothing, because Azure already matches it. That makes Bicep reviewable in a pull request and repeatable across development and production.

## What is Azure Cloud Shell?

[Cloud Shell](https://learn.microsoft.com/azure/cloud-shell/overview) is a small Linux machine that Microsoft runs for you, opened from the `>_` icon at the top of the portal. It is already signed in as you, and the Azure CLI, Bicep, PowerShell, Git and common tools are installed. Nothing goes on your own computer. It also has an upload and download button, which is how you get a script in and a results file out.

Because it is signed in as you, every command runs with your permissions. A read-only script is safe to run as an admin. A script that changes things deserves the same care as clicking the buttons yourself.

## Should you use Bash or PowerShell?

Either. Cloud Shell offers both. They are two command languages that can drive the same Azure tools:

- **Bash** is the standard on Linux and macOS. Azure CLI commands start with `az`, and most examples on the web use it.
- **PowerShell** is Microsoft's language, familiar to Windows administrators. Its Azure commands look like `Get-AzRoleAssignment`, and it can also run `az` commands.

Pick the one your examples are written in. AI assistants write both well, so the real question is which one you can read and check.

## What is az rest, and when do you need Microsoft Graph?

The Azure CLI covers Azure resources: subscriptions, resource groups, storage, functions, policies and budgets. Tenant settings such as users, admin roles, app consent and sign-in methods belong to Microsoft Entra ID and Microsoft 365, and they live behind a different API, [Microsoft Graph](https://learn.microsoft.com/graph/overview).

`az rest` sends a raw web request using the CLI's sign-in, so one tool can read both:

```
az rest --method GET --url https://graph.microsoft.com/v1.0/policies/authorizationPolicy
```

The catch is permissions. The CLI's token does not include every Graph permission, so some reads, such as security defaults or Conditional Access, return "access denied" even for a Global Administrator. Check those in the portal, or use the Microsoft Graph PowerShell module, which asks for the permissions it needs.

## When should you use each one?

{.grid}
| Use | For | Example |
|---|---|---|
| Portal | Looking around, learning what exists, one-off settings, anything with no CLI or Bicep support | Turning off user consent to apps in Microsoft Entra ID |
| CLI in Cloud Shell | Repeatable checks, quick reads, one-time fixes you want written down | A read-only audit script that lists role assignments, budgets and policies |
| Bicep | Anything you build more than once, need to review, or want identical in development and production | A budget and Azure Policy guardrails for a whole subscription |

A simple rule: if you would want to know later exactly what was changed and why, it belongs in a Bicep file in a repository. The [organizing Azure resources](/insights/organizing-azure-resources-at-scale/) post explains why that matters more as the number of resources grows.

## How did all three work together in a real audit?

The [environment hardening audit](/insights/hardening-cloud-environment-for-ai/) used all three, each for what it does best:

1. **CLI to read.** One read-only Bash script in Cloud Shell listed role assignments, policies, budgets, resources by region, licenses and tenant settings (through `az rest` and Graph), plus DNS records. The same script ran again at the end to prove every fix was in place.
2. **Portal to change tenant settings.** App consent, guest invites and passkeys were changed by hand, from step-by-step instructions. They are one-time settings in a single tenant.
3. **Bicep for the guardrails.** The subscription budget and the Azure Policy assignments went into a Bicep file in the repository, previewed with `what-if`, then deployed.

## Why preview with what-if before deploying Bicep?

`az deployment sub what-if` (or `az deployment group what-if` for a resource group) shows every resource Bicep would create, change or delete, and changes nothing. Read it before every deployment. In the audit above, the preview said "4 to create", with nothing modified or deleted. That matched the plan, so the real deployment was safe to run.

The other habit is to keep reads and changes in separate scripts. A script that only reads can be run by anyone at any time. One that changes things should be a reviewed Bicep file, or a short command you run on purpose.

## Who should run Bicep: you or a pipeline?

Usually a pipeline. In this site's setup, GitHub Actions deploy each agent's Bicep using an identity that can touch only one resource group, with a human approval before production.

Subscription-wide guardrails are the exception. Deploying them from a pipeline would mean giving that pipeline rights over the whole subscription, which is exactly what least privilege avoids. So the subscription owner runs that one file from Cloud Shell, after the what-if, and the pipelines keep their narrow scope.

## Frequently asked questions

### What is the difference between the Azure portal and the Azure CLI?

The portal is the website you click through. The CLI is a command-line tool that performs the same actions as typed commands. The CLI is better for anything you want to repeat, script or record, and the portal is better for exploring and for one-off settings.

### What is Bicep in Azure?

Bicep is Microsoft's language for infrastructure as code. You write a file that describes the Azure resources you want, and Azure creates or updates resources to match it. Running the same file again changes nothing if Azure already matches it.

### Is Azure Cloud Shell free?

Using Cloud Shell is free. If you choose to keep files between sessions, it stores them in an Azure storage account in your subscription, which costs a few cents a month. You can also use it without storage, but your files are lost when the session ends.

### Should I learn Bash or PowerShell for Azure?

Either works, and Cloud Shell offers both. Bash with the `az` command matches most online examples. PowerShell suits people who already use it on Windows. Choose the one you can read well enough to check what a script does before you run it.

### Why does az rest return access denied for some Microsoft Graph requests?

The Azure CLI signs in with a fixed set of permissions that does not include every Graph permission. Reads such as security defaults or Conditional Access policies need permissions it does not carry. Check those in the Microsoft Entra admin center, or use the Microsoft Graph PowerShell module.

### What does Bicep what-if do?

It shows every resource a Bicep deployment would create, modify or delete, without changing anything. Read it before every deployment and compare it with what you expected. A surprise delete or modify is the signal to stop.
