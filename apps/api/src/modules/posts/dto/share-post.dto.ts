import { IsIn, IsOptional } from "class-validator";

export const SHARE_CHANNELS = ["link", "telegram", "whatsapp", "copy"] as const;

export class SharePostDto {
  @IsOptional()
  @IsIn(SHARE_CHANNELS)
  channel?: (typeof SHARE_CHANNELS)[number];
}
