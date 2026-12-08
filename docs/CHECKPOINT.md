# ACX Agent checkpoint

Updated 2026-11-17. Keep this short: objective, decisions, what is live, what is in progress, next action.

## Live (branch claude/brave-mccarthy-rp1440, auto deployed by Cloudflare on push)
- Site: https://acxagent.kgosimosupi305.workers.dev
- Extension 0.3.2 (zip from GitHub or sent in chat): photo reading, blue theme, WhatsApp "signed out" fix, Show button per channel in the popup.
- Server: proper writing (capitals, commas, apostrophes), sales playbook and Sales screen, self healing and monitoring, Health "Share with Claude" 24 hour report link (/api/support/report/<token>, no customer text).

## Owner decisions
- Replies as fast as possible (not "within 2 minutes"): no artificial delay, no letter by letter typing, short quiet window (about 4 s) so split messages get one reply. Keep platform gaps on TikTok.
- AI split (2026-11-18): Claude does every reply, photos, discount checks and polishing, on "Haiku with Sonnet for the chats that matter" (the default; plain Haiku, Sonnet and Opus stay selectable). Cloudflare Workers AI (free) does voice notes, TikTok comments later, and customer replies from 22:00 UTC while the free allowance lasts (Claude keeps the code check, polishing and the key test, and takes over for 5 min when Workers AI fails or is slow there), and steps in when Claude runs out of credit. Google AI Studio does videos and sponsors later.
- Rollback safe: the brain row keeps a real model id (`claude-haiku-5-5` for the mix, with `mix: true`), so rolling back to a Worker from before the AI split sends Haiku and works. If that older Worker saves the brain settings it drops `mix`, and after rolling forward again the owner has plain Haiku: pick the mix again on Connections.
- Recovery message is only ever approved by the owner; its preview shows the exact sent text.
- Outreach to creators starts slow (about 15 a day, 10:00 to 20:00, spaced) because TikTok can restrict accounts for bulk DMs.

## In progress
1. Speed upgrade: builder B (server) and builder A (extension, lanes registry, 0.4.0) in separate worktrees, contract in the session scratchpad (speed-contract.md). Then merge, run tsc, vitest, e2e, push, send zip.
2. WhatsApp Web selector audit (additive fallbacks in extension/selectors/whatsapp.json). Served by the server, so it reaches laptops without reinstall.
3. Research for: TikTok comments tab, TikTok creator outreach tab, people panel and laptop failover, Live tab dots.
4. Split discount requests (inside builder B).

## Open problems on the owner's laptop (from the popup screenshot)
- WhatsApp shows Working but no replies: waiting for the owner's Health report link to confirm the cause.
- Gmail tab signed into a different account (adscaledd@...), not acxebikes@gmail.com.
- TikTok tab ended up on /business-suite/: may be TikTok's Professional inbox. Unconfirmed.

## Next action
Merge A and B when both report, run all checks, push, send extension 0.4.0 zip. Then design and build the people panel, tab dots and the two TikTok lanes on top of the lanes registry.

## 2026-12-04

