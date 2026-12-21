import { hasValidAdminSession } from "@/lib/admin-auth";
import { deskRead, deskWrite, Invalid } from "@/lib/crm-desk";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(req: Request, write: boolean) {
  if (!(await hasValidAdminSession()))
    return json({ error: "請重新登入管理後台" }, 401);
  try {
    if (!write) {
      const id = new URL(req.url).searchParams.get("id") || "0";
      if (!/^\d+$/.test(id)) throw new Invalid("編號錯誤");
      return json(await deskRead(Number(id)));
    }
    if (
      req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
      ["cross-site", "same-site"].includes(
        req.headers.get("sec-fetch-site") || "",
      )
    )
      return json({ error: "請從後台操作" }, 403);
    if (process.env.JOURDENESS_DEV_SANDBOX === "true")
      return json({ error: "沙盒暫停寫入" }, 403);
    const text = await req.text();
    if (text.length > 150000) return json({ error: "資料過長" }, 413);
    const result = await deskWrite(JSON.parse(text));
    return result
      ? json({ id: String(result.id) })
      : json({ error: "紀錄已異動，請重新整理後再操作。" }, 409);
  } catch (e) {
    return e instanceof Invalid
      ? json({ error: e.message }, 400)
      : json(
          { error: "操作失敗，請重新整理確認資料或檢查 migration 021。" },
          500,
        );
  }
}
export async function GET(req: Request) {
  return handle(req, false);
}
export async function POST(req: Request) {
  return handle(req, true);
}
