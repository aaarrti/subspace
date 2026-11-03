import "server-only"

import { createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cache } from "react"
import { z } from "zod"

import type { UserProfile } from "@/lib/types"
import { getDb } from "@/server/db"

const cookieName = "subscription_session"
const defaultSessionMaxAge = 7 * 24 * 60 * 60

export const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/, "Enter a valid username (3–32 characters).")
  .toLowerCase()

type UserDocument = {
  _id: string
  username: string
  password_hash: string
  createdAt: Date
  updatedAt: Date
  owner_key?: string | null
  deleting?: boolean
}

type Account = UserProfile & { ownerKey: string | null; deleting: boolean }

const sessionSchema = z.object({
  username: usernameSchema,
  createdAt: z.number().int(),
  ownerKey: z.uuid().nullable(),
  expiresAt: z.number().int(),
})

export function usersCollection() {
  return getDb().collection<UserDocument>("users")
}

function sign(payload: string) {
  const secret = process.env.SESSION_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 bytes.")
  }
  return createHmac("sha256", secret).update(payload).digest()
}

export async function createSession(username: string, createdAt: Date, ownerKey: string | null) {
  const maxAge = Number(process.env.SESSION_MAX_AGE_SECONDS ?? defaultSessionMaxAge)
  const expiresAt = Math.floor(Date.now() / 1000) + maxAge
  if (!Number.isSafeInteger(maxAge) || maxAge <= 0 || !Number.isSafeInteger(expiresAt)) {
    throw new Error("SESSION_MAX_AGE_SECONDS must be a positive whole number of seconds.")
  }
  const session = sessionSchema.parse({
    username,
    createdAt: createdAt.getTime(),
    ownerKey,
    expiresAt,
  })
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url")
  const signature = sign(payload).toString("base64url")
  const cookieStore = await cookies()
  cookieStore.set(cookieName, `${payload}.${signature}`, {
    httpOnly: true,
    secure: process.env.SESSION_COOKIE_SECURE !== "false",
    sameSite: "lax",
    path: "/",
    maxAge,
  })
}

export async function clearSession() {
  const cookieStore = await cookies()
  cookieStore.delete(cookieName)
}

export const getAccountOwner = cache(async function getAccountOwner(): Promise<Account | null> {
  const value = (await cookies()).get(cookieName)?.value
  const parts = value?.match(/^([A-Za-z0-9_-]{1,400})\.([A-Za-z0-9_-]{43})$/)
  if (!parts || parts[0] !== value) {
    return null
  }
  const [, payload, signature] = parts
  const expected = sign(payload).toString("base64url")
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return null
  }

  let decoded: unknown
  try {
    decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
  } catch {
    return null
  }
  const session = sessionSchema.safeParse(decoded)
  if (!session.success || session.data.expiresAt <= Math.floor(Date.now() / 1000)) {
    return null
  }

  const user = await usersCollection().findOne(
    {
      _id: session.data.username,
      createdAt: new Date(session.data.createdAt),
      owner_key: session.data.ownerKey,
    },
    { projection: { username: 1, createdAt: 1, updatedAt: 1, owner_key: 1, deleting: 1 } }
  )
  if (!user) {
    return null
  }
  return {
    username: user.username,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    ownerKey: user.owner_key ?? null,
    deleting: user.deleting === true,
  }
})

export async function requireAccount(): Promise<UserProfile & { ownerKey: string | null }> {
  const account = await getAccountOwner()
  if (!account) {
    redirect("/sign-in")
  }
  if (account.deleting) {
    redirect("/account")
  }
  return account
}

export async function requireViewer(): Promise<UserProfile> {
  const account = await requireAccount()
  return {
    username: account.username,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  }
}
