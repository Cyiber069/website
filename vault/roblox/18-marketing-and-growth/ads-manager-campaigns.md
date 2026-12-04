# Ads Manager Budgets Targeting And ROI

> Run Roblox Home and Search ads as small, measured experiments: pick the right objective and audience, set a hard budget, and keep only campaigns whose bought players come back and pay.

## When to use
- Setting up or scaling a Sponsored Experience campaign (Home and Search) in Ads Manager.
- Choosing objective, audience, targeting and budget for a launch, update or win-back push.
- Calculating whether a campaign paid for itself.

## Rules
1. Read [[Sponsored Ads And Ad Credits]] first for the basics (when to start, eligibility, thumbnails); this page covers budgets, audiences and ROI. Why: the two pages are meant to be used together, not repeated.
2. Know the current format: one campaign in the new Ads Manager flow serves on both Home and Search, with no keyword bidding. Why: Roblox merged Search into the Home campaign in November 2025 and retired the classic keyword flow in January 2026.
3. Supply 16:9 custom thumbnails for Home (up to 10) and keep the default game thumbnail strong, because Search uses a 1:1 image pulled from it. Why: Roblox's November 2025 update lists 16:9 custom for Home and 1:1 from the default thumbnail for Search.
4. Choose the objective by goal: Plays for cheap first traffic, Earnings (limited availability) only for a proven economy, Qualify for Kids and Select only to cross that threshold. Why: these are the documented objectives, and each optimises for a different player.
5. Choose the audience separately: New Players (never played or not in 180+ days), Recent Players (played in the last 30 days, needs 10,000+), or Lapsed Players (30-180 days ago, needs 20,000+). Why: Roblox gates the retention and win-back audiences by size, so a new game can only buy New or All.
6. Use a Lapsed Players campaign only on an update day, pointing at the update in the thumbnail. Why: lapsed players need a reason to return, and Roblox suggests pairing reactivation with update announcements.
7. Compare your cost per play with Roblox's published benchmarks before judging a campaign: in November 2025 these averaged about $0.0073 (maximise plays), $0.011 (reactivate) and $0.0187 (acquire new users). Why: a CPP far above benchmark points at weak creative, narrow targeting or a non-unique game, not at "ads don't work".
8. Start with Ads Manager's suggested daily budget for a 3-7 day test, never less than the 10-credit campaign minimum. Why: Roblox auto-generates a budget suggestion for your size and objective, and the first 24 hours are a "Learning" phase that tells you little.
9. Convert only earned Robux to ad credits, and only what the owner approved. Why: earned Robux converts at a better rate than bought Robux, and conversion is permanent.
10. Know the credit price at the time: at RDC 2025 one ad credit cost 263 Robux (down from 285). Why: ROI maths in Robux needs the real conversion rate, and Roblox changes it.
11. Keep targeting broad unless the game truly fits a narrow group (phone-only controls, one language). Why: Roblox staff advise broader targeting for performance, and genre or gender targeting reaches only players eligible for personalised ads.
12. Read results only after the attribution window has had time: plays and earnings can be credited up to 30 days after the ad and data can lag 48 hours. Why: judging a campaign on day 2 undercounts its revenue.
13. Read the right reporting view: New Users (credited for 30 days after first join), Recent Users (only sessions that start with an ad click), Resurrected 7D and 30D. Why: each view counts differently, and mixing them double-counts or undercounts.
14. Calculate ROAS on 30-day earnings: ad-attributed Robux earnings divided by Robux-equivalent spend. Why: a simulator's spend arrives over days, so same-day ROAS always looks like a loss.
15. Treat ROAS below 1 as acceptable only when it buys retention: bought players whose D7 matches organic still help ranking signals over time. Why: Roblox ranks on retention and play days, but signals are averaged over Recommended for You arrivals, so ad traffic helps only by turning into returning players.
16. Turn off thumbnails one at a time when their CTR or CPP is clearly worse after a few days, and add a new variant in their place. Why: Roblox splits delivery evenly across thumbnails, so each weak one costs a fixed share.
17. Use continuous campaigns (no end date) only for established games with a known good CPP, with auto top-up off unless the owner asks. Why: continuous campaigns spend the daily budget until credits run out, which is how unattended budgets drain.
18. Promote paid-access or 17+ restricted games only knowing their limits: restricted games cannot serve ads to users aged 13-17. Why: Roblox restricts who sees them, which shrinks reach and raises CPP.
19. Keep ad thumbnails within Roblox's art and advertising rules: real gameplay, no fake UI or Robux imagery, no false claims. Why: campaigns are moderated and can be rejected, and accounts can be suspended for violations.
20. Do not buy traffic from bot, "visit boost" or third-party traffic sellers. Why: Roblox checks campaigns for invalid traffic and suspends accounts responsible for fraud, and inauthentic engagement can remove Creator Rewards.

## Checklist
- [ ] Campaign uses the new flow (Home + Search) with 16:9 thumbnails and a strong default thumbnail.
- [ ] Objective and audience match the goal and the audience size gates.
- [ ] Budget is owner-approved, at least the campaign minimum, with a test end date.
- [ ] CPP is compared with Roblox's current benchmarks.
- [ ] ROI uses 30-day attributed earnings and the right reporting view.
- [ ] Bought cohort D1 and D7 are compared with organic.
- [ ] No third-party traffic sellers were used.

## Examples
ROAS worked example (illustrative numbers, rule of thumb maths):

| Line | Value |
| --- | --- |
| Credits spent | 100 |
| Robux equivalent at 263 per credit | 26,300 R$ |
| New users attributed | 3,000 |
| 30-day attributed earnings | 18,000 R$ |
| ROAS (30 day) | 18,000 / 26,300 = 0.68 |
| Bought D7 vs organic D7 | 9% vs 10% |
| Decision | Keep a smaller budget: near-organic retention, rework the weakest thumbnails, re-check ROAS next update |

Update-day plan: a Plays campaign on All or New Players for new traffic, plus a Lapsed Players campaign with a thumbnail of the new world, both starting when the update goes live and ending 3-5 days later.

## Related
- [[Sponsored Ads And Ad Credits]]
- [[Reading Which Channel Brought Players]]
- [[Discovery And Recommendation Signals]]
- [[Thumbnail Personalization And Testing]]
- [[Launch Day Playbook]]
- [[Creator Rewards Subscriptions And Ads]]

## Sources
- https://create.roblox.com/docs/production/promotion/ads-manager — objectives, audiences and size gates, attribution windows and reporting views, ROAS, fraud checks, credits
- https://create.roblox.com/docs/production/promotion/search-ads — Home and Search serving, 16:9 thumbnails, statuses
- https://devforum.roblox.com/t/ads-manager-updates-home-search-combined-new-benchmarks-and-sunsetting-the-classic-flow/4084863 — Home + Search combined, classic flow retired January 2026, November 2025 CPP benchmarks, 10-credit campaign minimum, 1:1 Search image
- https://devforum.roblox.com/t/ads-manager-updates-acquire-new-users-continuous-campaigns-and-more/3862159 — continuous campaigns, suggested budgets, reactivation paired with updates
- https://devforum.roblox.com/t/ads-for-creators-rdc-recap-and-what%E2%80%99s-next/3929106 — 263 Robux per credit, lift study results, CPP under $0.01
- https://devforum.roblox.com/t/advertising-paid-access-restricted-17-experiences/3432252 — paid-access and 17+ ads, no delivery to 13-17
- https://create.roblox.com/docs/get-started/strategies — spend earned Robux, not bought Robux
