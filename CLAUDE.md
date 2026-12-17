@AGENTS.md

# Client Hunter (Nyxens)

Finds and follows up leads: add a business from its website, optionally build a redesign demo with Claude, write to them, keep the history. Live at https://studio.nyxens.com.

## Rules

- Deploy to Hostinger or push to GitHub only when the owner asks.
- Never send an email without the owner's explicit approval.
- The computer and the live site share ONE database: `.env` points at live data. For tests, set both `DATABASE_URL` and `LIVE_DATABASE_URL` to `DEV_DATABASE_URL`. Never run `prisma migrate dev`; `prisma migrate deploy` changes live data.
- Never commit `.env`, `raw/` or credentials. The GitHub repository is public: keep server details out of committed files, this one included.
- Never change https://nyxens.com/ (a separate site) or `C:\portfolio`.
- Never add links belonging to the owner's other projects (their portfolio or video links) to code, emails or test data. Emails do carry https://nyxens.com/portfolio, which the owner asked for.

## How it works

- The database accepts this computer only from allowed addresses: if it stops connecting after an internet change, add the new IP in Hostinger (hPanel, Remote MySQL).
- `npm run dev` starts the app and the Claude worker. Check with `npx tsc --noEmit` and `next build --webpack`.
- `STUDIO_TOOLS="1"` (local only) enables reading websites and generating demos. The hosted site shows "Local Machine Required" there.
- `/leads` lists leads and has the email panel (with or without demo, message and subject options). `/leads/create` adds clients, with a "Create a demo too" switch, and deletes leads. Old `/demos` addresses redirect.
- A lead is a client plus a demo record, even when no demo page is built (`buildStatus` NONE).
- API keys are added in Settings, on this computer or the live site, and kept encrypted with `AUTH_SECRET` in the database (`lib/keys.ts`), so both must use the same secret. "Use the Claude API" off: this computer uses the Claude CLI only and the live site cannot write emails or build demos. Website analysis never calls Claude; TinyFish and SerpApi work either way.
- Sending uses SMTP from `.env`, at most 20 emails in 24 hours.
- Deploy: zip `app components lib prisma public scripts package.json package-lock.json tsconfig.json next.config.mjs postcss.config.mjs proxy.ts instrumentation.ts`, upload, start a Node 22 build. Keep the config `.mjs` and webpack (old glibc on the server).

## Status (2026-12-17)

