---
title: Building a website with Claude: every tool, what it costs, and the setup decisions
slug: building-a-website-with-claude
topic: Building with AI
order: 1
tldr: I built applied-ai-center.com with Claude, which wrote the pages, calculator logic, tests and automation while I made the decisions and checked each step. Building it used about $2 of a $20-a-month Claude Pro subscription (prorated for the 3 days it took), and it costs about $10 a month to run: a Microsoft 365 Business Basic license ($7 to $8.40 a month) needed to set up Azure, an $11.17-a-year domain and about 10 cents of API usage per change. Hosting, SSL, source control, automation and analytics all run on free tiers.
description: How applied-ai-center.com was built with about $2 of a Claude Pro subscription and runs for about $10 a month: every tool and its price, with links to each pricing page, plus the hosting, domain and DNS setup decisions.
dateModified: 2026-12-26
timeSpent: About 8 hours of hands-on time over 3 days, for two calculators, the custom domain and search setup
timeBasis: estimate
platforms: Azure, Claude Code
techStack: Claude Code (Claude Pro), Claude API, GitHub, GitHub Actions, Azure Static Web Apps, Cloudflare Registrar, Cloudflare DNS, Umami Cloud, Playwright, Python build scripts
runningCost: About $10 a month, mostly the Microsoft 365 license; hosting is $0. Building it used about $2 of Claude Pro (3 days of a $20 month)
skillLevel: Beginner: you make the decisions and follow dashboard steps, Claude writes the code
takeawayPrompt: Build me a static website for [your purpose] that I can host free on Azure Static Web Apps, with the code in a new GitHub repository and a preview site for every pull request. Ask me your questions first, then show me a mockup and wait for my approval before you build anything visual. Keep it plain HTML, CSS and JavaScript with no framework, run any calculations in the browser, and add automated tests for anything with math. Add cookieless analytics, a sitemap, robots.txt, llms.txt and schema.org structured data so search engines and AI assistants can find and cite it. When I connect my custom domain, give me the Azure and Cloudflare steps one at a time and check each screenshot I send before I move on.
---

## What tools does it take to build a website with Claude?

