import { AwsClient } from "aws4fetch";

function config() {
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION } = process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    throw new Error("Photo storage is not set up yet.");
  }
  return {
    base: `${S3_ENDPOINT.replace(/\/$/, "")}/${S3_BUCKET}`,
    client: new AwsClient({
      accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY,
      region: S3_REGION || "auto", service: "s3",
    }),
  };
}

/** A temporary link to one private file. */
export async function signView(key: string) {
  const { base, client } = config();
  const signed = await client.sign(`${base}/${key}?X-Amz-Expires=7200`, { aws: { signQuery: true } });
  return signed.url;
}

/** A temporary link that accepts exactly this type and size, and nothing else. */
export async function signUpload(key: string, type: string, size: number) {
  const { base, client } = config();
  const signed = await client.sign(`${base}/${key}?X-Amz-Expires=600`, {
    method: "PUT",
    headers: { "content-type": type, "content-length": String(size) },
    aws: { signQuery: true, allHeaders: true },
  });
  return signed.url;
}

export async function deleteFiles(keys: string[]) {
  const { base, client } = config();
  await Promise.all(keys.map(async (key) => {
    const res = await client.fetch(`${base}/${key}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) console.error("Could not delete a file:", res.status);
  }));
}
