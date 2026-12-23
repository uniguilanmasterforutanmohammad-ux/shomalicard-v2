import { Transform } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  Matches,
} from "class-validator";
import {
  NATIONAL_ID_MESSAGE,
  NATIONAL_ID_PATTERN,
  normalizeNationalId,
} from "../../../common/utils/national-id";
import {
  IRAN_MOBILE_MESSAGE,
  IRAN_MOBILE_PATTERN,
  normalizeIranMobile,
} from "../../../common/utils/phone";
import { ALL_BUSINESS_ADMIN_PERMISSIONS } from "../../business-access/business-access.helpers";
import type {
  BusinessAdminPermission,
  BusinessAdminStatus,
} from "../../../generated/prisma/client";

const ADMIN_STATUSES: BusinessAdminStatus[] = ["ACTIVE", "REVOKED"];

export class InviteBusinessAdminDto {
  @Transform(({ value }) => normalizeIranMobile(value) ?? value)
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone!: string;

  @Transform(({ value }) => normalizeNationalId(value) ?? value)
  @Matches(NATIONAL_ID_PATTERN, { message: NATIONAL_ID_MESSAGE })
  nationalId!: string;

  @IsArray()
  @ArrayMinSize(1, { message: "حداقل یک دسترسی انتخاب کنید" })
  @IsIn(ALL_BUSINESS_ADMIN_PERMISSIONS, { each: true })
  permissions!: BusinessAdminPermission[];
}

export class UpdateBusinessAdminDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: "حداقل یک دسترسی انتخاب کنید" })
  @IsIn(ALL_BUSINESS_ADMIN_PERMISSIONS, { each: true })
  permissions?: BusinessAdminPermission[];

  @IsOptional()
  @IsIn(ADMIN_STATUSES)
  status?: BusinessAdminStatus;
}
