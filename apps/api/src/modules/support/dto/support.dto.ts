import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

export class CreateTicketDto {
  @IsString()
  @MaxLength(200)
  subject!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @IsOptional()
  @IsIn(["LOW", "NORMAL", "HIGH", "URGENT"])
  priority?: "LOW" | "NORMAL" | "HIGH" | "URGENT";

  @IsString()
  @MaxLength(5000)
  message!: string;
}

export class ReplyTicketDto {
  @IsString()
  @MaxLength(5000)
  body!: string;
}

export class QueryTicketsDto {
  @IsOptional()
  @IsIn(["OPEN", "ANSWERED", "CLOSED"])
  status?: string;

  @IsOptional()
  @IsIn(["0", "1", "true", "false"])
  archived?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}

export class CreateChatDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  message?: string;
}

export class SendChatMessageDto {
  @IsString()
  @MaxLength(5000)
  body!: string;
}

export class QueryChatsDto {
  @IsOptional()
  @IsIn(["OPEN", "CLOSED"])
  status?: string;

  @IsOptional()
  @IsIn(["0", "1", "true", "false"])
  archived?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}
