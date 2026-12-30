# ACX Agent checkpoint

Updated 2026-12-28. Keep this short: what is live, decisions, next action. Private business facts are not kept here (they are in Jarvis's memory on the laptop).

## Live (branch claude/brave-mccarthy-rp1440, auto deployed by Cloudflare on push)
- Site: https://acxagent.kgosimosupi305.workers.dev, extension 0.7.15. Download: `/acx-agent-extension.zip` (after an extension change: `npm run zip`).
- ACX Details opens a WhatsApp chat on the laptop, reads it and drafts the follow up (owner, 2026-12-26). WhatsApp only.
- Not ordering screen (owner, 2026-12-26): a quiet buyer is asked once, 5 hours later, what is stopping them. The reason, budget and date go on the screen, with yes, no or another amount for a discount. A discount that loses money is never shown.
- Hands free voice in the dashboard ("Hey Jarvis", button on every screen).
- Jarvis laptop app: one line install from `/jarvis/install.sh` (Mac) or `/jarvis/install.ps1` (Windows). Voice locked to the owner, memory as a universe, daily agents, ChatGPT beside Claude, phone alerts.
- Jarvis makes finished videos on the laptop, free and with no questions (owner, 2026-12-26). Tested on Linux with the real model, not yet on a Mac.

## Owner decisions
- The dashboard look (owner, 2026-12-29): the OLD dark look is back (restored from commit `5685e04`). The owner turned down the lime look and the white and light blue look. Do not restyle it again unless asked.
- Mystery shop (2026-12-28): ten made up customers chat with the real brain over several messages and judges score every reply. Tooling is not in the repo. Four rounds: the first averaged 7.5 out of 10, the latest score per customer type averages 8.3. The owner then gave six answers (2026-12-28): the warranty line (only when asked), the burn out line, sine wave and 42A, the battery plug, the charger line and the reply time (24 hours, 7 days a week). They are in the owner rules word for word and a fifth round showed them in use. Still missing: 5000W controller amps, wire gauge, cutoff, the 250W battery size and range, the plug per country. What it changed is in `seed/knowledge/owner-rules.md` (lines marked trainer 2026-12-28) and `src/brain/static-prompt.ts`.
- TikTok creator outreach is gone from the code (it was switched off and had no screen). The `tt_creators` table stays in D1.
- Asking for the order (owner, 2026-12-27): on a buying signal (delivery, paying, stock, what comes with it, sounds good, back another day) the agent answers and asks in the same reply, with the deal in one line the first time. Twice a chat at most, never two replies in a row, never after later or no. Measured old against new on Sonnet with the `c-` chats in `test/train/scenarios.json`.
- Selling (appraisal, 2026-12-24): short replies, one pick, one worry, the order asked for once, then let go. Five steps in `<selling>` of `src/brain/static-prompt.ts`. Never "just checking in" (owner, 2026-11-21): the one message to a quiet buyer asks what is stopping them (owner, 2026-12-26).
- Checkout reminders run every day at 20:00 UK time, 10pm in South Africa in winter (owner, 2026-12-26). They need the message approved on Recovery.
- Urgent rings only for what needs the owner today. Small things sit under Can wait.
- Refunds, chargebacks, bank disputes and legal threats: no reply, only a flag.
- Codes work on bundles and batteries only, never on a kit on its own (owner, 2026-12-27). All live codes in Shopify, ACX27 too, already cover only those two collections.
- A customer who asks to change their code gets a new one without asking the owner, and the old one stays live (owner, 2026-12-28).
- Checkout reminders (owner, 2026-12-29, replaces 28 December): the agent sends them itself every day at 10pm South African time (`send_hour_london` 20, which is 10pm there only while the UK is on winter time: 21 from 28 March 2027), two minutes apart (`spacing_seconds` [120,120]), up to 10 a night. `migrations/0037` switched the run on. The message still needs the owner's approval press on Recovery: that press is only ever theirs. A pasted list in ACX Details still works at any time, and someone reminded that way is not reminded again by the run.
- Paxora (the shop's checkout since 17 December, no API we know of): extension 0.7.14 reads the list of unfinished checkouts in the owner's own signed in Paxora tab every half hour (`extension/content/paxora.js`, `extension/lib/paxora-lane.js`) and posts it to `POST /api/agent/paxora` (`src/recovery/paxora.ts`), which stores the people in `checkouts` with `source 'paxora'`. The real page was never seen: the reader is generic and only proven on the mock pages in `test/e2e/mocks/paxora/`. The Recovery screen says what the last read found and gives a report (shape of the page, no customer text) to paste to Claude when it could not read the list. FIRST THING TO CHECK when the owner says it does not work: that line and that report. Paxora people get WhatsApp only (Paxora emails them itself), the contact is saved under the full name from Paxora (in ACX Agent, not in the phone's address book), people already on the list with no date beside them at the first read are never messaged, and a person from another shop on the same Paxora login is left out only when their basket shows it.
- ACX Details sends a pasted list of people one at a time after one press, to unsaved numbers too (owner, 2026-12-28). It starts when they press Send, two minutes apart, at any hour: "it should do it the time I send the message". Do not add a wait for daytime again.
- The agent never changes orders or refunds. Discount codes are the one thing it makes in Shopify.
- Recovery message is only ever approved by the owner.
- One "Hey Jarvis" opens a whole conversation, he never cuts the owner off, and a button ends it. No shop password: he uses the connectors in the owner's Claude. Two people share the Claude account: the MacBook is not the South African laptop.
- Jarvis never speaks out of the blue. News goes to the phone, only bad news is spoken first.
- Jarvis sends at once when the owner gave the words and the name. What he wrote himself, and deleting, paying and publishing, wait for a yes.
- The look stays as it was (warm black hole, old side panel). Only the text is new, and a blue glow while he talks. No pop ups.
- Before anybody is called "still waiting" the whole thread is read, and the owner's "it is done" closes it for good.
- Short answers with proof. He runs the company with the owner and says when an idea is bad. Customers are on WhatsApp Business.
- No family and no personal details in his memory.
- Credits are short: cheapest model for small work.
- Marketing videos: loud and cheeky, no lectures. Prices only from the shop, and no made up reviews, results, stock or end dates.
- The ding on the MacBook was Facebook, not Jarvis (owner, 2026-12-26). Do not look for it in Jarvis again.
- Asked to update Jarvis: only update him. No sample videos unasked. The owner did not like the first sample (blue ground, yellow marks, shop pictures).

## Waiting for the owner
- Cloudflare marks every build as failed (all checked since 5 December) although each push goes live. The reason is only in the build log: it needs the Cloudflare sign in. Until then check the live files, not the build mark.
- The profit margins document: they add it on the Not ordering screen (or send it in the chat). Private, never in this repo.
- Paste the install line one more time on the MacBook. From then on Jarvis brings in each push by himself (`heal.mjs`), only new parts need the line again. Then scan the WhatsApp Business code once, download the new memory pack from the chat (it goes in by itself from Downloads). If something fails read `~/Jarvis/jarvis.log`.
- Shop: the four home page reviews are the same words as on another shop, six help pages open empty, the Christmas timer ends 25 December.
- Switch on notifications on the phone (dashboard) for Jarvis alerts. Keep the dashboard Jarvis off when the app is on.
- Extension 0.7.15 on every laptop (0.7.15: Paxora reader fixes from the 29 December bug hunt: one card on the list no longer takes the page title as the name, a picture or wa.me link no longer drops someone as another shop, a list opened by hand is accepted, a sign in page on another address is never reloaded. 0.7.14: reads the Paxora list. 0.7.13: old dark popup, the Paxora tab, owner presses reach the laptop at once, a new message is seen about a second sooner. a new email is never sent twice after a Gmail reload from 0.7.12, Urgent clears by itself from 0.7.8, ACX Details reads a WhatsApp chat from 0.7.9, messages to a number with no chat yet work from 0.7.10: thank you, shipped, send lists. Before that WhatsApp's "Starting chat" spinner was read as a pop-up and nothing was typed, seen in the owner's video 2026-12-28). The four taps on the Recovery screen.
- Real use review (2026-12-28, after "drastically improve all features"): fixed server side, no new zip. Still open from it: a new Gmail email can go twice if the page reloads right after Send (`gmail.js` `sendNew`, needs an extension change), the shipped look reads 25 orders a time, the hourly reply limit drops the waiting message (kept on purpose: it stops two bots talking). No thank you email has ever shown in the shop's Sent folder: unknown whether new emails work on real Gmail, the support report `order_messages` will tell.

## Next action
Fix what the MacBook shows. First thing to time there: the hands against the picture tools, and talking over him through the laptop's own speakers.

## 29 December bug hunt (after 0.7.14)
- Checkout reminders are handed to the laptop one at a time with the gap since the last one sent (`leaseDue` in `src/pipeline/outbox.ts`), so a laptop that wakes late cannot send the night's list in a burst.
- A reminder whose lease ran out three times closes its checkout as failed (`sweepOutbox`), it no longer stays queued for ever.
- Paxora: someone dealt with who leaves a new checkout later gets a new row (`cameBack` in `src/recovery/paxora.ts`). New people with no date after a gap over 12 hours count from the last good read, so the 48 hour rule decides.
- ACX Details: a person line in small letters, with an email or with a list number is a person (`header` in `src/routes/ask-list.ts`). A list the owner already pressed Send on never comes back as a fresh card (`gone` in `src/routes/ask.ts`).
- Not fixed, by choice: one message under the last number still goes to everyone above it (the owner's rule), and the Paxora reader is still unproven on the real page.

## 29 December evening: why no thank you went out
- Seen from the Shopify connector: the store's app "ACX Order Agent" has read_orders and read_customers, the plan is Grow, and orders #21033 to #21036 (28 and 29 December) got no thank you. Shopify answered ACCESS_DENIED with no data on the order read. A look with no order in it still worked, so "last answered" looked fine between orders and it only failed when there was someone to thank.
- Most likely cause (not proven, the live log only held our own fixed sentence): Shopify's rule of 10 December 2026, a new custom app needs Protected customer data access switched on in the Dev Dashboard (app, Settings, Access requests) before it may read an order. Owner was told the steps.
- Code since then: the warning keeps Shopify's own words and the fix (`deniedMessage` in `src/shopify/client.ts`), Test on Connections reads an order and says when it is refused (`orders_error`), the owner gets one alert a day after two hours of refused looks (`shippedTick`), the look back is three days so the missed buyers are still thanked, and warnings are no longer cut at 180 characters for ACX Details.
- When the owner says thank yous still do not send: ask ACX Details "is everything working?" and read the Shopify warning, it now says what Shopify refused.

## 30 December: reminders waited on the owner's approval
- Paxora is read for real (the owner's screenshot: 68 unfinished checkouts). Nothing was sent because no reminder message was approved.
- ACX Details now shows the message with an "Approve and start" button under its answer when the owner asks about checkouts or reminders and the message is the only thing missing (`approve` in `src/routes/ask.ts`, `approveCard` in `public/js/screens/ask.js`). The press goes to `PUT /api/recovery/template` with `consent_mode: 'all'` after a confirm: it is the owner's own approval. People from Paxora have no marketing tick, so "ticked marketing only" would reach none of them.
- On the Recovery screen "Approve this message" is now the main button (it was "Save as draft").
- `{product_link}` (owner asked 30 December): the shop page of the first thing in the basket, matched by title against the product pages the store sync saved (`productLink` in `src/recovery/template.ts`). No page found, or two pages with the same title: the sentence is left out. It is in the suggested message. A message approved before this has no link until the owner adds `{product_link}` and approves again.

## 30 December afternoon: a send list glued people together
- The owner's list had four phone people, then four people written as "Name, email address. note". The word "email" before the address stopped `header()` seeing them as people, so all their lines and messages went into the message of the last phone number. That customer was sent other customers' names and emails. The owner was told to delete it for everyone in WhatsApp.
- Fixed in `src/routes/ask-list.ts`: label words are taken off before the name test, and a last check in `parseSendList` leaves a row unticked with a warning when its message holds an email or a phone number that is not that person's ("call us on" and "email us at" are let through).
- Same day, after three testers found 110 list shapes that still went wrong: `header()` and `parseSendList` were rewritten (`src/routes/ask-list.ts`). Lines are made plain first (long dashes, pipes, tabs, bold marks, labels), a name is the words before the address, what follows the address is a detail. In the middle of a message only a plain "Name, number" line starts a new person, so sign offs, tracking numbers, dates and links stay in the message. A name on its own line above the number is read. The last check (`strangers`) warns on any email or phone shaped number in a message that is not that person's own.
- Known and left: an AI's closing line pasted with the list ("Want me to change anything?") lands in the last message, a message written once above the list is not used, a US number with no +1 is read as UK with a warning.
- A second tester then found more (remarks or an order number between the name and the number, a detail line under the name, the owner's questions read as lists, a contact named inside a message). Fixed the same day: a full name may be followed by any remark, details under the name go to `info`, a row that may be a line of a message starts unticked ("Check this is a person"), the warning check tests every part of a run of digits and counts only real phone numbers, and `ownerTalk` keeps "which of these have replied" style questions from becoming a send card. Check scripts used: 190 pasted shapes from both rounds, 3 unwarned rows left, all three the shop's own number or a tracking number by design.