- Hand reply fix: when the owner replies by hand the chat is theirs for the takeover time and nothing is answered from the stored chat when it ends (`src/pipeline/inbound.ts`, OWNER_PAUSES). Cause of the double replies: WhatsApp never re-reads a chat whose last message is ours, so the owner's later reply was unseen. The agent is back at the customer's next message after the pause, or on hand back from the dashboard.
- Owner rules v13: no free products (sponsorship instead), follow backs, ACX27 (£30 off, checked in Shopify) and when to give it, PayPal, warehouse address private, hub threads, hardware facts.
- Open with the owner: Ireland and Northern Ireland delivery time (rules say 2 to 3 weeks, the new notes say 40 to 70 days), old website refunds (agent does not send customers to their bank), a better hand reply fix in the next zip (look at the chat before sending).
- Cost cut (owner asked): Claude no longer gets the whole knowledge base (about 300 KB) on every reply. It gets the pinned core cached (owner rules, playbook, store facts) plus the 24 best excerpts and the product picker (`CLAUDE_TOP_CHUNKS` in `src/brain/decide.ts`). Reason: the full prompt sat on Haiku's 100,000 token price step (5 times the rate above it) and every cache write was three times as big. The saving is an estimate: real numbers are in `llm_usage`, which needs the owner's Health report link.
- Small questions never open an Urgent item (owner asked): a missing fact, a part question or a discount push is answered with what the knowledge covers plus one honest line (`SOFT_LINE`, `SOFT_CATEGORIES`, `promisesFollowUp` in `src/brain/rules.ts`), and the question goes on Teach me (`noteGap` in `src/kb/gaps.ts`, soft path in `src/pipeline/inbound.ts`). A reply that promises a check still opens an Urgent item. Urgent stays for refunds, chargebacks, order problems, complaints, faults, safety, legal and "I want a person".
- Owner rules v14: Christmas sale (site prices are the sale prices, around £45 off, ACX27 another £30 so around £75), small questions rule.
- Open with the owner: does "double text" mean two messages or one, should the agent say it is an AI up front or only when asked, may it offer ACX27 to everyone during the sale.
- Known: two `chooseProvider` tests in `test/unit/brain.test.ts` fail between 22:00 and 24:00 UK time (they do not pin the clock for the last 2 hours rule). Not a product bug.

## 2026-12-05