- studio.nyxens.com has everything up to Website Analysis (analyses run only locally; the live site views them). The one-page Lead Finder at `/workflow` is local only so far, not deployed.
- GitHub (https://github.com/shrn946/hunter, branch main) has the code and migrations up to item 39. Saved data, `raw/` and keys are never pushed.
- Sending goes through Resend (sender info@nyxens.com). The Resend DNS records exist; a test email arrives, but outreach emails sent from the Leads table did not reach Gmail (all accepted by Resend). Check the message status in Resend (Emails list). The current key is send-only, so the app cannot read delivery status.
- Not built: follow-up reminders, reply tracking, a simpler menu and smaller header.

## History

All on 2026-12-14, oldest first. Add a line here after each change.

1. App set up: admin sign-in, clients, demos, activity log, two MySQL databases.
2. Demo builder with a Claude worker, public demo links, first deploy to studio.nyxens.com.
3. Bulk workflow: spreadsheet import, demo and proposal generation, email approval and sending.
4. Local studio: prompt box, per-demo editing, one project at a time, "Analyze website" for contacts.
5. One shared database for local and live; the live site given the same pages.
6. Emails: portfolio and video links removed from the text.
7. Projects screen: paste links, then review and send in one step. Pushed to GitHub and Hostinger.
8. Email panel with message and subject options, with or without the demo.
9. "Demos" renamed to "Leads"; "Add client" with an optional demo; delete a lead.
10. "Local Machine Required" on the live site. Deployed to Hostinger.
11. 2026-12-15: the internet address changed and the database refused this computer ("Authentication failed"). Fixed by allowing the new address in Hostinger Remote MySQL for both databases (the old entry was kept).
12. 2026-12-15: sending can go through Resend. Set RESEND_API_KEY in .env (the sender is info@nyxens.com, or MAIL_FROM_ADDRESS) and mail goes through Resend; leave it empty to use SMTP as before. Resend needs its records for nyxens.com: they go on `send` and `resend._domainkey`, so the Hostinger mail records stay. nyxens.com DNS is not in the Hostinger account the API token belongs to, so the records are added by hand where the domain is managed. Local only, not deployed.
13. 2026-12-15: the Leads page is a table with phone, email, website, social links, demo and stage, and filters for demo, email and social links. Leads can have no website. Imported raw/Melbourne.xlsx (84 rows) into the shared database with `npx tsx --env-file=.env scripts/import-leads.ts <file> [--dry]`. Local only, not deployed.
14. 2026-12-15: Resend settings set on the Hostinger server (full replace of the variable set). Email tester on /leads and /emails (shows the sender, no daily limit, not recorded). Leads table actions are icon buttons; on the live site a lock icon and "Local Machine Required" show where a demo cannot be built. Deployed.
15. 2026-12-15: Website Analysis at `/analysis`: tabs Batch Analysis (upload .xlsx/.xls/.csv of websites), Individual Analysis and Results (filters, Excel/CSV export, per-site detail page). The worker (`npm run dev`) opens each site in Chrome with Playwright (`lib/site-analysis.ts`), reads it again with TinyFish when `TINYFISH_API_KEY` is set (it also covers sites that block the browser), and finds emails, phones and social links, technology, design, speed and SEO problems. Results are saved in `SiteAnalysis`; a matching lead gets blank email, phone and social links filled, nothing overwritten. Analysis runs only on this computer (`STUDIO_TOOLS`); the live site can view and export. Needs a migration on live before deploy. Local only, not deployed.
16. 2026-12-17: `/workflow` (menu: Start) reads the newest spreadsheet in `raw/` (or `SOURCE_FILE`; only read, never changed). Select businesses, optionally tick "Generate Demo", and the worker runs analysis, demo, public link and proposal in turn (`lib/flow.ts`, one `flow:<demoId>` setting per business in progress). Proposals can be written without a demo and use the analysis findings. Nothing is emailed from there. Restart `npm run dev` after changing worker code. Local only, not deployed.
17. 2026-12-17: Start page simplified: "Analyze" per business (or selected) collects contacts and writes the proposal; "Generate demo" opens a prompt screen with home page or full website, design skill (the SKILL.md of installed skills in `~/.claude/skills`, added to the prompt; Claude still has no tools), model, style buttons and instructions. A full website is one HTML file with several views. Local only, not deployed.
18. 2026-12-17: the local app is one page, "Lead Finder" (`/workflow`; `/` redirects there and the menu is hidden; the hosted site keeps its menu). Upload File saves spreadsheets into `raw/` without overwriting; "Search New Leads" reads every .xlsx/.xls/.csv there and adds only new ones (by website). Analysis no longer opens a browser: pages are downloaded, TinyFish only when no email is found, so there is no speed, phone-layout or design score (`ANALYSIS_BROWSER=1` brings Playwright back, headless unless changed). Demos are built by the Claude CLI and stay local until "Publish" is pressed. `RAW_DIR` overrides the folder for tests. Local only, not deployed.
19. 2026-12-17: Lead Finder rows: no Status column (a tick beside the business name once analyzed; progress, errors and demo state sit under it), icon actions with hover text, social icons, copy buttons for email and phone. The email icon opens the lead's email panel on the live site (`LIVE_APP_URL`), which is where sending is meant to happen; it does not fill in the written proposal. Local only, not deployed.
20. 2026-12-17: Lead Finder shows a record count and row numbers. Generate demo and Email open in popups. The email popup on this computer composes and copies the message (the written proposal is the first option) but has no send button; sending is on the live site. Local only, not deployed.
21. 2026-12-17: the local menu is Dashboard (`/`, statistics), Clients (`/workflow`, was Lead Finder), Search (`/search`: Google Maps via SerpApi and web results via TinyFish, add the chosen ones; they are appended to `raw/search-leads.csv`) and Settings (`/settings`: Claude, TinyFish and SerpApi keys in `raw/keys.json`, never in the database; a Claude key makes the CLI bill the API). Search and Settings work only locally. Local only, not deployed.
22. 2026-12-17: Search has category choices from nyxens.com/portfolio (`lib/categories.ts`) and country, state and city menus for the USA, Canada, Australia and Europe (`lib/places.json`, built from GeoNames cities15000, CC BY 4.0). Local only, not deployed.
23. 2026-12-17: Search returns 5 results from each source by default, saves every search in `raw/searches.json` (reopening one uses no credit), can add new businesses to Clients automatically (on by default, never analyzed automatically), and shows the free-plan limits of SerpApi and TinyFish. Local only, not deployed.
24. 2026-12-17: Clients has filters (analysis, source: Excel file or Search page, contact, email sent, website, demo) with counts; "Select all" takes only the shown rows. A reminder email is edited in Settings (`{business}` is replaced by the name), stored in the database, offered in the email panel and chosen already for a business emailed before. Nothing is sent automatically. Local only, not deployed.
25. 2026-12-17: emails are designed HTML with a text copy (`lib/email-design.ts`): header, portfolio link, signature (edited in Settings), footer and unsubscribe link. `/unsubscribe` is public; addresses are `unsub:<email>` settings, listed on the Dashboard, and sending to them is refused. Local only: the unsubscribe link works once deployed.
26. 2026-12-17: the Clients table has pages (25 rows by default), status badges under each business and a highlighted Generate demo button. Local only, not deployed.
27. 2026-12-17: everything up to item 26 deployed to Hostinger (no new migration). The live menu is now Dashboard, Leads, Emails, Settings; the other pages open by address. GitHub not updated.
28. 2026-12-17: a lead can have several email addresses (kept comma-separated in `Client.email`; `lib/emails.ts`); the email panel adds, edits, removes and ticks them, and each gets its own message. Settings has a Claude API switch (off by default) and a model menu (`lib/models.ts`). With the API on, Claude calls go through the Anthropic SDK and the live site runs queued jobs itself (`lib/online.ts`); it needs `ANTHROPIC_API_KEY` in the hosting environment. Not deployed.
29. 2026-12-17: scheduled emails on the Leads page (clock icon; `lib/schedule*.ts`). One per lead, a `schedule:<demoId>` setting, no migration. Sent by the live server every minute (`instrumentation.ts`), by a cron job on `/api/cron/scheduled` (command shown in Settings; not yet added in hPanel) and by the local worker; each is claimed first, so it goes once. Not deployed.
30. 2026-12-17: Clients shows WhatsApp for phone numbers: a button opens the number in WhatsApp Web, you mark it yes or no (`wa:<number>` setting), a WhatsApp link on their website counts too, and there is a filter (`lib/whatsapp.ts`). No automatic lookup: WhatsApp has no official one. Local only, not deployed.
31. 2026-12-17: Clicking Analyze on Clients opens a light popup with live progress (`components/workflow/progress.tsx`). The text under the lock icon on Leads was removed. Local only, not deployed.
32. 2026-12-17: the services from nyxens.com/services can be ticked on Clients and Leads (`lib/services.ts`, `services` setting); written emails offer only those. Analyze on Leads now also writes the email (same flow as Clients), by the CLI locally and by the API on the live site. Not deployed.
33. 2026-12-17: a scheduled email can have two automatic follow-ups (4 days later, then 1 week after that; texts editable); the last email is sent by hand. They stop on cancel, unsubscribe, or a lead marked Responded or later. Replies are not detected. Not deployed.
34. 2026-12-17: replaces the service bars of item 32: services (Website Maintenance added) are ticked in the email and schedule popups, all on by default, and listed under the message (`withServices`); follow-ups carry no list and Claude does not write one. Not deployed.
35. 2026-12-17: replaces item 34's list: tick services on Clients and Leads; analyzing writes a separate email for each (one Claude call, kept in `versions:<proposalId>`), and the email and schedule popups show the one you pick (a standard text if none was written). Not deployed.
36. 2026-12-17: items up to 35 deployed to Hostinger (no new migration; the cron job and the API key are not set there). Then, local only: the popups have "No service: main email", which brings back the email they opened with, and analysis also writes a general main email.
37. 2026-12-17: every client email carries "Your website: <address>", and the email and schedule popups show the client's website. Not deployed.
38. 2026-12-17: all code and database migrations pushed to GitHub. No new migration; the live database is up to date.
39. 2026-12-17: keys moved to the database (encrypted) and the three local keys and saved searches copied there; Search works on the live site and is in its menu; the Claude switch now rules as above; analysis no longer asks Claude. Not deployed.
