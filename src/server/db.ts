import "server-only"

import { MongoClient, type Db } from "mongodb"

let database: Db | undefined

export function getDb(): Db {
  if (!database) {
    const uri = process.env.MONGODB_URI
    // Firestore and local MongoDB use direct connections. Keep SRV disabled on driver 6.x.
    if (!uri?.startsWith("mongodb://")) {
      throw new Error("MONGODB_URI must be a mongodb:// connection string")
    }

    try {
      database = new MongoClient(uri).db()
    } catch {
      throw new Error("MONGODB_URI is invalid")
    }
  }

  return database
}
