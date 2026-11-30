import "server-only";

import { MongoClient, type Db } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

function getClientPromise(): Promise<MongoClient> {
  if (globalForMongo.mongoClientPromise) {
    return globalForMongo.mongoClientPromise;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required to connect to MongoDB.");
  }

  const client = new MongoClient(uri, {
    appName: "make-my-marriage",
    maxPoolSize: 10,
  });

  globalForMongo.mongoClientPromise = client.connect().catch((error: unknown) => {
    globalForMongo.mongoClientPromise = undefined;
    throw error;
  });

  return globalForMongo.mongoClientPromise;
}

export async function getDatabase(): Promise<Db> {
  const databaseName = process.env.MONGODB_DB_NAME;
  if (!databaseName) {
    throw new Error("MONGODB_DB_NAME is required to select the application database.");
  }

  const client = await getClientPromise();
  return client.db(databaseName);
}
