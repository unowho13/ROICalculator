---
title: Choosing an orchestration layer for AI agents in Microsoft 365: Copilot Studio vs a custom Azure orchestrator
slug: microsoft-agent-orchestration-copilot-studio-vs-azure
topic: Working with AI agents
order: 3
tldr: When several AI agents serve the same people, one orchestrator should decide which agent answers. In Microsoft 365 there are three ways to build it, and for agents that must act as the signed-in person, the deciding question is identity, not convenience. I chose a custom orchestrator on Azure over a Copilot Studio one because it carries the user's identity to every agent, reuses the cost caps and tests I already have, and isn't tied to Microsoft. Copilot Studio is still the faster choice when agents don't need to act as the user.
description: How to choose an orchestration layer for multiple AI agents in Microsoft 365 and Teams: Copilot Studio orchestrator vs a Foundry agent vs a custom engine orchestrator built with the Microsoft 365 Agents SDK on Azure. Covers identity pass-through, cost, testing, governance, infrastructure as code, where each can appear (Teams, Microsoft 365 Copilot, SharePoint, web pages) and a routing pattern between standalone agents.
dateModified: 2026-12-26
timeSpent: About an hour analyzing different orchestration options within Microsoft
timeBasis: estimate
platforms: Azure, Copilot Studio
featured: 3
cardTitle: Copilot Studio or Azure to run many agents?
cardText: When agents act as the signed-in person, identity decides the platform, not convenience.
techStack: Microsoft 365 Agents SDK (Python), Microsoft Teams, Azure Bot Service, Microsoft Entra ID (single sign-on and on-behalf-of tokens), Copilot Studio, Microsoft Foundry, SharePoint Framework (comparison), Agent2Agent protocol (comparison)
runningCost: $0 to decide. Running cost depends on the choice: Copilot Studio bills Copilot Credits for people without a Microsoft 365 Copilot license, a custom orchestrator bills model tokens and hosting
skillLevel: Intermediate: you know what Teams apps, Copilot Studio and Azure subscriptions are, and have built or planned at least one agent
takeawayPrompt: Help me choose an orchestration layer for several AI agents my employees will use in Microsoft 365. For each option (a Copilot Studio orchestrator, a Microsoft Foundry agent published to Microsoft 365, and a custom engine orchestrator built with the Microsoft 365 Agents SDK), tell me whether it can pass the signed-in user's identity to each agent so the data layer enforces permissions, how cost is billed and capped, how routing can be tested, how it is deployed and governed, and where it can appear (Teams, Microsoft 365 Copilot, SharePoint, our intranet). Recommend one for my situation and say what would change your answer. Then list what we need to prove in a short test before committing, starting with identity reaching every agent.
---

## What is an orchestration layer, and why does it matter?

An orchestrator is the one assistant people talk to. Behind it sit several agents, each good at one job, and the orchestrator decides which one answers. People see one name in Teams instead of a shelf of bots, and each agent can stay small, testable and cheap.

I'm building several internal agents over the same procurement data, starting with [Procurement Q&A (Azure)](/insights/permission-aware-internal-ai-agent-teams/) and [Procurement Q&A (Copilot Studio)](/insights/permission-aware-ai-agent-copilot-studio-mcp/), the same agent rebuilt there to compare cost, gaps and user experience. Each agent stands on its own, and an orchestrator in front of them is the natural next step. Microsoft offers more than one way to build it.

## What are the options in Microsoft 365?

