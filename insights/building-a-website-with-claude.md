---
title: Building a website with Claude: every tool, what it costs, and the setup decisions
slug: building-a-website-with-claude
topic: Building with AI
order: 1
tldr: I built applied-ai-center.com with Claude, which wrote the pages, calculator logic, tests and automation while I made the decisions and checked each step, often with screenshots. It costs about $30 a month to run: a $20 Claude Pro subscription, a Microsoft 365 Business Basic license ($7 to $8.40 a month) needed to set up Azure, an $11.17-a-year domain and about 10 cents of API usage per change. Hosting, SSL, source control, automation and analytics all run on free tiers.
description: How applied-ai-center.com was built with Claude: every tool and its current price, the hosting, domain and DNS setup decisions, and how each step was checked.
dateModified: 2026-12-05
---

## What tools does it take to build a website with Claude?

This site has two calculators, the [AI Agent ROI Calculator](/) and the [AI Project Cost Calculator](/project.html), plus this Insights section. Claude wrote nearly all of it: the HTML, CSS and JavaScript, the calculator math, the test scripts, the weekly price-check automation, the structured data for search engines and most of the written copy. My part was deciding what to build, reviewing every result, and doing the steps that needed my own accounts, such as buying the domain and clicking through the Azure and Cloudflare screens.

Around Claude sits a small set of tools, each picked because it is free or close to it. GitHub holds the code and runs scheduled jobs. Azure Static Web Apps hosts the site and issues the SSL certificate. Cloudflare Registrar sells the domain at cost and hosts its DNS. Umami counts visits without cookies. A Microsoft 365 Business Basic license is the one fixed cost besides Claude itself; it is there only to provide the business Microsoft account I used to set up the Azure Static Web App. Two free, open-source pieces fill gaps: Playwright for testing the calculator math in a real browser, and LiteLLM's public model price list as a second source when checking AI model prices.

## How much does it cost to build and run a website with Claude?

The biggest monthly cost is the Claude subscription. Everything that serves the site to visitors is on a free tier, and the domain works out to under a dollar a month. Prices below are US list prices as checked for this post; follow each link for the current figure.

