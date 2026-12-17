"use server";

import { requireUser } from "@/lib/auth";
import { citiesOf, statesOf } from "@/lib/places";

export async function statesAction(country: string) {
  await requireUser();
  return statesOf(String(country));
}

export async function citiesAction(country: string, state: string) {
  await requireUser();
  return citiesOf(String(country), String(state));
}
