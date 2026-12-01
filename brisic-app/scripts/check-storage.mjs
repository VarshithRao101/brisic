// Checks Brisic's storage end to end, the way the app uses it: signed upload link → upload with
// the website's Origin → exists → signed download with a Range (seeking) → delete. Prints no keys.
//
//   node --env-file=.env.local scripts/check-storage.mjs
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const { NEON_S3_ENDPOINT, NEON_S3_REGION, NEON_S3_ACCESS_KEY_ID, NEON_S3_SECRET_ACCESS_KEY } = process.env;
const Bucket = process.env.NEON_S3_BUCKET || "brisic-media";
const s3 = new S3Client({
  endpoint: NEON_S3_ENDPOINT, region: NEON_S3_REGION || "us-east-1", forcePathStyle: true,
  credentials: { accessKeyId: NEON_S3_ACCESS_KEY_ID, secretAccessKey: NEON_S3_SECRET_ACCESS_KEY },
});
const Key = `checks/storage-check-${Date.now()}.txt`;
const body = "Brisic storage check: " + new Date().toISOString();
const origin = "https://brisic.netlify.app";
const step = (name, ok, extra = "") => console.log(`${ok ? "OK  " : "FAIL"} ${name}${extra ? " · " + extra : ""}`);

const put = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentType: "text/plain" }), { expiresIn: 600 });
const pre = await fetch(put, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type" } });
step("browser upload allowed (CORS preflight)", pre.ok && pre.headers.get("access-control-allow-origin") === origin, `HTTP ${pre.status}`);
const up = await fetch(put, { method: "PUT", headers: { "Content-Type": "text/plain", Origin: origin }, body });
step("upload with signed link", up.ok, `HTTP ${up.status}`);
const head = await s3.send(new HeadObjectCommand({ Bucket, Key })).catch(() => null);
step("file exists", !!head, head ? `${head.ContentLength} bytes` : "");
const get = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 600 });
const full = await fetch(get, { headers: { Origin: origin } });
const text = await full.text();
step("download with signed link", full.ok && text === body, `HTTP ${full.status}`);
const part = await fetch(get, { headers: { Range: "bytes=0-5", Origin: origin } });
step("seeking (Range request)", part.status === 206 && (await part.text()) === body.slice(0, 6), `HTTP ${part.status}`);
await s3.send(new DeleteObjectCommand({ Bucket, Key }));
const gone = await s3.send(new HeadObjectCommand({ Bucket, Key })).then(() => false).catch(() => true);
step("delete", gone);
