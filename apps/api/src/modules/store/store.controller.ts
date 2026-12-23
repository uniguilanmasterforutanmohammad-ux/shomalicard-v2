import {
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
import { IsIn, IsOptional } from "class-validator";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { OrderStatus } from "../../generated/prisma/client";
import { AdjustStockDto } from "./dto/adjust-stock.dto";
import { CreateOrderDto } from "./dto/create-order.dto";
import { CreateProductDto } from "./dto/create-product.dto";
import {
  ORDER_STATUSES,
  UpdateOrderStatusDto,
} from "./dto/update-order-status.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { UpdateStoreDto } from "./dto/update-store.dto";
import { StoreService } from "./store.service";
import { PLAN_CODES, type PlanCode } from "./store-plans";

class PurchasePackageDto {
  @IsOptional()
  @IsIn(PLAN_CODES)
  plan?: PlanCode;
}

@UseGuards(JwtAuthGuard)
@Controller("store")
export class StoreController {
  constructor(private readonly store: StoreService) {}

  @Get("packages")
  packages() {
    return this.store.listPackages();
  }

  @Get("access")
  access(@CurrentUser() user: AuthUser) {
    return this.store.getStoreAccess(user.sub);
  }

  @Get("subscription")
  subscription(@CurrentUser() user: AuthUser) {
    return this.store.getStoreAccess(user.sub);
  }

  @Get("businesses/:businessId/subscription")
  businessSubscription(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.store.getBusinessSubscription(user.sub, businessId);
  }

  @Post("businesses/:businessId/packages/:slug/purchase")
  purchase(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("slug") slug: string,
    @Body() dto: PurchasePackageDto,
  ) {
    const plan = dto.plan && PLAN_CODES.includes(dto.plan) ? dto.plan : "monthly";
    return this.store.purchase(user.sub, businessId, slug, plan);
  }

  @Get("overview")
  overview(@CurrentUser() user: AuthUser) {
    return this.store.overview(user.sub);
  }

  @Get()
  getStore(@CurrentUser() user: AuthUser) {
    return this.store.getStore(user.sub);
  }

  @Patch()
  updateStore(@CurrentUser() user: AuthUser, @Body() dto: UpdateStoreDto) {
    return this.store.updateStore(user.sub, dto);
  }

  @Get("products")
  products(@CurrentUser() user: AuthUser) {
    return this.store.listProducts(user.sub);
  }

  @Post("products")
  createProduct(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProductDto,
  ) {
    return this.store.createProduct(user.sub, dto);
  }

  @Get("products/:id")
  product(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.store.getProduct(user.sub, id);
  }

  @Patch("products/:id")
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.store.updateProduct(user.sub, id, dto);
  }

  @Delete("products/:id")
  removeProduct(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.store.removeProduct(user.sub, id);
  }

  @Post("products/:id/stock")
  adjustStock(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: AdjustStockDto,
  ) {
    return this.store.adjustStock(user.sub, id, dto);
  }

  @Get("orders")
  orders(@CurrentUser() user: AuthUser, @Query("status") status?: string) {
    const filter =
      status && ORDER_STATUSES.includes(status as never)
        ? (status as OrderStatus)
        : undefined;
    return this.store.listOrders(user.sub, filter);
  }

  @Get("orders/:id")
  order(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.store.getOrder(user.sub, id);
  }

  @Post("orders")
  createOrder(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.store.createOrder(user.sub, dto);
  }

  @Patch("orders/:id/status")
  updateOrderStatus(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.store.updateOrderStatus(user.sub, id, dto);
  }
}
