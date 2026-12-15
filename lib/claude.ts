// Runs the Claude CLI with no tools at all, so text from a client's website cannot make it do anything.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

function binary() {
  if (process.env.CLAUDE_CLI_PATH) return process.env.CLAUDE_CLI_PATH;
  const local = path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
  return existsSync(local) ? local : "claude";
}

const SECRETS = ["DATABASE_URL", "LIVE_DATABASE_URL", "AUTH_SECRET", "ADMIN_PASSWORD", "SMTP_PASSWORD", "RESEND_API_KEY", "HOSTINGER_API_TOKEN"];

export function runClaude(prompt: string, system: string, cwd: string, signal?: AbortSignal, model = process.env.CLAUDE_MODEL || "claude-opus-5-5"): Promise<string> {
  const env = { ...process.env };
  for (const key of SECRETS) delete env[key];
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
