"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CATEGORY_NAMES } from "@/lib/site-category";
import type { Result } from "@/lib/studio-actions";
import { toUrl, urlKey } from "@/lib/urls";

/** Your own choice of category for a website. It wins over the one found by the analysis; an empty choice goes back to the found one. */
export async function setCategoryAction(website: string, category: string): Promise<Result> {
  await requireUser();
  const url = toUrl(website);
  if (!url) return { ok: false, message: "That business has no website." };
  const key = `category:${urlKey(url)}`;
  if (!category) {
    await db.setting.deleteMany({ where: { key } });
  } else {
    if (!CATEGORY_NAMES.includes(category)) return { ok: false, message: "Choose a category from the list." };
    await db.setting.upsert({ where: { key }, create: { key, value: category }, update: { value: category } });
  }
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: category ? `Category set to ${category}.` : "Back to the category found by the analysis." };
}
