import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getRequestSession } from "@/lib/request-session";
import { consumeSecurityRateLimit } from "@/modules/auth/rate-limit";
import { privateVideoRuntime } from "@/modules/private-storage/video-runtime";
import { createPrivateVideoPreview } from "@/modules/private-storage/video-preview";
import { createPrivateVideoPreviewResponse } from "@/modules/private-storage/video-preview-response";

type Context = { params: Promise<{ evidenceId: string }> };
const headers = { "Cache-Control": "private, no-store" };
let active = 0;

async function play(request: NextRequest, context: Context) {
  const session = await getRequestSession(request);
  if (!session) return new Response(null, { status: 401, headers });
  const { evidenceId } = await context.params;
  if (!z.uuid().safeParse(evidenceId).success) return new Response(null, { status: 404, headers });
  const runtime = privateVideoRuntime();
  if (!runtime) return new Response(null, { status: 503, headers });
  const limit = await consumeSecurityRateLimit("inspection-video:playback", session.userId, 180, 60_000);
  if (!limit.allowed || active >= 4) return new Response(null, { status: 429, headers: { ...headers, "Retry-After": String(Math.max(1, limit.retryAfterSeconds)) } });

  active++;
  try {
    const respond = createPrivateVideoPreviewResponse(createPrivateVideoPreview(prisma, runtime.store));
    return await respond({ sessionId: session.sessionId, evidenceId, artifact: "video", method: request.method, range: request.headers.get("range"), ifRange: request.headers.get("if-range") });
  } finally {
    active--;
  }
}

export function GET(request: NextRequest, context: Context) {
  return play(request, context);
}

export function HEAD(request: NextRequest, context: Context) {
  return play(request, context);
}
