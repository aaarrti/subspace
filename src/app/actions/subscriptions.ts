"use server"

import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import type { ActionResult, SubscriptionWrite } from "@/lib/types"
import { requireAccount, usersCollection } from "@/server/auth"
import {
  subscriptionId,
  subscriptionOwnerFilter,
  subscriptionsCollection,
  subscriptionWrite,
} from "@/server/subscriptions"

const notFound = { ok: false, message: "Subscription not found." } satisfies ActionResult

async function writeSubscription(
  write: (account: Awaited<ReturnType<typeof requireAccount>>) => Promise<boolean>,
  failureMessage: string
): Promise<ActionResult> {
  const account = await requireAccount()
  try {
    if (!(await write(account))) {
      return notFound
    }
  } catch {
    return { ok: false, message: failureMessage }
  }
  revalidatePath("/subscriptions")
  return { ok: true }
}

function invalidWrite(error: z.ZodError): ActionResult {
  const fieldErrors: Record<string, string> = {}
  for (const issue of error.issues) {
    if (typeof issue.path[0] === "string") {
      fieldErrors[issue.path[0]] ??= issue.message
    }
  }
  return { ok: false, message: "Check the subscription details.", fieldErrors }
}

export async function createSubscription(write: SubscriptionWrite): Promise<ActionResult> {
  const parsed = subscriptionWrite.safeParse(write)
  if (!parsed.success) {
    return invalidWrite(parsed.error)
  }

  return writeSubscription(async (account) => {
    const id = randomUUID().replaceAll("-", "")
    const collection = subscriptionsCollection()
    await collection.insertOne({
      _id: id,
      owner_uid: account.username,
      ...(account.ownerKey === null ? {} : { owner_key: account.ownerKey }),
      ...parsed.data,
    })

    // Account deletion may have already swept the collection while this write was in flight.
    const stillActive = await usersCollection().findOne(
      {
        _id: account.username,
        owner_key: account.ownerKey,
        createdAt: new Date(account.createdAt),
        deleting: { $ne: true },
      },
      { projection: { _id: 1 } }
    )
    if (!stillActive) {
      await collection.deleteOne({ _id: id, ...subscriptionOwnerFilter(account) })
    }
    return Boolean(stillActive)
  }, "Could not add the subscription.")
}

export async function updateSubscription(
  id: string,
  write: SubscriptionWrite
): Promise<ActionResult> {
  if (!subscriptionId.safeParse(id).success) {
    return notFound
  }
  const parsed = subscriptionWrite.safeParse(write)
  if (!parsed.success) {
    return invalidWrite(parsed.error)
  }

  return writeSubscription(async (account) => {
    const result = await subscriptionsCollection().updateOne(
      { _id: id, ...subscriptionOwnerFilter(account) },
      { $set: parsed.data }
    )
    return result.matchedCount > 0
  }, "Could not update the subscription.")
}

export async function deleteSubscription(id: string): Promise<ActionResult> {
  if (!subscriptionId.safeParse(id).success) {
    return notFound
  }

  return writeSubscription(async (account) => {
    const result = await subscriptionsCollection().deleteOne({
      _id: id,
      ...subscriptionOwnerFilter(account),
    })
    return result.deletedCount > 0
  }, "Could not delete the subscription.")
}

export async function setAnalysisExclusion(id: string, excluded: boolean): Promise<ActionResult> {
  if (!subscriptionId.safeParse(id).success) {
    return notFound
  }
  if (typeof excluded !== "boolean") {
    return { ok: false, message: "Choose whether to exclude this subscription." }
  }

  return writeSubscription(async (account) => {
    const result = await subscriptionsCollection().updateOne(
      { _id: id, ...subscriptionOwnerFilter(account) },
      { $set: { excludedFromAnalysis: excluded } }
    )
    return result.matchedCount > 0
  }, "Could not update the subscription.")
}
