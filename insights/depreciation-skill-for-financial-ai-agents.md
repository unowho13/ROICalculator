---
title: Why financial AI agents need specialized skills: a free depreciation skill as an example
slug: depreciation-skill-for-financial-ai-agents
topic: Financial AI agents
order: 1
tldr: Just because an AI agent can do everything itself doesn't mean it should. For numbers people make decisions on, such as depreciation, I give the function its own skill with explicit definitions, formulas, timing rules and data sources, so finance can review it and say "yes, that's how we do it." The free depreciation skill below is a starting point to agree on with your accounting team, not a finished policy.
description: Why business calculations like depreciation should be their own reviewable AI agent skill, what that skill should define, and a free depreciation skill (PDF) to adapt with your finance team.
dateModified: 2026-12-10
timeSpent: About 2 to 4 hours of review with finance to adapt the free skill, plus time to wire the data tools
timeBasis: estimate
platforms: Platform Agnostic
techStack: Agent skill or sub-agent instructions, Code Interpreter with Python decimal, fixed-asset system and general-ledger data tools, separate evaluator agent
runningCost: A few model calls per question; costs grow with portfolio-size data pulls, so load large extracts as files
skillLevel: Intermediate: comfortable writing agent instructions and working with finance on accounting policy
takeawayPrompt: Read the attached depreciation skill and list every Company evaluation note as a question for my finance team, with the default value and the options. Then rewrite the policy configuration section using the answers I give you, and rename the policy profile. Map each data tool in the skill to our systems and tell me which ones we are missing. Recalculate every worked example with Python's decimal module under our settings and show me any that change. Do not invent any input; ask me when a value is missing.
---

## Can an AI agent calculate depreciation on its own?

Yes, technically. A capable model understands depreciation and can calculate it. But when you're putting financial numbers in front of project managers, finance teams or leadership, "the AI knows how depreciation works" isn't really good enough.

Depreciation has many correct answers depending on company policy. Straight-line or declining balance, full-month or mid-month proration, which date starts the clock, how residual value is set, when to round, and which system is the source of truth all change the number. A general model will pick reasonable defaults. They may not be your company's defaults, and nobody reviewing the output can tell which ones it picked. The people reviewing those numbers need to be comfortable that the agent is using the right inputs, terminology, formulas, timing rules and accounting assumptions for their organization.

Building financial agents has reinforced this for me: just because an AI agent can do everything itself doesn't mean it should.

## What is an AI agent skill?

A skill is a self-contained set of instructions, and sometimes scripts and reference data, that an agent loads when a specific task comes up. Anthropic's [Agent Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) are one implementation. The same idea works as a specialized sub-agent or a separate agent in [Microsoft Foundry](https://azure.microsoft.com/en-us/products/ai-foundry) (formerly Azure AI Foundry), Copilot Studio or any other agent platform: one clearly defined capability, with its own instructions, that a larger agent calls when it needs that job done.

I've started treating functions like depreciation as their own skills or agents rather than burying them inside the general instructions of a larger financial agent. The larger agent can still reason across forecasting, assets, projects, sites and financial health. When depreciation comes up, there is one clearly defined capability responsible for getting that part right.

## What should a depreciation skill define?

The free skill below is about 28 pages and covers 15 sections. The parts that matter most for trust:

| Area | What the skill pins down |
|---|---|
| Terminology | Exact definitions of Original Asset Cost, Net Book Value (NBV), Residual Value, Useful Life, Remaining Useful Life, Depreciation Commencement Date and Placed-in-Service Date, plus the loose terms the agent must not use |
| Source precedence | Which system wins for each field: ledger values for closed periods, the fixed-asset system's own projection where it exists, modeled estimates only for gaps, plans and scenarios |
| Calculation rules | An ordered list of conditions (closed period, non-depreciable, retired, held for sale, fully depreciated) checked before any formula, then the straight-line formulas for new and in-service assets |
| Timing | Proration conventions (full-month, mid-month, half-year, actual days), commencement dates and stop events |
| Rounding | When to round, to what precision, and the final-month true-up so totals tie |
| Edge cases | Impairments, partial disposals, life changes, decommissioning programs, capital spares, lease caps on site assets |
| Validation | Ledger tie-out tolerances, integrity checks, and what to do when data is missing or conflicting |
| Guardrails | Label every figure as Ledger, System Projection or Modeled Estimate, calculate in code with exact decimals rather than in prose, never draft journal entries, never invent inputs |
| Policy configuration | One block of settings (methods, conventions, asset lives, thresholds, escalation contact) that a company replaces with its own policy |

Two guardrails are worth calling out. The skill tells the agent to run every calculation in code using Python's [decimal module](https://docs.python.org/3/library/decimal.html), because floating-point math and math written out in prose both drift. And it tells the agent to label every number with its source, so a reader always knows whether a figure came from the ledger or from the model.

Those guardrails are also the agent's input and output boundary. This agent does need code execution and large data extracts, because that is its job, and it is deliberately barred from producing journal entries. Deciding what an agent may accept and produce before building it, and enforcing that in code, is covered in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/#what-should-the-agent-accept-and-what-should-it-produce).

## How much difference does one assumption make?

A lot. One worked example in the skill is a $1,000,000 plan line for a new site that splits into tower structure (40%), radio equipment (45%) and power and cooling (15%), each with a different useful life. Split by class, 2027 depreciation is $74,464.29. Applying the radio equipment's 84-month life to the whole line gives $107,142.84, overstating the year by $32,678.55, or about 44%. Both numbers come from a correct formula. Only one matches the policy.

