import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const c = await db();
    const r = await c.execute("SELECT COUNT(*) AS n FROM stories");
    return Response.json({ ok: true, stories: Number(r.rows[0].n) });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
