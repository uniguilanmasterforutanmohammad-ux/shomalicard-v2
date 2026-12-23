import {
  BadRequestException,
  Controller,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { randomUUID } from "node:crypto";
import { convertToWebp } from "../../common/images/image-processing";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { StorageService } from "../../common/storage/storage.service";

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIMETYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const DEFAULT_POST_IMAGE_SIZE_KB = 2048;

interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@UseGuards(JwtAuthGuard)
@Controller("uploads")
export class UploadsController {
  constructor(
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_SIZE } }))
  async upload(
    @CurrentUser() user: AuthUser,
    @Query("context") context?: string,
    @UploadedFile() file?: UploadedImage,
  ): Promise<{ url: string }> {
    if (!file) {
      throw new BadRequestException("فایلی ارسال نشده است");
    }
    if (!ALLOWED_MIMETYPES.has(file.mimetype)) {
      throw new BadRequestException("فقط تصویر JPG، PNG، WEBP یا GIF مجاز است");
    }
    if (file.size > MAX_SIZE) {
      throw new BadRequestException("حجم تصویر باید کمتر از ۵ مگابایت باشد");
    }
    if (context === "post") {
      const settings = await this.prisma.businessPostSetting.findUnique({
        where: { id: "global" },
        select: { maxImageSizeKb: true },
      });
      const limitKb = settings?.maxImageSizeKb ?? DEFAULT_POST_IMAGE_SIZE_KB;
      if (file.size > limitKb * 1024) {
        throw new BadRequestException(
          `حجم هر تصویر پست نباید بیشتر از ${limitKb} کیلوبایت باشد`,
        );
      }
    }

    let webp: Buffer;
    try {
      webp = await convertToWebp(file.buffer, {
        animated: file.mimetype === "image/gif",
      });
    } catch {
      throw new BadRequestException("تصویر نامعتبر است یا قابل پردازش نیست");
    }
    const objectName = `businesses/${user.sub}/${randomUUID()}.webp`;
    const url = await this.storage.upload(objectName, webp, "image/webp");
    return { url };
  }
}
