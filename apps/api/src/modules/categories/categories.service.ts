import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { slugify } from "../../common/utils/slug.util";
import { CreateCategoryDto, UpdateCategoryDto } from "./dto/category.dto";

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const categories = await this.prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        icon: true,
        sortOrder: true,
        _count: {
          select: { businesses: { where: { deletedAt: null } } },
        },
      },
    });

    return categories.map(({ _count, ...category }) => ({
      ...category,
      count: _count.businesses,
    }));
  }

  create(dto: CreateCategoryDto) {
    return this.prisma.category.create({
      data: {
        name: dto.name.trim(),
        slug: slugify(dto.name),
        icon: dto.icon?.trim() || null,
        sortOrder: dto.sortOrder ?? 0,
      },
      select: { id: true, slug: true, name: true, icon: true, sortOrder: true },
    });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.assertExists(id);
    return this.prisma.category.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        icon: dto.icon === undefined ? undefined : dto.icon.trim() || null,
        sortOrder: dto.sortOrder,
      },
      select: { id: true, slug: true, name: true, icon: true, sortOrder: true },
    });
  }

  async remove(id: string) {
    await this.assertExists(id);
    const used = await this.prisma.business.count({
      where: { categoryId: id, deletedAt: null },
    });
    if (used > 0) {
      throw new ConflictException(
        "این دسته‌بندی برای کسب‌وکارها استفاده می‌شود و قابل حذف نیست",
      );
    }
    await this.prisma.category.delete({ where: { id } });
    return { id };
  }

  private async assertExists(id: string): Promise<void> {
    const category = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!category) {
      throw new NotFoundException("دسته‌بندی یافت نشد");
    }
  }
}
