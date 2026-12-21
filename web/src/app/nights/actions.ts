"use server";

import { notFound } from "next/navigation";
import { refresh } from "next/cache";
import { requireUser } from "@/auth/session";
import { getEnv } from "@/config/env";
import { getDb } from "@/db";
import { n8nWebhook } from "@/n8n/client";
import { startGeneration } from "@/nights/service";

export async function generateProposals(nightId: string) {
  const user = await requireUser(`/nights/${nightId}`);
  const env = getEnv();
  const callN8n = n8nWebhook({
    baseUrl: env.N8N_WEBHOOK_BASE_URL,
    secret: env.N8N_SIGNING_SECRET,
  });
  const result = await startGeneration(getDb().db, nightId, user.id, {
    appBaseUrl: env.APP_BASE_URL,
    notifyN8n: (context) => callN8n("night-generate", context),
  });
  if (!result.ok && result.error === "not_found") notFound();
  if (!result.ok && result.error === "forbidden") {
    throw new Error("Only the organizer can generate plans.");
  }
  refresh();
}
