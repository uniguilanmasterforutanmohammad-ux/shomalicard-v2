import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { slugify } from "../../common/utils/slug.util";
import { CreateCityDto, UpdateCityDto } from "./dto/city.dto";

const citySelect = {
  id: true,
  slug: true,
  name: true,
  province: true,
  isActive: true,
  sortOrder: true,
} as const;

@Injectable()
export class CitiesService {
  constructor(private readonly prisma: PrismaService) {}

  findPublic() {
    return this.prisma.city.findMany({
      where: { isActive: true },
      select: citySelect,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }

  findAll() {
    return this.prisma.city.findMany({
      select: {
        ...citySelect,
        _count: { select: { businesses: { where: { deletedAt: null } } } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }

  create(dto: CreateCityDto) {
    return this.prisma.city.create({
      data: {
        name: dto.name.trim(),
        slug: slugify(dto.name),
        province: dto.province?.trim() || null,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
      select: citySelect,
    });
  }

  async update(id: string, dto: UpdateCityDto) {
    await this.assertExists(id);
    return this.prisma.city.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        province: dto.province === undefined ? undefined : dto.province.trim() || null,
        isActive: dto.isActive,
        sortOrder: dto.sortOrder,
      },
      select: citySelect,
    });
  }

  async remove(id: string) {
    await this.assertExists(id);
    const used = await this.prisma.business.count({
      where: { cityId: id, deletedAt: null },
    });
    if (used > 0) {
      throw new ConflictException(
        "این شهر برای کسب‌وکارها استفاده می‌شود و قابل حذف نیست",
      );
    }
    await this.prisma.city.delete({ where: { id } });
    return { id };
  }

  private async assertExists(id: string): Promise<void> {
    const city = await this.prisma.city.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!city) {
      throw new NotFoundException("شهر یافت نشد");
    }
  }
}