That is the kind of error a general-purpose agent can make confidently, and the kind a finance reviewer catches in minutes when the rule is written down where they can read it.

## How should finance and accounting review an AI agent's instructions?

Before using this skill, go through each section with the finance and accounting people who will actually use or trust the agent. Don't assume these instructions are right for every company. They are a starting point to agree on how your agent should handle the calculations, terminology, assumptions, exceptions and company-specific policies.

The skill marks every policy choice that needs a decision with a "Company evaluation" note, 15 in all. A practical review looks like this:

1. **Walk the Company evaluation notes first.** Depreciation methods, proration, rounding, asset lives, residual values, capitalization thresholds, tie-out tolerances and FX rates are policy decisions, not technical ones.
2. **Replace the policy configuration.** The defaults are set for a US GAAP company that owns wireless network and tower-site hardware. Change every value that differs from your capitalization policy, then rename the policy profile so outputs show it was customized.
3. **Map the tools to your systems.** The skill expects read-only tools for the asset register, balances, general-ledger totals, capital plan and FX rates. Wire them to your fixed-asset system, such as SAP, Oracle or Dynamics 365.
4. **Agree the worked examples.** Have finance recalculate the examples by hand or in a spreadsheet and confirm they match how the company does it. Those examples become regression tests.
5. **Name an owner.** Someone in finance should own the skill's policy section and approve changes, the same way they own the accounting policy it reflects.

The standards behind the rules, such as [IAS 16](https://www.ifrs.org/issued-standards/list-of-standards/ias-16-property-plant-and-equipment/) for IFRS reporters or ASC 360 under US GAAP, leave room for judgment. The skill doesn't make that judgment for you. It makes sure the judgment your company already made is applied the same way every time.

## How do you test a financial AI agent's calculations?

Keep the tests outside the instructions. The skill's worked examples are the expected results, and a separate evaluator agent runs them against the depreciation agent's outputs whenever the rules or the policy table change. That is the same design-review idea I wrote about in [Using multiple AI models as reviewers](/insights/multiple-ai-models-as-reviewers/): the agent that does the work shouldn't be the only one checking it.

On this site I used a similar approach for the calculators: outside AI critique, an Excel workbook that recreates the math with live formulas, and automated browser tests. That process is in [Building a website with Claude](/insights/building-a-website-with-claude/#how-was-the-calculator-math-verified).

## Which other business functions should be their own AI skills?

Any calculation where the company has a policy, an owner and an audit trail. Good candidates are lease accounting, revenue recognition, cost allocations, currency translation, capitalization decisions, commission calculations and anything that feeds a forecast leadership signs off on. A useful test: if finance would want to approve a spreadsheet that does this, they should approve the agent instructions that do it too.

This pattern becomes more important as AI agents move beyond answering questions and start producing numbers people use to make decisions. Specialized skills aren't necessarily about making the AI smarter. They're about making important business logic intentional, reviewable, testable and agreed upon by the people responsible for it. If you are estimating whether a financial agent like this is worth building, the [AI Agent ROI Calculator](/tools/ai-agent-roi-calculator/) and the [AI Project Cost Calculator](/tools/ai-project-cost-calculator/) can help size it.

## Where can you download the free depreciation skill?

[Download the depreciation agent skill (PDF)](/depreciation-agent-skill.pdf). It is free to use and adapt. It is written for book depreciation used in planning, forecasting and management analysis, not for tax depreciation, lease right-of-use amortization or intangible amortization, and it never creates journal entries. Treat it as a draft for your finance team to review, not as accounting advice.

That's probably the biggest takeaway for me. Don't just ask whether the agent can calculate something correctly. Make sure the people who understand the process can look at how you've told the agent to do it and say, "Yes, that's how we do it."

## Frequently asked questions

### Can AI calculate depreciation accurately?

A capable model can apply depreciation formulas correctly, but the right answer depends on company policy: method, proration, residual value, asset lives, rounding and data sources. Accuracy for a specific company comes from writing those rules down in the agent's instructions and having finance confirm them.

### Why make depreciation a separate AI skill instead of part of a financial agent?

A separate skill puts all the depreciation rules in one place that finance can read, approve, test and change without touching the rest of the agent. The larger agent still reasons across forecasting and projects, but one defined capability is responsible for getting depreciation right.

### What should be in AI agent instructions for depreciation?

Exact terminology, source precedence for each data field, ordered calculation rules, proration and date rules, rounding and true-up, edge cases such as impairments and disposals, validation and tie-out checks, guardrails on labeling and journal entries, and a policy configuration the company replaces with its own values.

### Who should review a financial AI agent's instructions?

The finance and accounting people who will use or rely on its numbers, with one named owner for the policy section. They should confirm the methods, conventions, asset lives and thresholds, and recalculate the worked examples to confirm they match how the company does it.

### Is the free depreciation skill ready to use as is?

No. It is a starting point. Its defaults reflect a US GAAP company with wireless network and tower-site hardware, and it marks 15 policy areas that need your company's decision before use. It covers book depreciation only, not tax depreciation or lease and intangible amortization.

### Should an AI agent create journal entries for depreciation?

Not in this skill. It reports figures with a source label and directs requests for accounting entries to the fixed-asset accounting contact. Estimates from an agent should not be presented as bookable entries.

### How do you test an AI agent that produces financial numbers?

Write worked examples with expected results that finance has confirmed, and run them as regression tests in a separate evaluator agent whenever the rules or policy settings change. Also compare modeled figures with closed ledger periods within an agreed tolerance.
