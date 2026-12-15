"use server"

import { randomUUID } from "node:crypto"
import { argon2id, hash, verify } from "argon2"
import { MongoServerError } from "mongodb"
import { redirect } from "next/navigation"
import { z } from "zod"

import type { ActionResult } from "@/lib/types"
import {
  clearSession,
  createSession,
  getAccountOwner,
  usersCollection,
  usernameSchema,
} from "@/server/auth"
import { subscriptionOwnerFilter, subscriptionsCollection } from "@/server/subscriptions"

const credentials = z.object({
  username: usernameSchema,
  password: z
    .string()
    .refine((value) => [...value].length >= 12, "Use at least 12 characters.")
    .refine((value) => [...value].length <= 1024, "Use up to 1024 characters."),
})

function parseCredentials(formData: FormData) {
  return credentials.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  })
}

export async function signIn(
  _previous: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const invalid = { ok: false, message: "Invalid username or password." } as const
  const parsed = parseCredentials(formData)
  if (!parsed.success) {
    return invalid
  }
  const { username, password } = parsed.data
  let deletionPending: boolean
  try {
    const user = await usersCollection().findOne({ _id: username })
    if (!user) {
      // Keep the password hashing cost comparable when the username does not exist.
      await hash(password, { type: argon2id })
      return invalid
    }
    if (!(await verify(user.password_hash, password))) {
      return invalid
    }
    await createSession(user.username, user.createdAt, user.owner_key ?? null)
    deletionPending = user.deleting === true
  } catch {
    return { ok: false, message: "Sign-in is unavailable. Try again." }
  }
  redirect(deletionPending ? "/account" : "/subscriptions")
}

export async function register(
  _previous: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const parsed = parseCredentials(formData)
  if (!parsed.success) {
    const { username, password } = z.flattenError(parsed.error).fieldErrors
    const fieldErrors: Record<string, string> = {}
    if (username?.[0]) {
      fieldErrors.username = username[0]
    }
    if (password?.[0]) {
      fieldErrors.password = password[0]
    }
    return { ok: false, message: "Check your username and password.", fieldErrors }
  }
  const { username, password } = parsed.data
  const now = new Date()
  const ownerKey = randomUUID()
  try {
    await usersCollection().insertOne({
      _id: username,
      username,
      password_hash: await hash(password, { type: argon2id }),
      createdAt: now,
      updatedAt: now,
      owner_key: ownerKey,
    })
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return { ok: false, message: "That username is already taken." }
    }
    return { ok: false, message: "Could not create your account. Try again." }
  }
  await createSession(username, now, ownerKey)
  redirect("/subscriptions")
}

export async function signOut(): Promise<void> {
  await clearSession()
  redirect("/sign-in")
}

export async function deleteAccount(): Promise<ActionResult> {
  const account = await getAccountOwner()
  if (!account) {
    redirect("/sign-in")
  }
  try {
    const filter = {
      _id: account.username,
      createdAt: new Date(account.createdAt),
      owner_key: account.ownerKey,
    }
    const users = usersCollection()
    // Close the account to new subscription writes before deleting its data.
    const result = await users.updateOne(filter, { $set: { deleting: true } })
    if (result.matchedCount) {
      await subscriptionsCollection().deleteMany(subscriptionOwnerFilter(account))
      await users.deleteOne(filter)
    }
  } catch {
    return { ok: false, message: "Could not delete your account. Try again." }
  }
  await clearSession()
  redirect("/sign-in")
}
