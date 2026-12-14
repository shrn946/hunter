// Client and demo operations. Shared by the web app and, later, the CLI.
import { Prisma, type PrismaClient } from "@prisma/client";
import type { z } from "zod";
import type { ClientInput, DemoInput } from "./validation";

function clientData({ originalSite, socialLinks, ...rest }: z.output<typeof ClientInput>) {
  return { ...rest, socialLinks, originalSite: originalSite ? { notes: originalSite } : Prisma.DbNull };
}

const log = (db: Prisma.TransactionClient, userId: string | null, action: string, name: string, clientId?: string) =>
  db.activityLog.create({ data: { userId, action, clientId, detail: { name } } });

export function saveClient(db: PrismaClient, userId: string | null, data: z.output<typeof ClientInput>, id?: string) {
  return db.$transaction(async (tx) => {
    const client = id
      ? await tx.client.update({ where: { id }, data: clientData(data) })
      : await tx.client.create({ data: clientData(data) });
    await log(tx, userId, id ? "client updated" : "client created", client.businessName, client.id);
    return client;
  });
}

export function deleteClient(db: PrismaClient, userId: string | null, id: string) {
  return db.$transaction(async (tx) => {
    const client = await tx.client.delete({ where: { id } });
    await log(tx, userId, "client deleted", client.businessName);
  });
}

export function saveDemo(db: PrismaClient, userId: string | null, data: z.output<typeof DemoInput>, id?: string) {
  return db.$transaction(async (tx) => {
    const demo = id ? await tx.demo.update({ where: { id }, data }) : await tx.demo.create({ data });
    // A client with a demo link is no longer just "New".
    if (demo.demoUrl) await tx.client.updateMany({ where: { id: demo.clientId, status: "NEW" }, data: { status: "DEMO_CREATED" } });
    await log(tx, userId, id ? "demo updated" : "demo created", demo.title, demo.clientId);
    return demo;
  });
}

export function deleteDemo(db: PrismaClient, userId: string | null, id: string) {
  return db.$transaction(async (tx) => {
    const demo = await tx.demo.delete({ where: { id } });
    await log(tx, userId, "demo deleted", demo.title, demo.clientId);
  });
}
