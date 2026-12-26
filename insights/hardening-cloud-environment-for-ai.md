---
title: Hardening a cloud environment before building AI agents: a 54-minute audit, nine gaps and what each fix costs
slug: hardening-cloud-environment-for-ai
topic: Building with AI
order: 5
tldr: Before building an internal AI agent I had Claude audit my Azure subscription, Microsoft 365 tenant, domain and GitHub repositories, read-only, then fixed what it found. Every deploy identity was already scoped correctly, but nine gaps remained, from a domain anyone could send email as to no subscription-wide budget and no emergency admin account. All the controls were free, and the only purchase was two hardware security keys; the honest limit is that budgets and policies stop mistakes, while only strong sign-in protects the bill from someone signed in as you.
description: How to harden an Azure subscription, Microsoft 365 tenant, domain and GitHub before building AI agents: the read-only audit, the nine gaps found, free fixes (Azure Policy, budgets, app consent, SPF/DMARC/null MX, rulesets, passkeys, break-glass account) and what each one does and does not protect against.
dateModified: 2026-12-24
timeSpent: About 54 minutes of my time, plus about 15 minutes for the emergency admin account once the security keys arrive
timeBasis: logged
platforms: Azure, Claude Code
techStack: Claude Code, Azure Cloud Shell, Azure CLI, Microsoft Graph, Bicep, Azure Policy, Azure Cost Management budgets, Microsoft Entra ID (security defaults, passkeys), Cloudflare DNS, GitHub rulesets, Dependabot, FIDO2 security keys
runningCost: $0 a month for every control; about $60 one time for two hardware security keys. The work used about $1 of a $20 Claude Pro month (1 day, prorated)
skillLevel: Beginner to intermediate: able to sign in to the Azure portal as an admin and paste commands into Cloud Shell
takeawayPrompt: Before I build any AI agent, audit my cloud environment for the two risks that matter most to me: a runaway bill and someone taking over my accounts to build things or impersonate me. Write a read-only script I can run in Azure Cloud Shell that lists role assignments, policies, budgets, resources by region, tenant consent and admin settings, app secrets and my domain's email records, and explain each check in plain English. From the output, give me a findings table with the risk, the fix, the cost and who does it, and be honest about what each fix does not stop. Use Bicep for subscription-wide policies and budgets that I deploy myself after a what-if, and give me exact portal steps for the rest. Re-run the same script at the end to prove every fix is in place.
---

## Why harden the environment before building AI agents?

AI agents run on pay-as-you-go cloud services, and that changes what an account takeover costs. Someone who gets into an Azure subscription can raise a model's quota, deploy GPU machines or mine cryptocurrency, and an Azure [pay-as-you-go subscription has no hard spending limit](https://learn.microsoft.com/azure/cost-management-billing/manage/spending-limit). The same access lets them act as you: build things in your name, send email that looks like it came from your domain, or use your tenant as a base to attack others.

My environment is a demo: no customer data, no real mailboxes. So privacy was not the concern. The two risks I cared about were **a runaway bill** and **someone acting as me**. Every check below maps to one of them.

This website's public agent, [the site assistant](/insights/ai-built-public-site-assistant-agent/), already had its own caps: a low model quota, a daily spending limit in code and a kill switch. Those protect one agent. This audit was about the environment every future agent will live in, before the [internal procurement agent](/insights/permission-aware-internal-ai-agent-teams/) added test users to the tenant.

The hardened environment has four parts: sign-in to the Microsoft 365 tenant, guardrails on the Azure subscription, protected code on GitHub, and a domain that cannot be used to send email. Each fix protects against a runaway bill, someone acting as me, or both, and the bottom of the diagram is honest about what none of them can stop.

![Hardened cloud environment in four parts: sign-in, with one admin on a passkey, an emergency access account on hardware keys and tenant settings locked before test users exist; the Azure subscription, with a subscription-wide budget and policies for allowed regions and blocked expensive resource types, and one resource group per project with scoped deploy identities; code on GitHub, with branch rulesets, keyless deploys and secret and code scanning; and the domain, with SPF, DMARC, DKIM and null MX records so spoofed email is rejected. Bottom bars show the read-only audit that found nine gaps in 54 minutes and that anyone signed in as the subscription Owner can still remove the policy and budget](/insights/hardening-cloud-environment-for-ai/architecture.png "The hardened environment, and what each fix protects against. [Full-size version on GitHub](https://github.com/unowho13/applied-ai-agents/blob/main/docs/environment/architecture.png).")

## How was the audit done without risking changes?

