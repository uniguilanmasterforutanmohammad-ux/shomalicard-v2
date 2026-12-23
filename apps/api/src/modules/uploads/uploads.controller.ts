import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { randomUUID } from "node:crypto";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { StorageService } from "../../common/storage/storage.service";

const MAX_SIZE = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@UseGuards(JwtAuthGuard)
@Controller("uploads")
export class UploadsController {
  constructor(private readonly storage: StorageService) {}

  @Post()
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_SIZE } }))
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: UploadedImage,
  ): Promise<{ url: string }> {
    if (!file) {
      throw new BadRequestException("فایلی ارسال نشده است");
    }
    const extension = EXTENSIONS[file.mimetype];
    if (!extension) {
      throw new BadRequestException("فقط تصویر JPG، PNG، WEBP یا GIF مجاز است");
    }
    if (file.size > MAX_SIZE) {
      throw new BadRequestException("حجم تصویر باید کمتر از ۵ مگابایت باشد");
    }

    const objectName = `businesses/${user.sub}/${randomUUID()}.${extension}`;
    const url = await this.storage.upload(objectName, file.buffer, file.mimetype);
    return { url };
  }
}
