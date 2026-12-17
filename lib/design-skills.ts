// A design skill is only its written guidance here: it is added to the prompt, and Claude still has no tools.
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DESIGN_SKILLS } from "./demo-options";

const file = (name: string) => path.join(os.homedir(), ".claude", "skills", name, "SKILL.md");

export const installedSkills = () => Object.keys(DESIGN_SKILLS).filter((name) => existsSync(file(name)));

export function skillText(name: string) {
  if (!name || !(name in DESIGN_SKILLS)) return "";
  if (!existsSync(file(name))) throw new Error(`The design skill "${name}" is not installed on this computer.`);
  return readFileSync(file(name), "utf8").replace(/^---[\s\S]*?\n---\s*/, "").slice(0, 40_000);
}
