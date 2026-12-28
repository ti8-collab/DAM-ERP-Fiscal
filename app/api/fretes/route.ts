import { NextRequest, NextResponse } from "next/server";
import { listFreights, upsertFreights } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const records = listFreights();
    return NextResponse.json({ value: records, Count: records.length });
  } catch (error) {
    console.error("GET /api/fretes:", error);
    return NextResponse.json({ error: "Não foi possível consultar os fretes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Origem da requisição não autorizada." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const result = upsertFreights(body?.value);
    return NextResponse.json({ ...result, Count: result.records.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível importar os fretes.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
