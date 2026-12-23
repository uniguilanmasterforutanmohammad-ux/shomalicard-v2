import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { Prisma } from "../../generated/prisma/client";
import { UpdateProfileDto } from "./dto/update-profile.dto";

const profileSelect = {
  id: true,
  email: true,
  phone: true,
  nationalId: true,
  fullName: true,
  firstName: true,
  lastName: true,
  birthDate: true,
  identityVerifiedAt: true,
  licenseVerifiedAt: true,
  avatarUrl: true,
  role: true,
  status: true,
  createdAt: true,
  wallet: { select: { balance: true, isActive: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: profileSelect,
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { identityVerifiedAt: true },
    });
    if (
      current?.identityVerifiedAt &&
      (dto.fullName !== undefined ||
        dto.nationalId !== undefined ||
        dto.firstName !== undefined ||
        dto.lastName !== undefined ||
        dto.birthDate !== undefined)
    ) {
      throw new BadRequestException(
        "اطلاعات هویتی پس از تایید استعلام قابل تغییر نیست",
      );
    }
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: dto,
        select: profileSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new BadRequestException(
          "این شماره موبایل یا کد ملی قبلاً ثبت شده است",
        );
      }
      throw error;
    }
  }
}
