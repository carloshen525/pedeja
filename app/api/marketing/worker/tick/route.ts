import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { runCampaignWorkerTick } from "@/services/server/campaign-worker";

export const dynamic = "force-dynamic";

const tickSchema = z.object({
  campaignId: z.string().trim().max(60).optional(),
  batchSize: z.coerce.number().int().min(1).max(100).optional(),
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  let input: z.infer<typeof tickSchema> = {};
  try {
    input = await parseJson(request, tickSchema);
  } catch {
    input = {};
  }
  const summary = await runCampaignWorkerTick({
    campaignId: input.campaignId,
    companyId: user.companyId,
    batchSize: input.batchSize,
  });
  return NextResponse.json({ summary });
});
