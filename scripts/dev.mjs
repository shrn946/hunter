// `npm run dev`: the app and the Claude worker together, so demos get built without a second terminal.
import { spawn } from "node:child_process";

const run = (args) => spawn(process.execPath, args, { stdio: "inherit" });
const app = run(["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)]);
const worker = run(["node_modules/tsx/dist/cli.mjs", "--env-file=.env", "scripts/worker.ts"]);

app.on("exit", (code) => {
  worker.kill();
  process.exit(code ?? 0);
});
worker.on("exit", (code) => code && console.error("The Claude worker stopped. Start it again with: npm run worker"));
