import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import type { ChabokanAiConfig } from "../../config/configuration";
import { CreateAiModelDto, UpdateAiModelDto } from "./dto/ai-model.dto";

const PROVIDER = "CHABOKAN";

@Injectable()
export class AiModelsService implements OnModuleInit {
  private readonly chabokan: ChabokanAiConfig;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.chabokan = config.getOrThrow<ChabokanAiConfig>("chabokanAi");
  }

  async onModuleInit(): Promise<void> {
    const count = await this.prisma.aiModel
      .count({ where: { provider: PROVIDER } })
      .catch(() => 0);
    if (count > 0) {
      return;
    }
    await this.prisma.aiModel
      .create({
        data: {
          provider: PROVIDER,
          modelId: this.chabokan.defaultModel,
          displayName: this.displayNameFor(this.chabokan.defaultModel),
          isActive: true,
          isDefault: true,
          sortOrder: 0,
        },
      })
      .catch(() => undefined);
  }

  listAll() {
    return this.prisma.aiModel.findMany({
      orderBy: [
        { provider: "asc" },
        { isDefault: "desc" },
        { sortOrder: "asc" },
        { createdAt: "asc" },
      ],
    });
  }

  listActive() {
    return this.prisma.aiModel.findMany({
      where: { provider: PROVIDER, isActive: true },
      orderBy: [
        { isDefault: "desc" },
        { sortOrder: "asc" },
        { createdAt: "asc" },
      ],
    });
  }

  findActive() {
    return this.prisma.aiModel.findFirst({
      where: { provider: PROVIDER, isActive: true },
      orderBy: [
        { isDefault: "desc" },
        { sortOrder: "asc" },
        { createdAt: "asc" },
      ],
    });
  }

  async resolveActive() {
    const model = await this.findActive();
    if (!model) {
      throw new ServiceUnavailableException(
        "هیچ مدل هوش مصنوعی فعالی در پنل ادمین تعریف نشده است",
      );
    }
    return model;
  }

  async create(dto: CreateAiModelDto) {
    const modelId = dto.modelId.trim();
    const existing = await this.prisma.aiModel.findUnique({
      where: { provider_modelId: { provider: PROVIDER, modelId } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException("این مدل قبلاً اضافه شده است");
    }
    const total = await this.prisma.aiModel.count({
      where: { provider: PROVIDER },
    });
    const isDefault = Boolean(dto.isDefault) || total === 0;
    const isActive = dto.isActive ?? true;
    return this.prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.aiModel.updateMany({
          where: { provider: PROVIDER, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.aiModel.create({
        data: {
          provider: PROVIDER,
          modelId,
          displayName: dto.displayName.trim(),
          baseUrl: dto.baseUrl?.trim() || null,
          isActive,
          isDefault: isDefault && isActive,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
    });
  }

  async update(id: string, dto: UpdateAiModelDto) {
    const current = await this.prisma.aiModel.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException("مدل هوش مصنوعی یافت نشد");
    }
    const nextModelId = dto.modelId?.trim() ?? current.modelId;
    if (nextModelId !== current.modelId) {
      const duplicate = await this.prisma.aiModel.findUnique({
        where: { provider_modelId: { provider: PROVIDER, modelId: nextModelId } },
        select: { id: true },
      });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException("این مدل قبلاً اضافه شده است");
      }
    }
    const nextActive = dto.isActive ?? current.isActive;
    const requestedDefault = dto.isDefault ?? current.isDefault;
    const nextDefault = nextActive && requestedDefault;
    return this.prisma.$transaction(async (tx) => {
      if (nextDefault) {
        await tx.aiModel.updateMany({
          where: { provider: PROVIDER, isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.aiModel.update({
        where: { id },
        data: {
          modelId: nextModelId,
          displayName: dto.displayName?.trim() ?? current.displayName,
          baseUrl:
            dto.baseUrl === undefined
              ? current.baseUrl
              : dto.baseUrl.trim() || null,
          isActive: nextActive,
          isDefault: nextDefault,
          sortOrder: dto.sortOrder ?? current.sortOrder,
        },
      });
    });
  }

  private displayNameFor(modelId: string): string {
    if (modelId.toLowerCase().includes("deepseek")) {
      return "DeepSeek V4.1 Flash";
    }
    return modelId;
  }
}
