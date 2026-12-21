// "Push Changes": commit and push the code to GitHub, then deploy it to Hostinger.
// Runs on this computer only, and only when the owner presses the button.
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { db } from "@/lib/db";
import { liveBase, sharedDb } from "@/lib/live";
import { STUDIO } from "@/lib/mode";

const run = promisify(execFile);
const cwd = process.cwd();
const API = "https://developers.hostinger.com/api/hosting/v1";
const FOLDERS = ["app", "components", "lib", "prisma", "public", "scripts", "package.json", "package-lock.json", "tsconfig.json", "next.config.mjs", "postcss.config.mjs", "proxy.ts", "instrumentation.ts"];

/** Files that must never reach GitHub or the server. */
const BLOCKED = /(^|\/)(\.env[^/]*|keys\.json|raw\/.*|zz-[^/]*|node_modules\/.*|\.next\/.*)$|\.zip$/i;
/** Secrets that must not appear in added lines. */
const SECRETS = [/sk-ant-[\w-]{20,}/, /\bre_[A-Za-z0-9]{20,}/, /mysql:\/\/[^:\s/]+:[^@\s]+@/, /(HOSTINGER_API_TOKEN|AUTH_SECRET|RESEND_API_KEY|ADMIN_PASSWORD|SMTP_PASSWORD)\s*=\s*["']?[\w.-]{8,}/];

export type Step = { name: string; state: "waiting" | "running" | "done" | "failed" | "skipped"; note?: string };
export type PushState = { running: boolean; startedAt: number; steps: Step[]; done: boolean; ok: boolean; message: string };
export type Summary = {
  files: { status: string; path: string }[];
  blocked: string[];
  ahead: number;
  branch: string;
  clients: number;
  analyzed: number;
  demos: number;
  sharedData: boolean;
  token: boolean;
  github: boolean;
  last?: PushState;
};

const g = globalThis as unknown as { __push?: PushState };
const STEPS = ["Check the files", "Commit and push to GitHub", "Pack the code", "Upload to Hostinger", "Build on Hostinger", "Check the live site"];

async function git(...args: string[]) {
  const { stdout } = await run("git", args, { cwd, maxBuffer: 64 * 1024 * 1024 });
  return stdout;
}

export function pushState() {
  return g.__push;
}

export async function summary(): Promise<Summary> {
  const [status, branch, ahead, clients, analyzed, demos] = await Promise.all([
    git("status", "--porcelain", "-uall").catch(() => ""),
    git("branch", "--show-current").catch(() => ""),
    git("rev-list", "--count", "@{u}..HEAD").catch(() => "0"),
    db.client.count(),
    db.siteAnalysis.count({ where: { status: "DONE" } }),
    db.demo.count({ where: { buildStatus: "DONE" } }),
  ]);
  const files = status.split("\n").filter(Boolean).map((l) => ({ status: l.slice(0, 2).trim() || "M", path: l.slice(3).replace(/^"|"$/g, "") }));
  return {
    files,
    blocked: files.filter((f) => BLOCKED.test(f.path)).map((f) => f.path),
    ahead: Number(ahead.trim()) || 0,
    branch: branch.trim(),
    clients,
    analyzed,
    demos,
    sharedData: sharedDb(),
    token: !!process.env.HOSTINGER_API_TOKEN,
    github: true,
    last: g.__push,
  };
}

function set(state: PushState, index: number, step: Partial<Step>) {
  Object.assign(state.steps[index], step);
}

class Stop extends Error {}

async function api(token: string, method: string, url: string, body?: unknown) {
  const res = await fetch(url.startsWith("http") ? url : `${API}${url}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  if (res.status === 401) throw new Stop("Hostinger refused the API token (HOSTINGER_API_TOKEN in .env). Create a new one in hPanel, API, and try again.");
  if (!res.ok) throw new Stop(`Hostinger said ${res.status}: ${String(json.message ?? text).slice(0, 200)}`);
  return json;
}

export async function startPush(message: string, github = true): Promise<{ ok: boolean; message: string }> {
  if (!STUDIO) return { ok: false, message: "Push Changes works on your computer only." };
  if (g.__push?.running) return { ok: false, message: "A push is already running." };
  const state: PushState = { running: true, startedAt: Date.now(), steps: STEPS.map((name) => ({ name, state: "waiting" })), done: false, ok: false, message: "Starting..." };
  g.__push = state;
  void work(state, message.trim().slice(0, 200) || "Update from Client Hunter", github).catch((e) => {
    state.running = false;
    state.done = true;
    state.ok = false;
    state.message = e instanceof Error ? e.message : "The push failed.";
  });
  return { ok: true, message: "Push started." };
}

async function work(state: PushState, message: string, github: boolean) {
  let at = 0;
  const step = async (note: string, fn: () => Promise<string | void>) => {
    set(state, at, { state: "running", note });
    state.message = note;
    try {
      const done = await fn();
      set(state, at, { state: "done", note: done || note });
    } catch (e) {
      set(state, at, { state: "failed", note: e instanceof Error ? e.message : "Failed." });
      throw e;
    }
    at += 1;
  };
  const token = process.env.HOSTINGER_API_TOKEN;
  const domain = new URL(liveBase() || "https://studio.nyxens.com").hostname;
  let zip = "";

  try {
    // 1. Look at what would be pushed and refuse anything secret.
    await step("Checking the files", async () => {
      const s = await summary();
      if (!token) throw new Stop("HOSTINGER_API_TOKEN is not set in .env, so the live site cannot be updated.");
      if (s.branch !== "main") throw new Stop(`You are on branch "${s.branch}". Switch to main first.`);
      if (s.blocked.length) throw new Stop(`These files must not be pushed: ${s.blocked.join(", ")}`);
      return `${s.files.length} changed files`;
    });

    // 2. Commit and push (never forced).
    await step("Committing", async () => {
      if (!github) return "Skipped: GitHub is not updated this time";
      await git("add", "-A");
      const staged = (await git("diff", "--cached", "--name-only")).split("\n").filter(Boolean);
      const bad = staged.filter((f) => BLOCKED.test(f));
      if (bad.length) { await git("reset"); throw new Stop(`Not pushed, secret files found: ${bad.join(", ")}`); }
      const added = (await git("diff", "--cached", "-U0")).split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++"));
      const hit = added.find((l) => SECRETS.some((r) => r.test(l)));
      if (hit) { await git("reset"); throw new Stop("Not pushed: a line looks like a key or password. Remove it and try again."); }
      if (staged.length) await git("commit", "-m", message);
      set(state, at, { note: "Pushing to GitHub" });
      await git("push", "origin", "HEAD");
      return staged.length ? `${staged.length} files committed and pushed` : "Nothing new to commit; GitHub is up to date";
    });

    // 3. Pack the code, the same list as every deploy.
    await step("Packing the code", async () => {
      zip = path.join(os.tmpdir(), `hunter-${Date.now()}.zip`);
      const tar = process.platform === "win32" ? "C:\\Windows\\System32\\tar.exe" : "zip";
      if (process.platform === "win32") await run(tar, ["-a", "-cf", zip, ...FOLDERS], { cwd, maxBuffer: 64 * 1024 * 1024 });
      else await run("zip", ["-qr", zip, ...FOLDERS], { cwd });
      const list = process.platform === "win32" ? (await run(tar, ["-tf", zip], { maxBuffer: 64 * 1024 * 1024 })).stdout : (await run("unzip", ["-Z1", zip])).stdout;
      const bad = list.split("\n").map((l) => l.trim()).filter((l) => BLOCKED.test(l));
      if (bad.length) { await fs.rm(zip, { force: true }); throw new Stop(`The pack held secret files (${bad[0]}). Stopped.`); }
      return `${Math.round((await fs.stat(zip)).size / 1024)} KB`;
    });

    // 4. Upload with TUS.
    await step("Uploading", async () => {
      const found = await api(token!, "GET", `/websites?domain=${encodeURIComponent(domain)}`);
      const username = (found.data as { username?: string }[] | undefined)?.[0]?.username ?? process.env.HOSTINGER_USERNAME;
      if (!username) throw new Stop("Could not find the Hostinger account for the live site.");
      (state as PushState & { username?: string }).username = username;
      const up = await api(token!, "POST", "/files/upload-urls", { username, domain });
      const { url, auth_key, rest_auth_key } = up as { url: string; auth_key: string; rest_auth_key: string };
      const data = await fs.readFile(zip);
      const head = { "X-Auth": auth_key, "X-Auth-Rest": rest_auth_key, "Tus-Resumable": "1.0.0" };
      const create = await fetch(`${url}/app.zip?override=true`, { method: "POST", headers: { ...head, "Upload-Length": String(data.length), "Upload-Offset": "0" } });
      if (create.status !== 201) throw new Stop(`Upload could not start (${create.status}).`);
      const send = await fetch(`${url}/app.zip?override=true`, { method: "PATCH", headers: { ...head, "Content-Type": "application/offset+octet-stream", "Upload-Offset": "0" }, body: data });
      if (send.status !== 204 || Number(send.headers.get("upload-offset")) !== data.length) throw new Stop(`Upload did not finish (${send.status}).`);
      await fs.rm(zip, { force: true });
      return "Uploaded";
    });

    // 5. Build.
    await step("Building on Hostinger (about 3 minutes)", async () => {
      const username = (state as PushState & { username?: string }).username!;
      const base = `/accounts/${username}/websites/${domain}/nodejs/builds`;
      const start = await api(token!, "POST", base, {
        node_version: 22, app_type: "next", output_directory: ".next", build_script: "build", package_manager: "npm",
        source_type: "archive", source_options: { archive_path: "app.zip", message: message.slice(0, 200) },
      });
      const uuid = (start.uuid ?? (start.data as { uuid?: string } | undefined)?.uuid ?? (start.build as { uuid?: string } | undefined)?.uuid) as string | undefined;
      if (!uuid) throw new Stop("Hostinger did not return a build number.");
      for (let i = 0; i < 90; i++) {
        await new Promise((r) => setTimeout(r, 10_000));
        const b = await api(token!, "GET", `${base}/${uuid}`);
        const st = String(b.state ?? (b.data as { state?: string } | undefined)?.state ?? "");
        set(state, at, { note: `Building on Hostinger: ${st || "waiting"} (${Math.round((Date.now() - state.startedAt) / 1000)} s)` });
        if (st === "completed") return "Build completed";
        if (st === "failed") {
          const logs: Record<string, unknown> = await api(token!, "GET", `${base}/${uuid}/logs`).catch(() => ({}));
          throw new Stop(`The build failed. ${String(logs.logs ?? "").split("\n").slice(-6).join(" | ").slice(0, 400)}`);
        }
      }
      throw new Stop("The build is taking too long. Check the deployments list in hPanel.");
    });

    // 6. Look at the live site.
    await step("Checking the live site", async () => {
      let code = 0;
      for (let i = 0; i < 6 && code !== 200; i++) {
        if (i) await new Promise((r) => setTimeout(r, 5000));
        code = (await fetch(`https://${domain}/login`).catch(() => null))?.status ?? 0;
      }
      if (code !== 200) throw new Stop(`The live site answered ${code || "nothing"}.`);
      return "The live site is up";
    });

    state.ok = true;
    state.message = "Done: GitHub and the live site have your changes.";
  } catch (e) {
    state.ok = false;
    state.message = e instanceof Error ? e.message : "The push failed.";
    for (const s of state.steps) if (s.state === "running") s.state = "failed";
    if (zip) await fs.rm(zip, { force: true }).catch(() => {});
  } finally {
    state.running = false;
    state.done = true;
  }
}
