import {
  Body,
  Controller,
  Get,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import {
  AI_AD_STYLES,
  AiService,
  assertImage,
  type AiAdResult,
  type AiAdStyle,
} from "./ai.service";

const MAX_SIZE = 10 * 1024 * 1024;

interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@UseGuards(JwtAuthGuard)
@Controller("me/ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get("styles")
  styles(): Array<{ key: AiAdStyle; label: string }> {
    return Object.entries(AI_AD_STYLES).map(([key, value]) => ({
      key: key as AiAdStyle,
      label: value.label,
    }));
  }

  @Post("product-ad")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_SIZE } }))
  productAd(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: UploadedImage | undefined,
    @Body() body: { style?: string; prompt?: string },
  ): Promise<AiAdResult> {
    return this.ai.generateProductAd(user.sub, assertImage(file), {
      style: body?.style,
      prompt: body?.prompt,
    });
  }
}
