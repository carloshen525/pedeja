import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { ContactService } from "@/services/server/contacts";
import { WhatsAppService } from "@/services/server/whatsapp";

export const dynamic = "force-dynamic";

export const POST = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const local = await ContactService.syncLocalBase(user.companyId);

  const instances = await prisma.whatsAppInstance.findMany({
    where: { companyId: user.companyId, status: "CONNECTED" },
    select: { id: true, name: true },
  });

  const instanceResults: Array<{
    id: string;
    name: string;
    ok: boolean;
    error?: string;
    contactsSynced?: number;
    chatsSynced?: number;
    messagesSynced?: number;
  }> = [];

  for (const instance of instances) {
    try {
      const summary = await WhatsAppService.sync(user.companyId, instance.id);
      instanceResults.push({
        id: instance.id,
        name: instance.name,
        ok: true,
        contactsSynced: summary.contactsSynced,
        chatsSynced: summary.chatsSynced,
        messagesSynced: summary.messagesSynced,
      });
    } catch (error) {
      instanceResults.push({
        id: instance.id,
        name: instance.name,
        ok: false,
        error: error instanceof Error ? error.message : "Falha ao sincronizar instância.",
      });
    }
  }

  const summary = await ContactService.getSummary(user.companyId);
  return NextResponse.json({
    local,
    instances: instanceResults,
    summary,
  });
});
