import type { CampaignTemplate } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import type {
  CampaignTemplateDTO,
  CampaignTemplateInput,
} from "@/types/marketing-intelligent";

export function toTemplateDTO(template: CampaignTemplate): CampaignTemplateDTO {
  return {
    id: template.id,
    name: template.name,
    description: template.description,
    body: template.body,
    active: template.active,
    createdAt: template.createdAt.toISOString(),
    updatedAt: template.updatedAt.toISOString(),
  };
}

export class CampaignTemplateService {
  static async list(companyId: string): Promise<CampaignTemplateDTO[]> {
    const templates = await prisma.campaignTemplate.findMany({
      where: { companyId },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    });
    return templates.map(toTemplateDTO);
  }

  static async get(companyId: string, id: string): Promise<CampaignTemplate> {
    const template = await prisma.campaignTemplate.findFirst({
      where: { id, companyId },
    });
    if (!template) {
      throw new ApiError(404, "Modelo de mensagem não encontrado.", "TEMPLATE_NOT_FOUND");
    }
    return template;
  }

  static async create(
    companyId: string,
    input: CampaignTemplateInput,
  ): Promise<CampaignTemplateDTO> {
    const duplicate = await prisma.campaignTemplate.findFirst({
      where: { companyId, name: input.name.trim() },
      select: { id: true },
    });
    if (duplicate) {
      throw new ApiError(409, "Já existe um modelo com este nome.", "TEMPLATE_NAME_IN_USE");
    }
    const template = await prisma.campaignTemplate.create({
      data: {
        companyId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        body: input.body.trim(),
        active: input.active ?? true,
      },
    });
    return toTemplateDTO(template);
  }

  static async update(
    companyId: string,
    id: string,
    input: Partial<CampaignTemplateInput>,
  ): Promise<CampaignTemplateDTO> {
    const current = await CampaignTemplateService.get(companyId, id);
    if (input.name !== undefined && input.name.trim() !== current.name) {
      const duplicate = await prisma.campaignTemplate.findFirst({
        where: { companyId, name: input.name.trim(), id: { not: current.id } },
        select: { id: true },
      });
      if (duplicate) {
        throw new ApiError(409, "Já existe um modelo com este nome.", "TEMPLATE_NAME_IN_USE");
      }
    }
    const updated = await prisma.campaignTemplate.update({
      where: { id: current.id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description?.trim() || null }
          : {}),
        ...(input.body !== undefined ? { body: input.body.trim() } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    return toTemplateDTO(updated);
  }

  static async remove(companyId: string, id: string): Promise<void> {
    const current = await CampaignTemplateService.get(companyId, id);
    await prisma.campaignTemplate.delete({ where: { id: current.id } });
  }
}
