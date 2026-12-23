import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../../common/guards/jwt-auth.guard";
import { CancelShipmentDto } from "../dto/cancel-shipment.dto";
import { CreateShipmentDto } from "../dto/create-shipment.dto";
import { QuoteDeliveryDto } from "../dto/quote-delivery.dto";
import { UpdateDeliverySettingDto } from "../dto/update-delivery-setting.dto";
import { StoreDeliveryService } from "./delivery.service";

@UseGuards(JwtAuthGuard)
@Controller("store")
export class StoreDeliveryController {
  constructor(private readonly delivery: StoreDeliveryService) {}

  @Get("delivery/setting")
  getSetting(@CurrentUser() user: AuthUser) {
    return this.delivery.getSetting(user.sub);
  }

  @Patch("delivery/setting")
  updateSetting(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateDeliverySettingDto,
  ) {
    return this.delivery.updateSetting(user.sub, dto);
  }

  @Post("delivery/test")
  test(@CurrentUser() user: AuthUser) {
    return this.delivery.testConnection(user.sub);
  }

  @Post("delivery/connect")
  connect(@CurrentUser() user: AuthUser) {
    return this.delivery.connectStore(user.sub);
  }

  @Post("delivery/reconnect")
  reconnect(@CurrentUser() user: AuthUser) {
    return this.delivery.reconnectStore(user.sub);
  }

  @Delete("delivery/connect")
  disconnect(@CurrentUser() user: AuthUser) {
    return this.delivery.disconnectStore(user.sub);
  }

  @Get("delivery/cities")
  cities(@CurrentUser() user: AuthUser) {
    return this.delivery.listCities(user.sub);
  }

  @Post("delivery/quote")
  quote(@CurrentUser() user: AuthUser, @Body() dto: QuoteDeliveryDto) {
    return this.delivery.quote(user.sub, dto);
  }

  @Post("orders/:id/shipment")
  createShipment(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: CreateShipmentDto,
  ) {
    return this.delivery.createShipment(user.sub, id, dto);
  }

  @Post("orders/:id/shipment/cancel")
  cancelShipment(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: CancelShipmentDto,
  ) {
    return this.delivery.cancelShipment(user.sub, id, dto);
  }

  @Post("orders/:id/shipment/sync")
  syncShipment(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.delivery.syncOrder(user.sub, id);
  }
}
