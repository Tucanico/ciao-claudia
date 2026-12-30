import { after } from "next/server";
import { MongoClient } from "mongodb";
import { v2 as cloudinary } from "cloudinary";
import { handleStatus, StatusError } from "@/lib/status";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { env } = process;
  let client: MongoClient | undefined;
  let connection: Promise<MongoClient> | undefined;

  const database = async () => {
    if (!env.MONGODB_URI) throw new StatusError("not_configured");
    // Just under the check's own limit, so the driver's error, which says what
    // went wrong, arrives before a bare timeout.
    client ??= new MongoClient(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 3500,
    });
    // One shared attempt: when several run at once, the first to fail closes the
    // connection and the others only report that it was closed.
    connection ??= client.connect();
    return (await connection).db("claudiate");
  };

  const response = await handleStatus(request, {
    env,
    services: {
      pingDatabase: async () => (await database()).command({ ping: 1 }),
      countStories: async () =>
        (await database()).collection("stories").countDocuments(),
      countPhotos: async () =>
        (await database()).collection("gallery").countDocuments(),
      cloudinaryUsage: async () => {
        const cloud_name = env.CLOUDINARY_CLOUD_NAME;
        const api_key = env.CLOUDINARY_API_KEY;
        const api_secret = env.CLOUDINARY_API_SECRET;
        if (!cloud_name || !api_key || !api_secret) {
          throw new StatusError("not_configured");
        }
        return cloudinary.api.usage({
          cloud_name,
          api_key,
          api_secret,
          timeout: 4000,
        });
      },
    },
  });

  // Closing a connection that hangs must not delay the answer.
  after(() => client?.close().catch(() => {}));
  return response;
}
