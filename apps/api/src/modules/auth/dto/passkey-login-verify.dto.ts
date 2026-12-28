import { IsObject } from "class-validator";

export class PasskeyLoginVerifyDto {
  @IsObject()
  response!: Record<string, unknown>;
}
