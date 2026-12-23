import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { IsBoolean } from "class-validator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { CreateStorePackageDto } from "./dto/create-store-package.dto";
import { UpdateStorePackageDto } from "./dto/update-store-package.dto";
import { StoreDeliveryService } from "./delivery/delivery.service";
import { StoreService } from "./store.service";

class ToggleDeliverySettingDto {
  @IsBoolean()
  isEnabled!: boolean;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/store")
export class StoreAdminController {
  constructor(
    private readonly store: StoreService,
    private readonly delivery: StoreDeliveryService,
  ) {}

  @Get("packages")
  packages() {
    return this.store.adminListPackages();
  }

  @Post("packages")
  createPackage(@Body() dto: CreateStorePackageDto) {
    return this.store.adminCreatePackage(dto);
  }

  @Patch("packages/:id")
  updatePackage(
    @Param("id") id: string,
    @Body() dto: UpdateStorePackageDto,
  ) {
    return this.store.adminUpdatePackage(id, dto);
  }

  @Delete("packages/:id")
  removePackage(@Param("id") id: string) {
    return this.store.adminRemovePackage(id);
  }

  @Get("subscriptions")
  subscriptions() {
    return this.store.adminListSubscriptions();
  }

  @Get("deliveries")
  deliveries(@Query("search") search?: string) {
    return this.delivery.adminListDeliveries(search);
  }

  @Patch("deliveries/:storeId")
  toggleDelivery(
    @Param("storeId") storeId: string,
    @Body() dto: ToggleDeliverySettingDto,
  ) {
    if (typeof dto.isEnabled !== "boolean") {
      throw new BadRequestException("وضعیت نامعتبر است");
    }
    return this.delivery.adminSetEnabled(storeId, dto.isEnabled);
  }
}