This site has two calculators, the [AI Agent ROI Calculator](/tools/ai-agent-roi-calculator/) and the [AI Project Cost Calculator](/tools/ai-project-cost-calculator/), plus this Insights section and [working AI agent examples](/#examples), which have their own write-ups. [Claude](https://claude.com/pricing) wrote nearly all of it: the HTML, CSS and JavaScript, the calculator math, the test scripts, the weekly price-check automation, the structured data for search engines and most of the written copy. My part was deciding what to build, reviewing every result, and doing the steps that needed my own accounts, such as buying the domain and working through the Azure and Cloudflare dashboards.

The site works in four stages. I describe a change and Claude builds it and opens a pull request. GitHub builds and tests it and Azure gives it a preview site, then a merge deploys it. Azure Static Web Apps serves the site to visitors through a Cloudflare domain. Every Monday a scheduled job checks AI model prices and only updates them on its own when nothing looks doubtful. Two later additions have their own write-ups and diagrams: the [secure contact form](/insights/ai-built-secure-contact-form/) and the [public site assistant](/insights/ai-built-public-site-assistant-agent/).

![applied-ai-center.com architecture in four stages: build, where I make the decisions and Claude Code writes the code, tests and copy and opens a pull request; code, test and deploy on GitHub, where GitHub Actions runs the build script and Playwright tests, every pull request gets a preview site and a merge to main deploys; host and domain, with the static site on the Azure Static Web Apps free plan and the domain on Cloudflare Registrar with DNS-only records, plus Umami cookieless analytics; and a Monday price check where the Claude API reads vendor pricing pages, quotes its evidence and is cross-checked against LiteLLM before prices update or a pull request opens for review. Bottom bars list the search and AI answer setup, the about $10 a month running cost and the about $2 of Claude Pro used to build it, and an added-later bar for the contact form and site assistant](/insights/building-a-website-with-claude/architecture.png "How applied-ai-center.com is built, hosted and kept current. [Full-size version on GitHub](https://github.com/unowho13/ROICalculator/blob/main/docs/architecture/website-architecture.png).")

Around Claude sits a small set of tools, each picked because it is free or close to it. [GitHub](https://github.com/pricing) holds the code and runs scheduled jobs. [Azure Static Web Apps](https://azure.microsoft.com/en-us/pricing/details/app-service/static/) hosts the site and issues the SSL certificate. [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) sells the domain at cost, and [Cloudflare's free plan](https://www.cloudflare.com/plans/) hosts its DNS. [Umami Cloud](https://umami.is/pricing) counts visits without cookies. A [Microsoft 365 Business Basic](https://www.microsoft.com/en-us/microsoft-365/business/microsoft-365-plans-and-pricing) license provides the business Microsoft account I used to set up Azure. Two free, open-source pieces fill gaps: [Playwright](https://playwright.dev/) tests the calculator math in a real browser, and [LiteLLM's public model price list](https://github.com/BerriAI/litellm) is a second source when checking AI model prices. The weekly price check itself calls Claude through the [Claude API](https://claude.com/pricing#api).

## How much does it cost to build and run a website with Claude?

About $2 of Claude Pro to build it, and about $10 a month to run it. The Claude subscription is counted only for the share of the month the build took: about 8 hours over 3 days, or roughly a tenth of a $20 month, since nearly all of my Claude usage in that time went to this site. This is a rough split, rounded to the nearest dollar. The biggest running cost is the Microsoft 365 license, everything that serves the site to visitors is on a free tier, and the domain works out to under a dollar a month. Prices below are US list prices as checked for this post; follow each link for the current figure.

| Tool | What it does here | Plan | Cost |
|---|---|---|---|
| [Claude](https://claude.com/pricing) | Writes and changes the code, content and tests, in Claude Code project threads | Pro | $20 a month, or $17 a month billed annually; about $2 of it for this build (3 days, prorated) |
| [Claude API](https://claude.com/pricing#api) | Reads vendor pricing pages in the weekly price check and drafts the weekly model update | Pay as you go | About $1 across the first 10 pull requests, roughly 10 cents each, plus an estimated under $1 a week for the weekly model update |
| [Microsoft 365 Business Basic](https://www.microsoft.com/en-us/microsoft-365/business/microsoft-365-plans-and-pricing) | The business Microsoft account used to set up Azure Static Web Apps | 1 user | $7.00 a month on an annual plan paid yearly, $7.35 on an annual plan paid monthly, $8.40 month to month |
| [Azure Static Web Apps](https://azure.microsoft.com/en-us/pricing/details/app-service/static/) | Hosting, free SSL, preview sites for each change | Free | $0 |
| [GitHub](https://github.com/pricing) | Public code repository and scheduled jobs ([GitHub Actions](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions)) | Free | $0 |
| [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) | The .com domain and WHOIS privacy | At cost | $11.17 a year (about $0.93 a month) |
| [Cloudflare DNS](https://www.cloudflare.com/plans/) | DNS records for the domain | Free | $0 |
| [Umami Cloud](https://umami.is/pricing) | Cookieless visitor analytics | Hobby | $0 (up to 100,000 events a month, one site, six months of data) |
| [Playwright](https://playwright.dev/) and the [LiteLLM price list](https://github.com/BerriAI/litellm) | Calculator tests and a second source for model prices | Open source | $0 |

Added up: about $2 of Claude Pro for the build, then each month $7 to $8.40 for Microsoft 365, under $1 for the domain, and API usage that came to about $1 for the first ten pull requests. The weekly [What's New in AI Models](/insights/whats-new-in-ai-models/) update, added later, is estimated at under $1 a week more. Claude Pro was enough for this whole project. [Claude Max](https://claude.com/pricing), at $100 a month, gives more usage for people who hit Pro's limits during long build sessions.

The Microsoft 365 figure needs one note. Business Basic was $6 a user per month until Microsoft raised it to $7 on July 1, 2026, and existing subscriptions move to the new price at renewal. The $7 price is for an annual commitment paid up front. Paying that same annual commitment monthly adds 5% ($7.35), and a true month-to-month subscription with no annual commitment adds 20% ($8.40). The month-to-month option costs more but can be cancelled at any time. The API figure is what I have actually been billed, not an estimate: about $1 across the first ten pull requests, including some large ones.

## When would the free tiers stop being enough?

For a small static site, probably not for a long time, but the limits are worth knowing before you start. The [Azure Static Web Apps free plan](https://learn.microsoft.com/en-us/azure/static-web-apps/plans) allows two custom domains, three preview (staging) environments at a time, a 250 MB app size and 100 GB of bandwidth a month, with no uptime SLA. Past the bandwidth quota the site stops being served rather than running up a bill, which suits a portfolio site but not a business-critical one. The Standard plan raises those limits and adds an SLA; check the [pricing page](https://azure.microsoft.com/en-us/pricing/details/app-service/static/) for its current price.

[GitHub Actions](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions) minutes are free for public repositories; a private repository on the free plan gets 2,000 minutes a month. [Umami's Hobby plan](https://umami.is/pricing) covers one website and 100,000 events a month, with the Pro plan at $20 a month beyond that. On the AI side, the Claude subscription is the cost most likely to rise, if you build often enough to hit Pro's usage limits.

## How did Claude actually build the site?

Each piece of work ran as its own Claude Code thread inside one project: the first calculator, the model benchmark chart, the project cost calculator, the move to a custom domain, the FAQ sections, and this post. Later threads added a [secure contact form](/insights/ai-built-secure-contact-form/), which adds about $0 a month to the bill. I described what I wanted in plain language, Claude asked questions where the request was unclear, and then it built the change and opened a pull request on GitHub. Every pull request gets its own temporary preview site from Azure, so I could click through a change before it went live.

For anything visual or new, I asked to see a mockup first and approved it before Claude opened a pull request. Once a direction was agreed, I set a standing rule: when a pull request's build and tests pass, Claude merges it without waiting for me and tells me what changed. That works for this site because it is low risk and any change can be reverted in a minute. Two kinds of change are exceptions: anything that creates paid cloud resources, changes permissions or deploys a backend, such as the contact form, waits for my explicit yes at every merge and deploy, and each new Insights post gets a preview I approve first. For a site handling payments or customer data I would keep a person approving every merge.

The decisions stayed mine. Early on I narrowed the scope to custom AI agents rather than company-wide AI seat licenses. I set the labels people see, chose which defaults were realistic, and decided that model recommendations should ignore vendor tier labels and pick the most capable model at the lowest cost from benchmark and price data.

## How are the AI model prices on the calculator kept current?

A [GitHub Actions](https://docs.github.com/en/actions) job runs every Monday at 9 AM Eastern. It downloads each vendor's public pricing page, and Claude, called through the [Claude API](https://claude.com/pricing#api), reads the page and reports the list prices it finds, with a short quote from the page as evidence. A changed price is only accepted if the quoted text contains the new number, so the model cannot quote one figure and report another. [LiteLLM's public price list](https://github.com/BerriAI/litellm) acts as a second source for prices the page check cannot read, and it also catches new models and models newly offered on another platform, which the vendor pages alone missed.

Nothing doubtful is changed automatically. A clean run with no surprises updates the price file and redeploys the site. A large change, a missing quote, an unreadable page or a disagreement between the two sources opens a pull request for a person to review instead. The calculator shows the date of the last check and links to every vendor pricing page it uses. A summary of each week's changes, including new models and early reviews, is published in [What's New in AI Models](/insights/whats-new-in-ai-models/).

## Why host on Azure Static Web Apps?

The site is static: plain HTML, CSS and JavaScript, with the calculations running in the visitor's browser. That fits the [Azure Static Web Apps](https://azure.microsoft.com/en-us/pricing/details/app-service/static/) free plan, which includes a free SSL certificate, custom domains and a preview site for each pull request, and deploys straight from the GitHub repository. Other static hosts such as GitHub Pages, Cloudflare Pages or Netlify would also work for a site like this; Azure fit because the calculators cover Microsoft's AI platforms and the preview environments come built in.

Making the repository public was a deliberate choice. It keeps GitHub Actions free, and it lets anyone check the calculator's method and price sources.

## How do you connect a custom domain to Azure Static Web Apps with Cloudflare?

I bought applied-ai-center.com through [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/), which charges the registry's wholesale price with no markup and [includes WHOIS privacy free](https://www.cloudflare.com/application-services/products/registrar/buy-com-domains). Registration asks for your name, address and contact details, because ICANN requires accurate registrant information for every domain. Cloudflare redacts it from public WHOIS automatically, and Azure never sees it.

The setup that worked, in order:

1. In the Azure portal, open the Static Web App, go to Custom domains, choose Add, then "Custom domain on other DNS". The "Azure DNS" option is only for domains whose DNS is hosted in Azure.
2. For the root domain (applied-ai-center.com), choose TXT validation and copy the code Azure shows.
3. In Cloudflare DNS, add a TXT record with name `@` and that code. Keep it permanently, because Azure checks it again when it renews the certificate.
4. Add a CNAME record with name `@` pointing to the Static Web App's azurestaticapps.net host name. Cloudflare allows a CNAME on the root domain, so no A record or fixed IP address is needed.
5. Optionally, add a CNAME for `www` to the same host name, then add www in Azure with CNAME validation. Azure checks for the record the moment you click Add, so create it in Cloudflare first.
6. Wait for Azure to show Validated and issue the free certificate, usually within minutes to an hour, then set the root domain as the default.

Two settings matter most. First, every record is set to "DNS only" (the grey cloud), not proxied. With Cloudflare's proxy on, Azure sees Cloudflare's addresses instead of its own, so validation and the certificate fail. Cloudflare shows a warning when you save a DNS-only record, and here it can be ignored. Little is lost, because Azure Static Web Apps already provides a CDN, HTTPS and basic DDoS protection. Second, once the root domain is the default, Azure redirects www and the original azurestaticapps.net address to it with a permanent (301) redirect, keeping the page path, so no extra redirect rules are needed.

One side effect: because traffic goes straight to Azure, Cloudflare never sees it. Cloudflare's AI Crawl Control page shows every AI crawler as allowed but with zero visits, and its proxy-only features stay off. That is expected with DNS-only records.

## How do you check an AI's instructions while setting up cloud services?

Dashboards change often, and an AI's instructions can be out of date or simply wrong. I sent Claude a screenshot at each step in Azure and Cloudflare and asked whether it matched before moving on. That caught a wrong menu choice and a validation error early. It also caught one mistake by Claude, which misread a line in Cloudflare's form as meaning a record already existed. I pushed back because I had not created it yet, and Claude corrected itself. A confident answer from an AI is not the same as a correct one, and a screenshot is the quickest way to check.

## How was the calculator math verified?

AI-written code needs checking like any other code, and calculator math more than most. I ran the ROI calculator past a separate AI agent for an outside critique, in several rounds, because a different model catches things the one that wrote the code misses (more on that approach in [Using multiple AI models as reviewers](/insights/multiple-ai-models-as-reviewers/)). For each round, Claude checked every item against the live code before anything was built and sorted the findings into real bugs, items already handled and items that only needed clearer wording. I decided which to build.

I also had Claude build an Excel workbook that recreates both calculators with live formulas, so I could run the numbers myself and compare them with the site. A [Playwright](https://playwright.dev/) test script loads the real page in a browser and checks a set of known scenarios. The calculators are still planning tools rather than finance-grade models, and the pages say so.

## How is the site set up for search engines and AI answers?

The aim is to be found and cited by AI assistants as well as by search engines, which is often called answer engine optimization (AEO). The robots.txt file allows every crawler, including AI ones. A [sitemap](https://www.sitemaps.org/protocol.html) lists every page, and an [llms.txt](https://llmstxt.org/) file gives AI tools a plain-text summary of the site with links. Each page carries [schema.org](https://schema.org/) structured data (JSON-LD) describing what it is, and the FAQ sections use [FAQPage](https://schema.org/FAQPage) markup. The FAQ answers are written to stand on their own and are shown open rather than collapsed, because some text extractors skip collapsed content.

Insights posts follow the same pattern. Each one opens with a short answer, uses question-style headings, links to its sources and ends with a FAQ. They are written in Markdown, and a small build script turns them into pages and updates the sitemap and llms.txt. Every deploy rebuilds the sitemap, so the sitemap submitted once in [Google Search Console](https://search.google.com/search-console/about) and [Bing Webmaster Tools](https://www.bing.com/webmasters/about) never needs resubmitting. The deploy also sends any new or changed pages to [IndexNow](https://www.indexnow.org/), which tells Bing and other participating search engines right away. Google does not use IndexNow and finds changes through the sitemap.

## What would I tell someone starting the same way?

Start with the free tiers and add paid services only when something forces it; this whole site was built with a few days of one $20 subscription and runs on one license. Ask the AI to show you a mockup or preview before it changes anything you care about. Send screenshots when you are working in an unfamiliar dashboard, and push back when an answer does not match what you see. Have the math checked by something other than the tool that wrote it. Keep a short written record of decisions, such as why the DNS records are not proxied, because you will not remember the reason in six months. And put the code in a repository from day one, so every change can be reviewed, previewed and reverted.

## Frequently asked questions

### Can Claude build a complete website?

Yes, for a site like this one. Claude wrote the pages, calculator logic, tests, automation and structured data. A person still has to make the decisions, review the results, and complete the steps that need their own accounts, such as buying a domain and approving cloud settings.

### How much does it cost to run a website built with Claude?

This site costs about $10 a month to run: Microsoft 365 Business Basic at $7 to $8.40 a month (needed only to set up Azure), an $11.17-a-year domain, and about 10 cents of Claude API usage per change. Hosting, SSL, GitHub and analytics are free. Building it used about $2 of a $20-a-month Claude Pro subscription, prorated for the 3 days it took.

### Is Claude Pro enough to build a website?

It was for this one, which includes two calculators, automated tests and a weekly price-check job. Claude Max, at $100 a month, adds more usage for people who regularly hit Pro's limits during long build sessions.

### How much is Microsoft 365 Business Basic on monthly billing?

It is $8.40 a user per month on a month-to-month subscription with no annual commitment. With an annual commitment it is $7.00 a month if paid yearly, or $7.35 if paid monthly. The price was $6 until July 1, 2026, and existing subscriptions move to $7 at renewal.

### Is Azure Static Web Apps free for a custom domain with SSL?

Yes. The free plan includes two custom domains, a free SSL certificate for each, 100 GB of bandwidth a month and up to three preview environments. If the site goes over the bandwidth quota, it stops being served instead of charging overage.

### Should Cloudflare's proxy be on when the site is hosted on Azure Static Web Apps?

No, not during setup and usually not at all. Set the records to DNS only (grey cloud). With the proxy on, Azure sees Cloudflare's addresses, so domain validation and the free SSL certificate fail. Azure Static Web Apps already provides a CDN and HTTPS.

### Do I have to give my personal details to register a domain?

Yes. ICANN requires accurate registrant contact details for every domain, and inaccurate details can get a domain suspended. Cloudflare Registrar hides them from public WHOIS for free, so they are not published.

### Do you need to know how to code to build a site with Claude?

Not to write the code, but you need to judge the results. It helps to understand the basics of how a site is hosted, what DNS records do, and how a pull request and a preview site work, so you can tell when something is wrong and ask the right follow-up question.

### How do you know the AI-built calculators are accurate?

They were checked in three ways: several rounds of outside AI critique with each item verified against the code, an Excel workbook that recreates the math with live formulas, and automated browser tests of known scenarios. They are planning estimates, not finance-grade figures.
