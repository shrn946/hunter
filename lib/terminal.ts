// "Generate in terminal": opens a Claude session in its own window, in the demo's folder, where it may use shell and
// browser tools. You approve its steps there. It signs in with your Claude subscription, so no API key is passed.
// Windows only.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export function openClaudeTerminal(opts: { dir: string; slug: string; claude: string; model?: string; port?: number | string }) {
  if (process.platform !== "win32") throw new Error("Generate in terminal opens a window on Windows only. Use Generate here instead.");
  const { dir, slug, claude } = opts;
  if (!/^[a-z0-9-]+$/i.test(slug)) throw new Error("Unexpected demo folder name.");
  if (/["%^&|<>\r\n]/.test(dir) || /["%^\r\n]/.test(claude)) throw new Error("The folder path has characters that cannot be used in a terminal launcher.");
  const model = ` --model ${opts.model && /^[a-zA-Z0-9._-]{2,60}$/.test(opts.model) ? opts.model : "sonnet"} --effort medium`;
  const port = opts.port || process.env.PORT || 3000;
  // No double quotes, percent signs or carets in the message: it sits inside quotes in a .cmd file.
  const message = [
    "Read redesign.prompt.md in this folder and follow it exactly. It is your task for this session.",
    `When the files are written, open http://localhost:${port}/demo/${slug} in the browser, check it at 360, 768 and 1280 pixels wide, read the console, and fix anything that is broken.`,
    "Only edit index.html, style.css and script.js in this folder.",
  ].join(" ");
  const launcher = path.join(os.tmpdir(), `claude-demo-${slug}.cmd`);
  writeFileSync(launcher, [
    "@echo off", `title Claude - ${slug}`,
    // The subscription login, never a key from the environment (otherwise Claude asks whether to use it).
    "set ANTHROPIC_API_KEY=", "set ANTHROPIC_AUTH_TOKEN=", "set CLAUDECODE=",
    `cd /d "${dir}"`, `"${claude}"${model} "${message}"`, "echo.", "echo The session ended. You can close this window.", "",
  ].join("\r\n"));
  // "start" opens a new console window; /k keeps it open after Claude exits so you can read the end.
  spawn("cmd.exe", ["/c", "start", `"Claude ${slug}"`, "cmd", "/k", `"${launcher}"`], { detached: true, stdio: "ignore", windowsVerbatimArguments: true }).unref();
}

/** Shows the folder in Explorer. */
export function openFolder(dir: string) {
  if (process.platform !== "win32") return;
  spawn("explorer.exe", [dir], { detached: true, stdio: "ignore" }).unref();
}
