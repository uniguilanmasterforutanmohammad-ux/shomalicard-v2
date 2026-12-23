import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PaymentsService } from "../payments/payments.service";
import {
  CreateMemberDto,
  CreatePaymentDto,
  QueryPaymentsDto,
  UpdateMemberDto,
  UpdatePaymentDto,
  UpdateTuitionSettingsDto,
  UpsertBankCardDto,
} from "./dto/tuition.dto";
import { TuitionService } from "./tuition.service";

@UseGuards(JwtAuthGuard)
@Controller("businesses/mine/:businessId")
export class TuitionBusinessController {
  constructor(
    private readonly tuition: TuitionService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get("packages")
  packages(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.tuition.listPackages(user.sub, businessId);
  }

  @Post("packages/:slug/activate")
  activate(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("slug") slug: string,
  ) {
    return this.tuition.activatePackage(user.sub, businessId, slug);
  }

  @Post("packages/:slug/purchase")
  purchase(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("slug") slug: string,
  ) {
    return this.paymentsService.createManagementPurchase(
      user.sub,
      businessId,
      slug,
    );
  }

  @Get("tuition/overview")
  overview(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.tuition.getOverview(user.sub, businessId);
  }

  @Get("tuition/settings")
  settings(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.tuition.getSettings(user.sub, businessId);
  }

  @Patch("tuition/settings")
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: UpdateTuitionSettingsDto,
  ) {
    return this.tuition.updateSettings(user.sub, businessId, dto);
  }

  @Get("tuition/card")
  card(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.tuition.getBankCard(user.sub, businessId);
  }

  @Put("tuition/card")
  upsertCard(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: UpsertBankCardDto,
  ) {
    return this.tuition.upsertBankCard(user.sub, businessId, dto);
  }

  @Get("tuition/members")
  members(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.tuition.listMembers(user.sub, businessId);
  }

  @Post("tuition/members")
  createMember(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: CreateMemberDto,
  ) {
    return this.tuition.createMember(user.sub, businessId, dto);
  }

  @Patch("tuition/members/:memberId")
  updateMember(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("memberId") memberId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.tuition.updateMember(user.sub, businessId, memberId, dto);
  }

  @Delete("tuition/members/:memberId")
  removeMember(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("memberId") memberId: string,
  ) {
    return this.tuition.removeMember(user.sub, businessId, memberId);
  }

  @Get("tuition/payments")
  payments(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Query() query: QueryPaymentsDto,
  ) {
    return this.tuition.listPayments(user.sub, businessId, query);
  }

  @Post("tuition/payments")
  createPayment(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.tuition.createPayment(user.sub, businessId, dto);
  }

  @Patch("tuition/payments/:paymentId")
  updatePayment(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("paymentId") paymentId: string,
    @Body() dto: UpdatePaymentDto,
  ) {
    return this.tuition.updatePayment(user.sub, businessId, paymentId, dto);
  }
}