- Owner rules v15 (the owner's list of nine): UK stock (2000W and 3000W on 27.5 or 29) is free standard in 3 to 5 days, DPD, Track Your Order; express upgrade is a £60 product; custom orders for paid upgrades go to the team; weekdays only for fixes and order problems, weekend orders process from Tuesday; own hydraulic brakes plus a brake sensor cable is fine; Down Hill Forks dropout 135mm.
- ACX27 is now the Christmas sale code: an extra £30 off kits and bundles, given to anyone who asks about the sale, a discount or the price (the owner's point 4 replaced the "only if they cannot afford it" rule). `promisesLiveCode` lets ACX27 through.
- Four specs keep the warehouse line and still open an Urgent item (the owner's point 6): throttle pin wiring, 3000W controller plug, brake sensor 2 or 3 pin Julet, regen braking.
- Open with the owner: Ireland standard delivery time (his list said "was 2 to 3 weeks" with no new number, the rule still says 2 to 3 weeks); ACX27 in Shopify works on every product with no minimum spend; Down Hill Forks 135mm dropout looks unusual for a fork.
- Owner rules v16 (the owner's second list): no freewheel on the motor wheel (screw on, up to 7 speed, not a fault), fitting help on WhatsApp, brake cut off is 3 pin Julet (no longer an unknown spec), Pedal Colt Large takes the 72V 30Ah, label created but not scanned, wrong item or size (never a return address), discounts are for kits, bundles and batteries only.
- Order lookup (`src/shopify/orders.ts`): also by the order number the customer types (`orderNumberIn`), shipping country in the note, DPD link for a UK parcel with no courier link, label not scanned rule, UK stock window 3 to 5 days. Still read only. It only works once the owner saves the Shopify connection on the Connections screen (needs read_orders, read_all_orders, read_customers).
- Shopify: ACX27 limited to the Bundles, Kits and Batteries collections on 2026-12-05 (was all products). Still on all products: ACX26, ZKW20YH, ACXDAN.RIDES, ACXTESTCREATOR. Waiting for the owner's yes to limit those.
- The product pages on the site still say UK stock arrives in about 3 working days. The owner says 3 to 5 days.
- TikTok comments tab and creator outreach tab built (the two things the owner had on hold). Both are OFF until the owner switches them on (More, then TikTok comments or Creator outreach). Extension 0.7.0 is needed on the laptops. Neither was tried on the real TikTok: every selector is from TikTok's page code, and the first real run will send diagnostics to fix them (`extension/selectors/tiktok.json` sections `comments` and `outreach`, or `PUT /api/selectors`).
- Rules of the two tabs: comments answers only real questions, at most 15% of comments in 24 hours, 6 an hour, 40 a day, 150 letters, no links, no numbers that are not in the knowledge, a TikTok warning rests it 24 hours. Outreach: 5 a day (up to 15), 10:00 to 20:00 UK, 3 an hour at most, one message per creator ever, stops on any warning until Resume. Both run on the laptop that answers the TikTok inbox only, and the master switch stops both.
- Knowledge: the two last "about 3 working days" lines now say 3 to 5 days (owner rules v17, playbook v8).
- A list of 42 questions the agent cannot answer was sent to the owner on 2026-12-05 (from about 25 real customer emails and the knowledge files). Waiting for his answers to teach them. Two email replies need his word: "1500W sold out, restock around 16 days" and "the 1500W bundle includes a frame bag".
- Owner answered 10 of the 42 questions (2, 3, 5, 9, 17, 18, 22, 36, 39, 41), now in owner rules v18 and playbook v9: hardtails only (no full suspension, carbon, thru axle or Boost), no front wheel kit, no motor on its own, only the 72V pack size is known, every bundle has a frame bag in the box (the £45 bag is the one sold on its own), no phone number (WhatsApp, replies in minutes in the day), other currencies shown at checkout. The 1500W is sold out from 2026-12-05 with a restock around 2026-12-21: that rule switches itself off after that date, ask the owner then. The other 32 questions are still open.
- Owner "update 2" (2026-12-05) is in owner rules v19 and playbook v10: battery size by frame inches (14.5 to 16 inch 20Ah, 17 to 18 inch 25Ah, 19 inch and up or stealth 30Ah), road legal answer (depends on your country, no legal advice, point to the 250W), express upgrade only after two or more chases and only when the Order lookup note says standard shipping (src/shopify/orders.ts now writes that into the note), every return, refund and old price request goes to the team with no word on postage or deductions, business messages (service pitch: no thanks, product listing: team, the rest: ignore), no phone number, Halloween Rider Pack gone. Playbook cleaned: no more "send to Adrian" or "check with the warehouse" for small questions, order answers follow the Order lookup rule, discount answer gives ACX27.
- Owner's three answers (2026-12-05, owner rules v20, playbook v11): a 700C rim brake bike is the one exception to the disc brake rule (made to order wheel, about 2 weeks, photo first, the owner gives the final yes). "The team replies within minutes", never claim to be a person. Wholesale, bulk and reseller asks always go to the owner, no trade price quoted.
- Extension 0.7.1: the outreach tab rests on its own page (extension/outreach-rest.html) that says it is working, not on about:blank, which the owner took for broken. An old blank resting tab is still found and reused. Comments opened fine on the first real run (2026-12-05). Outreach opened its tab, whether the real TikTok search found creators is not confirmed yet.
- Bug check of the five tabs (2026-12-06), extension 0.7.2, selector pack 8. Fixed: the inbox lane can no longer pick up a logged out comments tab on /login (sw.js findTab skips the comments tab id). Added: outreach search also reads any /@handle/video/ link on the page (pack key outreach.search.any_link), so a changed results layout still finds creators. Checked against the real TikTok from a cloud browser, logged out: the profile page matches the vet step exactly (#__UNIVERSAL_DATA_FOR_REHYDRATION__, webapp.user-detail, statusCode, user.id, stats, privateAccount, secret, ttSeller, isOrganization, data-e2e message-button). The search page shows a login wall when logged out, so its result selectors are still unconfirmed. Known small gap left: if Chrome closes in the few seconds an outreach step is on a TikTok page, that pinned tab is left behind after the restart and a new one is made.
- TikTok "This message type isn't supported" lines: the model was only told not to escalate them. Now code enforces it (neverUrgentForUnseeable in src/brain/decide.ts): an English chat with nothing to see and nothing asked gets one friendly line and never an Urgent item. All 877 server tests and all 8 end to end tests pass on extension 0.7.2.

## Ask the agent, TikTok card, order phone match (6 Dec 2026)
* New screen `#/ask` (second in the menu): the owner's own chat with the agent. `POST /api/ask` (`src/routes/ask.ts`). Pictures and up to 4 video frames go as images. Voice typing uses the browser's speech recognition (Chrome). It makes a discount code only when the owner's own message names the code (`codeAskedFor`).
* TikTok comments left the menu. The TikTok card on Live now says "TikTok messages" and has a "TikTok comments" line that opens `#/comments`. Overview field `tt_comments`.
* Order lookup also matches the phone in the delivery address.
* Not checked: the chat with a real AI key, voice typing on the owner's laptop, real video files.

## Second batch of 6 Dec (done)
* Ask the agent saves facts ("learn this", or any shop fact the owner types) to Knowledge with `addLearnedFact`, only with figures the owner typed. "make X a discount code" with no amount uses the standard £20 off kits, bundles and batteries.
* Urgent card: headline is the one urgent thing (`question`), then Why, then only the customer's latest message, then "Suggested reply" (`escalate.suggested`, new field in the brain's JSON). The edit button typed into the hidden note box before: fixed.
* Polish makes a blunt owner answer kind ("tell them we dont give free kits").
* Order notes: label not scanned and stuck tracking now give the tracking number and stay with the agent, unless the customer already has it and chases again.
* Recovery: send hour editable on the Recovery screen. WhatsApp first. Email (Gmail new email) only for a checkout with no usable phone, or when WhatsApp says the number is not on WhatsApp. Never both.
* `src/shopify/shipped.ts`: every 30 minutes, orders that got a tracking number get "your order has shipped" on WhatsApp, else Gmail. First run only marks the start. Not tried against real Shopify.
* Weekly report: `#/report`, `GET /api/reports/weekly?week=`, finished weeks kept in settings state `weekly:<monday>`.
* Knowledge v21 and playbook v12: Ireland, Albania and others, Shop Pay 4 / Klarna 3 / no Clearpay, spare 72V to the owner, the supplier list "confirming with the warehouse".
* Not built: follow up on quiet buyers (owner said no). Fitting help pack waits for the owner's video and manual links.
* Thank you message: each new order gets one thank you from `shippedTick` (`thanks:<order>`), WhatsApp first, else Gmail. Not tried against real Shopify.
* 7 Dec: supplier answers taught (owner rules v22, playbook v13). Open with the owner: what answer 6 "Not supported" was for, and the range table against the supplier's 2 to 2.5 km per Ah.
* 7 Dec: outreach runs day and night, rests when the day's messages are sent (`done_today`), tab stays open and reopens within a minute (extension 0.7.3). Urgent cards parked by code now use the brain's note as the headline, with a "What is urgent" label.
* 7 Dec (later): refund guard in code (`asksMoneyBack` in `src/brain/rules.ts`, used in `src/pipeline/inbound.ts`): a refund demand, chargeback, dispute or legal threat sends nothing and goes to the top of Urgent. Owner rules v23, playbook v14.
* Outreach only messages ebike riders (`creatorMisfit`): never a Surron, Talaria, dirt bike, scooter, shop or company. The send step may start again after a page reload until it starts typing (op `typing`), and a chat with no message box is skipped, three in a row stops outreach. Extension 0.7.4. The support report now has `outreach` (state and last 25 creators with reasons).
* Still unknown: why the message step fails on real TikTok. Read the reasons on the Creator outreach screen or a support link (Health screen) after the owner runs 0.7.4.
* Ask the agent voice typing: removed words never come back, Send drops what is still being heard, `POST /api/ask/tidy` fixes misheard words when the mic goes off.
* 7 Dec (owner screenshot): the outreach chat opened on `/business-suite/messages?...u=` (ACX is a TikTok business account), so the step was never given to the page and nothing was typed. Extension 0.7.6: on Business Suite the lane reopens the chat as `/messages?allow_label=true&lang=en&scene=business&u=<uid>` and remembers it (`outreach_business` in local storage). If TikTok still moves it, outreach stops with "TikTok keeps opening Business Suite". Not yet confirmed on real TikTok that the business form keeps `u=`.
* 7 Dec (last): the owner messages creators by hand. Creator outreach is off (migration 0022) and gone from the menu and More. The server and extension code stays, unused, so its tests still run. With it off the extension closes the outreach tab by itself.
* 8 Dec: the owner's customer service playbook is taught (owner rules v24): only the points that were new. One message per send: `enqueueStatements` in `src/pipeline/outbox.ts` joins several parts into one. Thank you message uses the owner's wording. Left as they were, waiting for the owner: refunds get no reply (playbook says holding reply), the returns address stays out of knowledge, codes are still made by the agent.