{.grid}
| Option | What it is | Can it act as the signed-in person all the way to the data? |
|---|---|---|
| Copilot Studio orchestrator | A low-code agent that calls other agents as "connected agents" | Not shown in Microsoft's docs: connecting an [Agents SDK agent](https://learn.microsoft.com/microsoft-copilot-studio/add-agent-microsoft-365-agents-sdk-agent) is in preview, and the docs don't say whether the user's identity reaches it |
| Microsoft Foundry agent published to Microsoft 365 | A hosted agent surfaced in Teams and Copilot | No for this case: Teams doesn't hand the user's token to Foundry-published agents, so they can't query SQL as the user |
| Custom engine orchestrator ([Microsoft 365 Agents SDK](https://learn.microsoft.com/microsoft-365-copilot/extensibility/overview-custom-engine-agent) on Azure) | Your own code behind an Azure Bot, the same pattern as Procurement Q&A (Azure) | Yes: it receives the user's sign-in and exchanges it for tokens on the user's behalf, already proven against SQL and SharePoint |

For agents that only read public or shared content, all three work. For agents where **the database and SharePoint decide what each person sees**, the identity column decides. The gap is between agents: a Copilot Studio agent can call its own tools as the signed-in person, which my Copilot Studio build proved.

## How do Copilot Studio and a custom Azure orchestrator compare?

{.grid}
| | Copilot Studio orchestrator | Custom Azure orchestrator |
|---|---|---|
| Build speed | Fast: low-code, routing is built in | Slower: more code, though most of it existed already |
| User identity to each agent | Unproven for agents built outside Copilot Studio | Proven: same sign-in and on-behalf-of pattern as the existing agent |
| Reuse of existing work | Some: tools can be shared through an MCP server, but it can't run the Python cost caps or logging | High: sign-in, cost caps, kill switch, logging, tests |
| Routing control and testing | The model decides routing; harder to test exactly and to log | Routing is code, so tests are exact and repeatable |
| Cost | Copilot Credits per message for people without a Copilot license | Model tokens, fractions of a cent per question, with hard caps in code |
| Deployment | Power Platform solutions and environments | Bicep and keyless GitHub deploys, like every other resource ([why](/insights/azure-portal-vs-cli-vs-bicep/)) |
| Governance | Strong out of the box: admins manage agents, data policies and sharing | Yours to build: you own security, monitoring and on-call |
| How common it is | What most Microsoft 365 organizations reach for first | Less common; needs developers |
| Portability | Tied to Microsoft 365 | The engine is plain code behind an API; only the front ends are Microsoft-specific |

## Why did I choose the Azure orchestrator?

Four reasons, in order of weight:

1. **Identity.** The whole point of Procurement Q&A (Azure) is that a manager sees only her own cost center because the data layer filters by who she is. An orchestrator that can't prove it passes her identity through would either break that or quietly fall back to a shared identity. That's not a trade I'd make for convenience.
2. **Testing.** Routing written as code can be tested question by question. The same tests check that no answer leaks data from one role to another, whichever agent answered.
3. **Reuse and cost control.** The daily cost cap, per-person cap, kill switch, 90-day automatic shutoff and logging already exist and are tested. The orchestrator gets them for free.
4. **Portability.** Not every agent I build runs on Microsoft: [this site's assistant also runs on Amazon Bedrock](/insights/ai-agent-amazon-bedrock-vs-azure/). A custom engine carries over; a Copilot Studio orchestrator doesn't.

Copilot Studio still has a full role: it powers one of the agents behind the orchestrator, so the comparison of cost, gaps and user experience happens agent to agent, on identical data.

## When is Copilot Studio the better orchestrator?

When the agents behind it don't need to act as the user (shared knowledge, public content, or data the whole audience may see), when makers rather than developers will maintain it, or when an organization wants admin governance on day one. In those cases it's faster to build, easier to hand over, and the identity question disappears. A short test that proves user identity reaches each connected agent would change my answer, and it's the first thing I'd check before choosing it.

## Where can the orchestrator appear?

One engine can serve several front ends at the same time; you don't have to choose one. Each front end is a channel on the same bot, so answers, permissions and cost caps stay identical. What differs is how each surface signs the user in, and that has to be tested per surface, because a sign-in bug in one channel is a leak in that channel.

{.grid}
| Surface | Copilot Studio | Custom Azure orchestrator |
|---|---|---|
| Teams | Yes; one-to-one chats only in the newer agent experience | Yes, with single sign-on (what I'm using) |
| Microsoft 365 Copilot app | Yes, a built-in publishing option | Yes, by adding Copilot to the app manifest; check user licensing for your tenant |
| SharePoint | A built-in SharePoint channel deploys the agent to a site's agent picker; the newer agent experience lists it as not yet available ([channels](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/publication-channels-overview)) | A SharePoint Framework web part hosting Web Chat, with silent sign-in from the page ([Web Chat single sign-on](https://learn.microsoft.com/azure/bot-service/bot-builder-webchat-sso)) |
| A chat box on a SharePoint page | Through the SharePoint channel or an embedded web chat | The same web part, placed on any page |
| Your own intranet page | Embed in an iframe, or a custom chat with a token from a signed-in user | Your own page signs in with Microsoft Entra and calls the engine's API |
| Outside Microsoft (Slack, mobile apps) | Several channels; some require turning off user authentication | Azure Bot Service channels or your own API |

Copilot Studio makes most of these a few clicks, which is its biggest advantage. Azure can do all of them, each with some sign-in work. For this demo I'm keeping the orchestrator in Teams as its own app, **Procurement Orchestrator**, so people have one place to ask, however many agents are behind it.

## How will the agents work together?

The orchestrator is its own agent, and every agent behind it stays standalone, named for its job and platform (Procurement Q&A (Azure), Procurement Q&A (Copilot Studio) and later ones such as document extraction): its own app, its own tests and its own cost caps, usable directly or through the orchestrator. The orchestrator calls each one as the signed-in person, so each agent's data layer still decides what that person sees. Adding an agent later means registering it with the orchestrator, not rebuilding anything.

The first routing story is simple. The Azure agent answers first: spend, invoices, budgets and policies through its fixed, tested tools. A question its tools can't handle is passed to the Copilot Studio agent, which adds a stronger model and built-in search across SharePoint documents, over the same data. Those answers are slower, typically about 70 seconds against 3 to 4, so the hand-off has to be worth the wait. Each answer says which agent produced it, so a staged question in the demo video shows the hand-off happening.

One rule matters more than the routing itself: **"no records you have access to" is never passed on.** That answer means the data layer did its job, and sending the question to another agent would turn a permission boundary into a retry loop. Only questions the first agent can't handle move on, and every agent acts as the same signed-in person, so none can see more than another.

This is a story for the demo, not a performance claim: both agents scored 19 or 20 out of 20 on the same test questions. The value of multiple agents here is that each stays small and fixed in what it can do, while the person still gets one assistant.

## What does this decision change in the build order?

Two shared pieces now come before the orchestrator, because it reuses both:

- **A platform-neutral test harness,** now built and used on both agents: the same questions, personas and scoring for any agent, so the comparison is fair, and the orchestrator's routing and no-leak tests run on the same harness.
- **A shared guardrails library,** still to come: the cost caps, kill switch and output checks, packaged once for every agent built in code.

The agent's code, infrastructure and tests are public in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents), and the requirements every agent starts from are in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/).

## What about agents on other clouds or in other tenants?

Copilot Studio, [Microsoft Foundry](https://learn.microsoft.com/azure/foundry/agents/how-to/tools/agent-to-agent) and Amazon Bedrock AgentCore all support the open Agent2Agent (A2A) protocol, so an orchestrator can call an agent on another cloud. The call is the easy part; carrying the signed-in person's identity across clouds so the other side filters data as that person is not. I see Microsoft-to-AWS orchestration as an edge case for most companies. Crossing Microsoft 365 tenants after an acquisition or for regional reasons is more common, and Copilot Studio has a [multitenant mode](https://learn.microsoft.com/microsoft-copilot-studio/multi-tenant-overview) in preview for it.

## Frequently asked questions

### What is an AI agent orchestrator?

One assistant that receives every question and decides which specialized agent should answer it. Users see a single name, while each agent behind it stays small, testable and limited to its own job.

### Should I use Copilot Studio or Azure to orchestrate AI agents in Microsoft 365?

Copilot Studio if the agents don't need to act as the signed-in user, or if makers will maintain it and you want admin governance quickly. A custom orchestrator built with the Microsoft 365 Agents SDK on Azure if each agent must query data as the user, or if you want routing you can test exactly and code you can move off Microsoft.

### Can a Copilot Studio orchestrator pass the user's identity to a connected agent?

Microsoft's documentation doesn't confirm it for agents built outside Copilot Studio: connecting an Agents SDK agent is in preview and the docs don't describe user identity reaching it. Prove it with a short test before relying on it for permission-aware agents.

### Can one AI agent appear in Teams, SharePoint and a web page at the same time?

Yes. One agent engine can serve several channels at once, and permissions and cost caps stay the same because they live in the engine. Each surface needs its own sign-in setup and its own permission tests.

### Can Copilot Studio call agents on AWS or Google Cloud?

Yes, through the Agent2Agent (A2A) protocol, which Copilot Studio, Microsoft Foundry and Amazon Bedrock AgentCore support. Passing the signed-in user's identity across clouds is still the hard part.

### Should another agent retry questions the first agent refused?

Only questions the first agent couldn't handle. Never pass on a "no access" answer: it's a permission working as designed, and retrying it with another agent turns a boundary into a loophole.
