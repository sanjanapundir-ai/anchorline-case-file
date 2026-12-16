import { timingSafeEqual } from "node:crypto";

/** Bearer check for scheduled and watchdog calls. Fails closed if the secret is unset. */
export function bearerOk(req: Request, secret: string | undefined): boolean {
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
