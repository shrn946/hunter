@AGENTS.md

# Client Hunter (Nyxens)

Finds and follows up leads: add a business from its website, optionally build a redesign demo with Claude, write to them, keep the history. Live at https://studio.nyxens.com.

## Rules

- Deploy to Hostinger or push to GitHub only when the owner asks.
- Never send an email without the owner's explicit approval.
- The computer and the live site share ONE database: `.env` points at live data. For tests, set both `DATABASE_URL` and `LIVE_DATABASE_URL` to `DEV_DATABASE_URL`. Never run `prisma migrate dev`; `prisma migrate deploy` changes live data.
- Never commit `.env`, `raw/` or credentials. The GitHub repository is public: keep server details out of committed files, this one included.
- Never change https://nyxens.com/ (a separate site) or `C:\portfolio`.
- Never add links belonging to the owner's other projects (portfolio or video links) to code, emails or test data.

## How it works

- The database accepts this computer only from allowed addresses: if it stops connecting after an internet change, add the new IP in Hostinger (hPanel, Remote MySQL).
- `npm run dev` starts the app and the Claude worker. Check with `npx tsc --noEmit` and `next build --webpack`.
- `STUDIO_TOOLS="1"` (local only) enables reading websites and generating demos. The hosted site shows "Local Machine Required" there.
- `/leads` lists leads and has the email panel (with or without demo, message and subject options). `/leads/create` adds clients, with a "Create a demo too" switch, and deletes leads. Old `/demos` addresses redirect.
- A lead is a client plus a demo record, even when no demo page is built (`buildStatus` NONE).
- Sending uses SMTP from `.env`, at most 20 emails in 24 hours.
- Deploy: zip `app components lib prisma public scripts package.json package-lock.json tsconfig.json next.config.mjs postcss.config.mjs proxy.ts`, upload, start a Node 22 build. Keep the config `.mjs` and webpack (old glibc on the server).

## Status (2026-12-14)

- studio.nyxens.com has the latest code.
- GitHub (https://github.com/shrn946/hunter, branch main) is behind: it lacks the email panel, the Leads rename, adding without a demo, delete and the local-only label.
- Email sending is not set up: `SMTP_PASSWORD` for info@nyxens.com is empty locally, and no SMTP variables are on the server. Setting server variables replaces the whole set, so include `DATABASE_URL`, `AUTH_SECRET` and `APP_URL`.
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
