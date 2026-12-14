import { MongoClient, type Db } from "mongodb";

declare global {
  // eslint-disable-next-line no-var
  var _examMongo: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var _examIndexes: Promise<void> | undefined;
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured");

  if (!global._examMongo) {
    global._examMongo = new MongoClient(uri).connect().catch((err) => {
      global._examMongo = undefined;
      throw err;
    });
  }
  const client = await global._examMongo;
  const db = client.db(process.env.MONGODB_DB || "exam_portal");

  if (!global._examIndexes) {
    global._examIndexes = Promise.all([
      db.collection("questions").createIndex({ paper: 1, createdAt: -1 }),
      db.collection("attempts").createIndex({ employeeId: 1, paper: 1 }),
      db.collection("attempts").createIndex({ status: 1, paper: 1 }),
      db.collection("attempts").createIndex({ startedAt: -1 }),
      db.collection("live_sessions").createIndex({ attemptId: 1, createdAt: -1 }),
      db.collection("live_sessions").createIndex({ createdAt: 1 }, { expireAfterSeconds: 300 }),
    ])
      .then(() => undefined)
      .catch(() => {
        global._examIndexes = undefined;
      });
  }
  return db;
}
