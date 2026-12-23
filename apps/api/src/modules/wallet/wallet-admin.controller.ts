import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import {
  AdminWalletAmountDto,
  QueryAdminWalletsDto,
  QueryWalletTransactionsDto,
  UpdateWalletSettingsDto,
  UpdateWalletStatusDto,
} from "./dto/wallet.dto";
import { WalletService } from "./wallet.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/wallet")
export class WalletAdminController {
  constructor(private readonly wallet: WalletService) {}

  @Get("settings")
  settings() {
    return this.wallet.getSettings();
  }

  @Patch("settings")
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateWalletSettingsDto,
  ) {
    return this.wallet.updateSettings(dto, user.sub);
  }

  @Get("wallets")
  wallets(@Query() query: QueryAdminWalletsDto) {
    return this.wallet.adminListWallets(query);
  }

  @Get("wallets/:userId")
  walletDetail(@Param("userId") userId: string) {
    return this.wallet.adminWalletDetail(userId);
  }

  @Post("wallets/:userId/credit")
  credit(
    @CurrentUser() user: AuthUser,
    @Param("userId") userId: string,
    @Body() dto: AdminWalletAmountDto,
  ) {
    return this.wallet.adminCredit(userId, dto, user.sub);
  }

  @Post("wallets/:userId/debit")
  debit(
    @CurrentUser() user: AuthUser,
    @Param("userId") userId: string,
    @Body() dto: AdminWalletAmountDto,
  ) {
    return this.wallet.adminDebit(userId, dto, user.sub);
  }

  @Patch("wallets/:userId/status")
  setActive(
    @Param("userId") userId: string,
    @Body() dto: UpdateWalletStatusDto,
  ) {
    return this.wallet.adminSetActive(userId, dto);
  }

  @Get("transactions")
  transactions(@Query() query: QueryWalletTransactionsDto) {
    return this.wallet.adminListTransactions(query);
  }
}