Claude wrote one Bash script that I ran in [Azure Cloud Shell](https://learn.microsoft.com/azure/cloud-shell/overview), signed in as my admin account. Every line is a read: Azure CLI `list` and `show` commands, Microsoft Graph `GET` requests for tenant settings, and `dig` for public DNS records. Nothing in it can create, change or delete anything, and the comments explain what each check reads and why it matters. The difference between the portal, the CLI and Bicep, and when to use each, is in [Azure portal vs CLI vs Bicep](/insights/azure-portal-vs-cli-vs-bicep/).

Before the script, Claude read the repositories directly: the Bicep files, the deployment workflows and the GitHub security settings. That confirmed the most important thing first. **Every deploy identity was limited to one resource group**, and the infrastructure identity could grant only a fixed list of seven roles. That was decided when the [resources were organized](/insights/organizing-azure-resources-at-scale/), and it held up.

The script then read what the repositories cannot show: role assignments across the subscription, policies, budgets, every resource with its region, licenses, tenant consent settings, admin role members, app registrations with secrets, tenant-wide app permissions and the domain's email records. Three checks (security defaults, my own sign-in methods and Conditional Access) need permissions the Azure CLI's token does not carry, so I checked those in the portal.

## What did the audit find?

Nine gaps, in a setup that had been built carefully:

{.grid}
| Risk | Finding | Fix | Cost |
|---|---|---|---|
| Bill | Budgets covered only the three resource groups that existed, so anything created elsewhere triggered no alert | A subscription-wide monthly budget with alerts at 50% and 100% actual and 100% forecast | Free |
| Bill | No policy limiting where or what could be created | Azure Policy allowing only the three regions in use, and blocking virtual machines, Kubernetes, container instances, Batch, Databricks, firewalls and other big-ticket types | Free |
| Bill | A Microsoft 365 license was a trial that would turn into a paid subscription | Checked the renewal terms and kept it on purpose for the [Copilot Studio agent](/insights/permission-aware-ai-agent-copilot-studio-mcp/) | Known cost |
| Acting as me | The domain had no SPF, DKIM, DMARC or MX records, so anyone could send email that claimed to come from it | Records that say the domain sends no email at all | Free |
| Acting as me | Users could consent to apps, register apps, create tenants and security groups, and anyone could invite guests | All turned off before any test users exist | Free |
| Acting as me | One Global Administrator, and no way back in if that account's sign-in methods were lost | A passkey on my account, and an emergency access account on a hardware key | About $60 |
| Acting as me | Tenant-wide app permissions from an app nobody recognized | Identified as Microsoft's own SharePoint app; nothing to remove | Free |
| Acting as me | The `main` branch of the public repositories was not protected | GitHub rulesets: no deletion or force-push anywhere, and pull requests required where no automation pushes | Free |
| Acting as me | Dependabot security updates were off in one repository | Turned on | Free |

## Which fixes protect against a runaway bill?

**A subscription-wide budget.** Per-project budgets only see their own resource group. Something an attacker or a mistake creates in a new resource group is invisible to them. A single [budget on the whole subscription](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets) catches it. Budgets only send email; they never stop spending. The [agent planning checklist](/insights/what-to-consider-before-building-an-ai-agent/#how-do-you-keep-the-agent-s-cost-under-control) covers the limits that actually stop an agent's spending.

**Azure Policy as a guardrail.** Two [built-in policies](https://learn.microsoft.com/azure/governance/policy/samples/built-in-policies) do most of the work: "Allowed locations" and "Not allowed resource types". The block list covers the services that cost the most per hour and the ones crypto-miners favor. Policy denies the create request itself, so nothing gets built and then billed. Existing resources are untouched, and using a blocked type later means editing one list and redeploying.

Both live in one Bicep file. I deploy it myself from Cloud Shell, after a what-if that showed exactly four things to create and nothing changed. The GitHub deployment identities never touch it, because giving them subscription-wide rights would undo the scoping that was the audit's best finding.

**Knowing what you pay for.** The audit's license list turned up a trial that would convert to paid. It was one I wanted, but reading the renewal terms is part of the job.

## Which fixes stop someone acting as you?

**Phishing-resistant sign-in.** The tenant already had [security defaults](https://learn.microsoft.com/entra/fundamentals/security-defaults) on, which requires multifactor sign-in for everyone. I added passkeys, which cannot be phished the way codes and push prompts can, and Microsoft now [requires multifactor sign-in for Azure portals and command-line tools](https://learn.microsoft.com/entra/identity/authentication/concept-mandatory-multifactor-authentication) anyway. The same review on GitHub showed a two-factor method that had never been fully set up, which was fixed in a minute.

**An emergency access account.** With one admin, losing your phone and laptop can mean losing the tenant. Microsoft recommends [emergency access accounts](https://learn.microsoft.com/entra/identity/role-based-access-control/security-emergency-access): cloud-only, on the tenant's own onmicrosoft.com domain, never used day to day, and signed in with a hardware key that does not travel with you. I bought two keys so the emergency account never depends on a single piece of hardware.

**No user consent to apps.** [Consent phishing](https://learn.microsoft.com/entra/identity/enterprise-apps/protect-against-consent-phishing) tricks a user into granting a fake app access to their data, so the attacker never needs a password. With [user consent turned off](https://learn.microsoft.com/entra/identity/enterprise-apps/configure-user-consent), only an admin can approve an app. I also stopped ordinary users from registering apps, creating tenants or groups, and inviting guests. With one user this changes little today. It matters the moment test users exist.

**A domain that cannot be spoofed.** The site's contact form sends notifications from Azure's own email domain, so the site's domain sends no email at all. For a domain like that, the recommended records are an SPF record that allows no senders (`v=spf1 -all`), a DMARC policy of reject ([RFC 7489](https://www.rfc-editor.org/rfc/rfc7489)), an empty DKIM key and a "null MX" record that says the domain accepts no mail ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)). Receiving mail servers then reject anything claiming to be from the domain. If the domain ever starts sending email, these records have to change first.

**Protected branches without breaking automation.** The public repositories now block deletion and force-pushes on `main`. The agents repository also requires a pull request for every change. The website repository cannot: its weekly price, benchmark and model-news jobs save routine data updates straight to `main` and open a pull request only when something looks unusual. Requiring pull requests there would break those jobs, and fixing that would mean giving the bot another token, which adds a secret to protect instead of removing a risk.

## What do these controls not protect against?

Azure Policy and budgets stop mistakes and any identity with less than Owner rights. **Anyone signed in as the subscription Owner can delete the policy and the budget.** No setting in the subscription protects you from your own account being taken over. That is why the sign-in fixes matter more than the cost fixes, even when the worry is the bill.

Pay-as-you-go subscriptions also cannot be given a hard spending cap. The hard limits that do exist are model quotas, the caps in each agent's code and the kill switch, as described in the [site assistant post](/insights/ai-built-public-site-assistant-agent/).

The free tier of Microsoft Entra ID has no Conditional Access, so rules like "admins only from this device" or alerts on risky sign-ins need a paid Entra ID P1 or P2 license. For a one-person demo tenant, security defaults plus passkeys is a reasonable place to stop.

## What took the 54 minutes?

My time went on running the script twice, clicking through about a dozen portal settings, adding four DNS records, creating two GitHub rulesets and deploying one Bicep file. It all happened in one day, about a thirtieth of a $20-a-month Claude Pro plan, so it used about $1 of the subscription. Claude's work in the same window:

- Read the Bicep, workflows and repository security settings, and confirmed the deploy identities were scoped correctly
- Wrote the read-only audit script, then rewrote it with plain-English comments
- Turned the output into the findings table, with the cost of each fix and an honest note on its limits
- Wrote and compiled the Bicep for the budget and policies, checked the policy definition IDs against Microsoft's published list, and opened the pull request
- Wrote step-by-step portal instructions for everything else, then answered questions while I worked through them
- Caught that requiring pull requests on the website repository would silently break the weekly data jobs
- Identified the unknown app from one command's output, and worked out the right licenses for the two internal procurement agents
- Re-ran the audit with me and confirmed every fix except the one waiting on the hardware keys

None of this was new security thinking. Least privilege, multifactor sign-in, emergency accounts and anti-spoofing records have been standard advice for years. What AI changed was the time: a full audit with evidence, costs and the fixes applied in under an hour of my attention.

## Frequently asked questions

### Do Azure budgets stop spending?

No. A budget sends alerts when actual or forecast cost crosses a threshold. It can trigger an action group that runs your own shutdown automation, but cost data arrives hours late. Hard limits have to come from quotas, caps in code and policies that deny expensive resources before they are created.

### Can an Azure pay-as-you-go subscription have a spending limit?

No. The built-in spending limit only exists on credit-based offers such as free trials and some subscriptions with monthly credits. Pay-as-you-go subscriptions need budgets for alerts, plus Azure Policy, model quotas and caps in code for actual limits.

### Which Azure policies help control AI costs?

The built-in "Allowed locations" policy, applied to resources and to resource groups, keeps everything in the regions you use. The built-in "Not allowed resource types" policy blocks expensive services you do not use, such as virtual machines, Kubernetes, container instances and Databricks. Both deny the request before anything is created.

### What is a break-glass account in Microsoft Entra ID?

An emergency access account: a cloud-only Global Administrator on the tenant's onmicrosoft.com domain, used only when normal admin sign-in is lost. It should sign in with a phishing-resistant method that is not on your everyday phone, such as a hardware security key kept somewhere safe, and should be tested every few months.

### How do you stop people sending email that looks like it is from your domain?

Publish SPF, DKIM and DMARC records. If the domain sends no email, use an SPF record that allows no senders (`v=spf1 -all`), an empty DKIM key, a DMARC policy of reject and a null MX record. Receiving servers will then reject mail that claims to be from the domain.

### Should users be allowed to consent to apps in Microsoft 365?

For most small tenants, no. User consent is how consent phishing works: a fake app asks a user for access, and the attacker gets a token without needing a password. Turn user consent off so only an admin can approve apps, and admins can still approve the ones that are needed.

### Do these controls stop someone who has taken over the admin account?

No. An Owner can remove policies and budgets, and a Global Administrator can undo any tenant setting. The only protection against that is making the takeover itself hard: phishing-resistant sign-in such as passkeys or hardware keys, and an emergency account for recovery.

### How long does hardening a small Azure and Microsoft 365 environment take?

This one took about 54 minutes of hands-on time, plus about 15 minutes for the emergency account once the hardware keys arrive. Claude did the audit, analysis, Bicep and step-by-step instructions, and I ran the scripts and changed the settings.
