import { IsObject, IsString, Length } from "class-validator";

export class PasskeyRegisterVerifyDto {
  @IsString()
  @Length(1, 100)
  attemptId!: string;

  @IsString()
  @Length(1, 100)
  grantId!: string;

  @IsObject()
  response!: Record<string, unknown>;
}
