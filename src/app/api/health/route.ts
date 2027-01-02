import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      service: "educatech.my.id",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("GET /api/health database error:", err);
    return NextResponse.json(
      {
        status: "degraded",
        service: "educatech.my.id",
        database: "disconnected",
      },
      { status: 503 }
    );
  }
}
