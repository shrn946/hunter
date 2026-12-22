import { randomBytes } from "node:crypto";
import type { Metadata } from "next";
import { PageBanner, Section } from "@/components/page";
import { Keys } from "@/components/settings/keys";
import { ClaudeSettings } from "@/components/settings/claude";
import { AutoSend } from "@/components/settings/auto-send";
import { autoOn } from "@/lib/auto-schedule";
import { ReminderForm } from "@/components/settings/reminder";
import { SignatureForm } from "@/components/settings/signature";
import { loadBrand } from "@/lib/brand";
import { availableModels, hasApiKey } from "@/lib/claude-api";
import { claudeMode } from "@/lib/claude-mode";
import { CRON_KEY } from "@/lib/schedule";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { keyStatus } from "@/lib/keys";
import { STUDIO } from "@/lib/mode";
import { REMINDER_KEY, savedReminder } from "@/lib/reminder";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireUser();
  const claude = await claudeMode(db);
  // The secret part of the address the hosting panel's cron job opens.
  const cron = await db.setting.upsert({ where: { key: CRON_KEY }, create: { key: CRON_KEY, value: randomBytes(24).toString("hex") }, update: {} });
  const site = [process.env.LIVE_APP_URL, process.env.APP_URL].find((u) => u?.startsWith("https://"))?.replace(/\/$/, "");
  const reminder = savedReminder((await db.setting.findUnique({ where: { key: REMINDER_KEY } }))?.value);
  return (
    <>
      <PageBanner title="Settings" intro="Claude, your email signature and reminder, and API keys." />
      <Section>
        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">Claude</h2>
        <div className="mb-10 max-w-3xl"><ClaudeSettings online={!STUDIO} api={claude.api} model={claude.model} emailModel={claude.emailModel} models={await availableModels()} hasKey={hasApiKey()} /></div>

        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">Automatic sending</h2>
        <div className="mb-10 max-w-3xl"><AutoSend on={await autoOn()} /></div>

        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">Scheduled emails</h2>
        <div className="mb-10 max-w-3xl border-t-4 border-brand bg-white p-5 text-sm">
          {site ? (
            <>
              <p className="mb-2">The live site sends them by itself while it is running. So they also go out when it has been idle, add a cron job in your hosting panel, every 5 minutes, with this command:</p>
              <code className="block break-all bg-ink px-4 py-3 text-white">curl -s &quot;{site}/api/cron/scheduled?key={cron.value}&quot;</code>
              <p className="mt-2">Keep it private.</p>
            </>
          ) : <p>Set LIVE_APP_URL to see the cron command for the live site.</p>}
        </div>

        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">Email design and signature</h2>
        <div className="mb-10 max-w-5xl"><SignatureForm brand={await loadBrand()} /></div>

        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">Reminder email</h2>
        <div className="mb-10 max-w-5xl"><ReminderForm saved={reminder} /></div>

        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">API keys</h2>
        <p className="mb-5 max-w-2xl text-sm">Keys saved here are encrypted and shared with the live site. A key set in the environment takes priority on that machine only.</p>
        <div className="max-w-3xl"><Keys keys={keyStatus()} /></div>
      </Section>
    </>
  );
}
