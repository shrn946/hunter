// Runs the Claude CLI with no tools at all, so text from a client's website cannot make it do anything.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { runApi } from "./claude-api";
import { getKey } from "./keys";

function binary() {
  if (process.env.CLAUDE_CLI_PATH) return process.env.CLAUDE_CLI_PATH;
  const local = path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
  return existsSync(local) ? local : "claude";
}

const SECRETS = ["ANTHROPIC_API_KEY", "SERPAPI_API_KEY", "TINYFISH_API_KEY", "DATABASE_URL", "LIVE_DATABASE_URL", "AUTH_SECRET", "ADMIN_PASSWORD", "SMTP_PASSWORD", "RESEND_API_KEY", "HOSTINGER_API_TOKEN"];

export function runClaude(prompt: string, system: string, cwd: string, signal?: AbortSignal, model = process.env.CLAUDE_MODEL || "claude-opus-5-5"): Promise<string> {
  // Set from Settings by whoever runs the job (claude-mode.ts).
  if (process.env.CLAUDE_API === "1") return runApi(prompt, system, model, signal);
  const env = { ...process.env };
  for (const key of SECRETS) delete env[key];
  // Only a key you chose to add: it makes the CLI bill the API in place of your signed-in plan.
  const apiKey = getKey("ANTHROPIC_API_KEY");
  if (apiKey) env.ANTHROPIC_API_KEY = apiKey;
  const args = ["-p", "--model", model, "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence", "--system-prompt", system];

  return new Promise((resolve, reject) => {
    const child = spawn(binary(), args, { cwd, env, windowsHide: true, timeout: 15 * 60_000, signal });
    let out = "";
    let err = "";
    child.stdout.setEncoding("utf8").on("data", (d) => (out += d));
    child.stderr.setEncoding("utf8").on("data", (d) => (err += d));
    child.on("error", (e) => reject(new Error(`Could not start Claude CLI (${e.message}). Set CLAUDE_CLI_PATH in .env.`)));
    child.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error((err || out || `Claude CLI stopped (${code}).`).trim().slice(0, 600)))));
    child.stdin.end(prompt);
  });
}
