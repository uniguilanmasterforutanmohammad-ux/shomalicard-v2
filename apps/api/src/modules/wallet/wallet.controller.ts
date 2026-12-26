import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import {
  QueryWalletTransactionsDto,
  TopupDto,
  TransferLookupQueryDto,
  TransferWalletDto,
} from "./dto/wallet.dto";
import { WalletService } from "./wallet.service";

@UseGuards(JwtAuthGuard)
@Controller("me/wallet")
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser) {
    return this.wallet.getOverview(user.sub);
  }

  @Get("transactions")
  transactions(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryWalletTransactionsDto,
  ) {
    return this.wallet.listTransactions(user.sub, query);
  }

  @Post("topup")
  topup(@CurrentUser() user: AuthUser, @Body() dto: TopupDto) {
    return this.wallet.requestTopup(user.sub, dto.amount);
  }

  @Get("transfer/lookup")
  lookupTransferRecipient(
    @CurrentUser() user: AuthUser,
    @Query() query: TransferLookupQueryDto,
  ) {
    return this.wallet.lookupTransferRecipient(user.sub, query.nationalId);
  }

  @Post("transfer")
  transfer(@CurrentUser() user: AuthUser, @Body() dto: TransferWalletDto) {
    return this.wallet.transfer(user.sub, dto);
  }
}
