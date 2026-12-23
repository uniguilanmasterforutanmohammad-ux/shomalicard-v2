import { IsString, MaxLength } from "class-validator";

export class AddSectionServiceDto {
  @IsString()
  @MaxLength(40)
  sectionKey!: string;

  @IsString()
  @MaxLength(80)
  serviceSlug!: string;
}
