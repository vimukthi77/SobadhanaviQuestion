import { MongoClient, type Db } from "mongodb";

declare global {
  // eslint-disable-next-line no-var
  var _sobaMongo: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var _sobaIndexes: Promise<void> | undefined;
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured");

  if (!global._sobaMongo) {
    global._sobaMongo = new MongoClient(uri).connect().catch((err) => {
      global._sobaMongo = undefined;
      throw err;
    });
  }
  const client = await global._sobaMongo;
  const db = client.db(process.env.MONGODB_DB || "sobadhanavi_question");

  if (!global._sobaIndexes) {
    global._sobaIndexes = Promise.all([
      db.collection("questions").createIndex({ paper: 1, createdAt: -1 }),
      db.collection("attempts").createIndex({ employeeId: 1, paper: 1 }),
      db.collection("attempts").createIndex({ status: 1, paper: 1 }),
      db.collection("attempts").createIndex({ startedAt: -1 }),
    ])
      .then(() => undefined)
      .catch(() => {
        global._sobaIndexes = undefined;
      });
  }
  return db;
}