| Tool | What it does here | Plan | Cost |
|---|---|---|---|
| [Claude](https://claude.com/pricing) | Writes and changes the code, content and tests, in Claude Code project threads | Pro | $20 a month, or $17 a month billed annually |
| [Claude API](https://claude.com/pricing#api) | Reads vendor pricing pages in the weekly price check | Pay as you go | About $1 so far across the first 10 pull requests, roughly 10 cents each |
| [Microsoft 365 Business Basic](https://www.microsoft.com/en-us/microsoft-365/business/microsoft-365-plans-and-pricing) | The business Microsoft account used to set up Azure Static Web Apps | 1 user | $7.00 a month on an annual plan paid yearly, $7.35 on an annual plan paid monthly, $8.40 month to month |
| [Azure Static Web Apps](https://azure.microsoft.com/en-us/pricing/details/app-service/static/) | Hosting, free SSL, preview sites for each change | Free | $0 |
| [GitHub](https://github.com/pricing) | Public code repository, scheduled jobs (GitHub Actions) | Free | $0 |
| [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) | The .com domain, WHOIS privacy and DNS | At-cost registration, free DNS | $11.17 a year (about $0.93 a month) |
| [Umami Cloud](https://umami.is/pricing) | Cookieless visitor analytics | Hobby | $0 (up to 100,000 events a month, one site, six months of data) |
| [Playwright](https://playwright.dev/) and the [LiteLLM price list](https://github.com/BerriAI/litellm) | Calculator tests and a second source for model prices | Open source | $0 |

Added up, that is about $30 a month: $20 for Claude Pro, $7 to $8.40 for Microsoft 365, under $1 for the domain, and API usage that has come to about $1 so far. Claude Pro was enough for this whole project. Claude Max, at $100 a month, gives more usage for people who hit Pro's limits during long build sessions.

The Microsoft 365 figure needs one note. Business Basic was $6 a user per month until Microsoft raised it to $7 on July 1, 2026. Existing subscriptions move to the new price at renewal. The $7 price is for an annual commitment paid up front; paying that same annual commitment monthly adds 5% ($7.35), and a true month-to-month subscription with no annual commitment adds 20% ($8.40). The API figure is what I have actually been billed: about $1 across the first ten pull requests, including some large ones, or roughly 10 cents each.

## How did Claude actually build the site?

Each piece of work ran as its own Claude Code thread inside one project: the first calculator, the model benchmark chart, the project cost calculator, the move to a custom domain, the FAQ sections, and this post. I described what I wanted in plain language, Claude asked questions where the request was unclear, and then it built the change and opened a pull request on GitHub. Every pull request gets its own temporary preview site from Azure, so I could click through a change before it went live.

For anything visual or new, I asked to see a mockup first and approved it before Claude opened a pull request. Once a direction was agreed, I set a standing rule: when a pull request's build and tests pass, Claude merges it without waiting for me and tells me what changed. That works for this site because it is low risk and any change can be reverted in a minute. For a site handling payments or customer data I would keep a person approving every merge.

The decisions stayed mine. Early on I narrowed the scope to custom AI agents rather than company-wide AI seat licenses. I set the labels people see, chose which defaults were realistic, and decided that model recommendations should ignore vendor tier labels and pick the most capable model at the lowest cost from benchmark and price data.

## How are the AI model prices on the calculator kept current?

A GitHub Actions job runs every Monday at 9 AM Eastern. It downloads each vendor's public pricing page, and Claude reads the page and reports the list prices it finds, with a short quote from the page as evidence. A changed price is only accepted if the quoted text contains the new number, so the model cannot quote one figure and report another. LiteLLM's public price list acts as a second source for prices the page check cannot read.

Nothing doubtful is changed automatically. A clean run with no surprises updates the price file and redeploys the site. A large change, a missing quote, an unreadable page or a disagreement between the two sources opens a pull request for a person to review instead. The calculator shows the date of the last check and links to every vendor pricing page it uses.

## Why host on Azure Static Web Apps?

The site is static: plain HTML, CSS and JavaScript, with the calculations running in the visitor's browser. That fits Azure Static Web Apps' free plan, which includes a free SSL certificate, two custom domains, 100 GB of bandwidth a month and a preview site for each pull request. GitHub's free plan pairs well with it, because GitHub Actions minutes are free for public repositories and Azure deploys straight from the repository.

The free plan has a hard ceiling instead of overage charges: past the bandwidth quota, the site stops being served rather than running up a bill. For a portfolio site that trade-off is fine. Making the repository public was also a deliberate choice, since it lets anyone check the calculator's method and price sources.

## How was the custom domain set up?

I bought applied-ai-center.com through Cloudflare Registrar, which charges the registry's wholesale price with no markup and includes WHOIS privacy free. My first question during checkout was whether I had to give my name and address. I did: ICANN requires accurate registrant contact details for every domain, and a domain can be suspended if they are wrong. Cloudflare redacts them from public WHOIS automatically, and Azure never sees them. New domains still attract some spam, because scrapers watch new registrations, but much less than with unredacted records.

The DNS setup ended up as three records in Cloudflare: a CNAME for the root domain and a CNAME for www, both pointing at the Azure Static Web Apps host name, and a TXT record that proves to Azure that I own the root domain. The TXT record stays in place permanently, because Azure checks it again when it renews the certificate. Azure validates www with its CNAME, but it validates a root domain with a TXT record. Cloudflare allows a CNAME on the root domain, which avoids the usual workaround of pointing an A record at a fixed IP address.

All three records are set to "DNS only" (the grey cloud), not proxied through Cloudflare. If Cloudflare's proxy is on, Azure sees Cloudflare's addresses instead of its own, so domain validation and the free certificate fail. Little is lost by leaving it off, because Azure Static Web Apps already provides a CDN, HTTPS and basic DDoS protection.

I made the root domain the default address. Azure then redirects www and the original azurestaticapps.net address to it with a permanent (301) redirect, keeping the page path and any share link, so no extra redirect rules were needed.

## How were the setup steps checked along the way?

I sent Claude a screenshot at almost every step in the Azure and Cloudflare dashboards and asked whether it was right before moving on. That caught several things a written guide would not have.

The first was a wrong turn in Azure. Adding a custom domain offers "Custom domain on Azure DNS" and "Custom domain on other DNS", and I had opened the first. That option is for domains whose DNS is hosted in Azure; mine is on Cloudflare, so the correct choice was "other DNS". The next screenshot showed a validation error on www. Azure checks for the CNAME record at the moment you click Add, so the record has to exist in Cloudflare first, and a proxied record causes the same error.

The second was a mistake by Claude. While I was adding the TXT record, Cloudflare's form showed a line reading "0 records created", and Claude read the screenshot as meaning the record already existed and told me to cancel. I pushed back, because I had not created one yet. Claude corrected itself: that line is only Cloudflare's preview of the record you are about to save. It is a small example of why checking each step matters, and why a confident answer from an AI is not the same as a correct one.

Other screenshots settled smaller questions. Cloudflare shows a warning when you save a record as DNS only; that warning is expected here and can be ignored. TTL stays on Auto and the comment field can stay blank. An Azure recommendation panel kept suggesting I add the CNAME after I already had; it clears once Azure rechecks. A final screenshot of all three records confirmed the setup before validation finished.

Later I checked Cloudflare's AI Crawl Control page, which showed every AI crawler as allowed but with zero visits. That is expected with DNS-only records: visitors go straight to Azure, so Cloudflare never sees the traffic. Its proxy-only features, such as Markdown for Agents, were left off for the same reason.

## How was the calculator math verified?

AI-written code needs checking like any other code, and calculator math more than most. I ran the ROI calculator past a separate AI agent for an outside critique, in several rounds. For each round, Claude checked every item against the live code before anything was built and sorted them into real bugs, items that were already handled and items that only needed clearer wording. I decided which to build. Some findings were real, such as value being counted for the wrong share of actions; others had already been fixed.

I also had Claude build an Excel workbook that recreates both calculators with live formulas, so I could run the numbers myself and compare them with the site. A Playwright test script loads the real page in a browser and checks a set of known scenarios. The calculators are still planning tools rather than finance-grade models, and the pages say so.

## How is the site set up for search engines and AI answers?

The aim is to be found and cited by AI assistants as well as by search engines, which is often called answer engine optimization (AEO). The robots.txt file allows every crawler, including AI ones. A sitemap lists every page, and an llms.txt file gives AI tools a plain-text summary of the site with links. Each page carries structured data (JSON-LD) describing what it is, and the FAQ sections use FAQPage markup. The FAQ answers are written to stand on their own and are shown open rather than collapsed, because some text extractors skip collapsed content.

Insights posts follow the same pattern. Each one opens with a short answer, uses question-style headings and ends with a FAQ. They are written in Markdown, and a small build script turns them into pages and updates the sitemap and llms.txt.

## What would I tell someone starting the same way?

Start with the free tiers and add paid services only when something forces it; this whole site runs on one $20 subscription and one license. Ask the AI to show you a mockup or preview before it changes anything you care about. Send screenshots when you are working in an unfamiliar dashboard, and push back when an answer does not match what you see. Have the math checked by something other than the tool that wrote it. And keep a short written record of decisions, such as why the DNS records are not proxied, because you will not remember the reason in six months.

## Frequently asked questions

### Can Claude build a complete website?

Yes, for a site like this one. Claude wrote the pages, calculator logic, tests, automation and structured data. A person still has to make the decisions, review the results, and complete the steps that need their own accounts, such as buying a domain and approving cloud settings.

### How much does it cost to run a website built with Claude?

This site costs about $30 a month: Claude Pro at $20 a month, Microsoft 365 Business Basic at $7 to $8.40 a month (needed only to set up Azure), an $11.17-a-year domain, and about 10 cents of Claude API usage per change. Hosting, SSL, GitHub and analytics are free.

### How much is Microsoft 365 Business Basic on monthly billing?

It is $8.40 a user per month on a month-to-month subscription with no annual commitment. With an annual commitment it is $7.00 a month if paid yearly, or $7.35 if paid monthly. The price was $6 until July 1, 2026, and existing subscriptions move to $7 at renewal.

### Is Azure Static Web Apps free for a custom domain with SSL?

Yes. The free plan includes two custom domains, a free SSL certificate for each, 100 GB of bandwidth a month and preview sites for pull requests. If the site goes over the bandwidth quota, it stops being served instead of charging overage.

### Should Cloudflare's proxy be on when the site is hosted on Azure Static Web Apps?

No, not during setup and usually not at all. Set the records to DNS only (grey cloud). With the proxy on, Azure sees Cloudflare's addresses, so domain validation and the free SSL certificate fail. Azure Static Web Apps already provides a CDN and HTTPS.

### Do I have to give my personal details to register a domain?

Yes. ICANN requires accurate registrant contact details for every domain, and inaccurate details can get a domain suspended. Cloudflare Registrar hides them from public WHOIS for free, so they are not published.

### Do you need to know how to code to build a site with Claude?

Not to write the code, but you need to judge the results. It helps to understand the basics of how a site is hosted, what DNS records do, and how a pull request and a preview site work, so you can tell when something is wrong and ask the right follow-up question.

### How do you know the AI-built calculators are accurate?

They were checked in three ways: several rounds of outside AI critique with each item verified against the code, an Excel workbook that recreates the math with live formulas, and automated browser tests of known scenarios. They are planning estimates, not finance-grade figures.
