import { randomUUID } from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { NightContext } from "@/contracts/night-context";
import type { ProposalSet } from "@/contracts/proposal-set";
import type { Db } from "@/db/client";
import { groupMembers, nights, proposals, workflowRuns } from "@/db/schema";
import { can } from "@/domain/group";
import { transition, type NightEvent, type NightState } from "@/domain/night";
import { getMemberRole } from "@/groups/service";

// Night ids are uuids; anything else is an unknown Night, not a database error.
const isNightId = (id: string) => z.uuid().safeParse(id).success;

export type PlanNightResult =
  | { ok: true; id: string }
  | { ok: false; error: "not_found" | "forbidden" };

// Only the Group's organizer plans Nights; to anyone outside the Group it does not exist.
export async function planNight(
  db: Db,
  groupId: string,
  userId: string,
): Promise<PlanNightResult> {
  const role = await getMemberRole(db, groupId, userId);
  if (!role) return { ok: false, error: "not_found" };
  if (!can(role, "plan_night")) return { ok: false, error: "forbidden" };
  const [night] = await db.insert(nights).values({ groupId }).returning({ id: nights.id });
  return { ok: true, id: night.id };
}

// A Group's Nights, newest first; null when the user is not a member of the Group.
export async function listNights(db: Db, groupId: string, userId: string) {
  if (!(await getMemberRole(db, groupId, userId))) return null;
  return db
    .select({ id: nights.id, status: nights.status, createdAt: nights.createdAt })
    .from(nights)
    .where(eq(nights.groupId, groupId))
    .orderBy(desc(nights.createdAt));
}

// The Night and the user's role in its Group, or null when the user is not a member.
async function nightForMember(db: Db | Tx, id: string, userId: string) {
  if (!isNightId(id)) return null;
  const [night] = await db
    .select({
      id: nights.id,
      groupId: nights.groupId,
      status: nights.status,
      role: groupMembers.role,
    })
    .from(nights)
    .innerJoin(
      groupMembers,
      and(eq(groupMembers.groupId, nights.groupId), eq(groupMembers.userId, userId)),
    )
    .where(eq(nights.id, id));
  return night ?? null;
}

export async function isNightMember(db: Db, id: string, userId: string) {
  return (await nightForMember(db, id, userId)) !== null;
}

export async function getNight(db: Db, id: string, userId: string) {
  const night = await nightForMember(db, id, userId);
  if (!night) return null;
  const rows = await db
    .select()
    .from(proposals)
    .where(eq(proposals.nightId, id))
    .orderBy(asc(proposals.position));
  return { ...night, proposals: rows };
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function moveNight(
  tx: Tx,
  id: string,
  event: NightEvent | ((status: NightState) => NightEvent),
) {
  const [night] = await tx
    .select({ status: nights.status })
    .from(nights)
    .where(eq(nights.id, id))
    .for("update");
  if (!night) return { ok: false as const, error: "Night not found" };
  const result = transition(
    night.status,
    typeof event === "function" ? event(night.status) : event,
  );
  if (result.ok) {
    await tx
      .update(nights)
      .set({ status: result.state, updatedAt: new Date() })
      .where(eq(nights.id, id));
  }
  return result;
}

export type StartGenerationResult =
  | { ok: true; state: NightState }
  | { ok: false; error: string };

// collecting → generating (or generation_failed → generating on retry), records a workflow
// run, then calls n8n after commit (ADR 0002). If n8n can't be reached, the Night moves to
// generation_failed so the organizer can retry. Only the Group's organizer may start it.
export async function startGeneration(
  db: Db,
  nightId: string,
  userId: string,
  deps: { appBaseUrl: string; notifyN8n: (context: NightContext) => Promise<void> },
): Promise<StartGenerationResult> {
  const idempotencyKey = randomUUID();
  const moved = await db.transaction(async (tx): Promise<StartGenerationResult> => {
    const night = await nightForMember(tx, nightId, userId);
    if (!night) return { ok: false, error: "not_found" };
    if (!can(night.role, "generate_proposals")) return { ok: false, error: "forbidden" };
    const result = await moveNight(tx, nightId, (status) =>
      status === "generation_failed" ? "retry_generation" : "start_generation",
    );
    if (result.ok) {
      await tx
        .insert(workflowRuns)
        .values({ nightId, kind: "generate", idempotencyKey, attempts: 1 });
    }
    return result;
  });
  if (!moved.ok) return moved;

  try {
    await deps.notifyN8n({
      nightId,
      idempotencyKey,
      callbackUrl: new URL(`/api/internal/nights/${nightId}/proposals`, deps.appBaseUrl).href,
    });
    return moved;
  } catch (error) {
    const lastError = error instanceof Error ? error.message : String(error);
    return db.transaction(async (tx) => {
      // Only a run still pending failed; a callback may already have succeeded it.
      const failed = await tx
        .update(workflowRuns)
        .set({ status: "failed", lastError, updatedAt: new Date() })
        .where(
          and(
            eq(workflowRuns.idempotencyKey, idempotencyKey),
            eq(workflowRuns.status, "pending"),
          ),
        )
        .returning({ id: workflowRuns.id });
      if (failed.length === 0) return moved;
      const result = await moveNight(tx, nightId, "generation_exhausted");
      return result.ok ? result : moved;
    });
  }
}

export type StoreProposalsResult =
  | { status: "stored" }
  | { status: "duplicate" }
  | { status: "not_found" }
  | { status: "conflict"; error: string };

// Idempotent on the workflow run's key: a repeated callback stores nothing.
export async function storeProposals(
  db: Db,
  nightId: string,
  set: ProposalSet,
): Promise<StoreProposalsResult> {
  if (!isNightId(nightId)) return { status: "not_found" };
  return db.transaction(async (tx) => {
    const [run] = await tx
      .select({ id: workflowRuns.id, status: workflowRuns.status })
      .from(workflowRuns)
      .where(
        and(
          eq(workflowRuns.nightId, nightId),
          eq(workflowRuns.idempotencyKey, set.idempotencyKey),
          eq(workflowRuns.kind, "generate"),
        ),
      )
      .for("update");
    if (!run) return { status: "not_found" };
    if (run.status === "succeeded") return { status: "duplicate" };

    const moved = await moveNight(tx, nightId, "proposals_stored");
    if (!moved.ok) return { status: "conflict", error: moved.error };

    await tx.insert(proposals).values(
      set.proposals.map((p, position) => ({
        nightId,
        position,
        title: p.title,
        summary: p.summary,
        startAt: new Date(p.startAt),
        endAt: new Date(p.endAt),
        estCostPp: p.estCostPerPerson,
        venues: p.venues,
        weatherNote: p.weatherNote,
        rationale: p.rationale,
        source: p.source,
      })),
    );
    await tx
      .update(workflowRuns)
      .set({ status: "succeeded", lastError: null, updatedAt: new Date() })
      .where(eq(workflowRuns.id, run.id));
    return { status: "stored" };
  });
}
