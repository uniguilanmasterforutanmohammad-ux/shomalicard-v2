import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { SessionModule } from "./common/auth/session.module";
import { SecretCryptoModule } from "./common/crypto/secret-crypto.module";
import { MailModule } from "./common/mail/mail.module";
import { PrismaModule } from "./common/prisma/prisma.module";
import { RedisModule } from "./common/redis/redis.module";
import { SmsModule } from "./common/sms/sms.module";
import { StorageModule } from "./common/storage/storage.module";
import configuration from "./config/configuration";
import { AdminModule } from "./modules/admin/admin.module";
import { AiModule } from "./modules/ai/ai.module";
import { AuditLogModule } from "./modules/audit-log/audit-log.module";
import { AuthModule } from "./modules/auth/auth.module";
import { BaleModule } from "./modules/bale/bale.module";
import { BannerAdsModule } from "./modules/banner-ads/banner-ads.module";
import { BoostsModule } from "./modules/boosts/boosts.module";
import { BusinessAccessModule } from "./modules/business-access/business-access.module";
import { BusinessAdminsModule } from "./modules/business-admins/business-admins.module";
import { BusinessesModule } from "./modules/businesses/businesses.module";
import { CategoriesModule } from "./modules/categories/categories.module";
import { CitiesModule } from "./modules/cities/cities.module";
import { HealthModule } from "./modules/health/health.module";
import { HomeSectionsModule } from "./modules/home-sections/home-sections.module";
import { InquiriesModule } from "./modules/inquiries/inquiries.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { NeshanModule } from "./modules/neshan/neshan.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { PlatformAccountsModule } from "./modules/platform-accounts/platform-accounts.module";
import { PostsModule } from "./modules/posts/posts.module";
import { ReviewsModule } from "./modules/reviews/reviews.module";
import { SeoModule } from "./modules/seo/seo.module";
import { StatsModule } from "./modules/stats/stats.module";
import { StoreModule } from "./modules/store/store.module";
import { SupportModule } from "./modules/support/support.module";
import { TuitionModule } from "./modules/tuition/tuition.module";
import { UploadsModule } from "./modules/uploads/uploads.module";
import { UsersModule } from "./modules/users/users.module";
import { WalletModule } from "./modules/wallet/wallet.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      envFilePath: [".env", "../../.env"],
    }),
    PrismaModule,
    RedisModule,
    SecretCryptoModule,
    SessionModule,
    MailModule,
    SmsModule,
    StorageModule,
    AuditLogModule,
    HealthModule,
    InquiriesModule,
    AuthModule,
    BaleModule,
    UsersModule,
    CategoriesModule,
    CitiesModule,
    BoostsModule,
    HomeSectionsModule,
    BusinessAccessModule,
    BusinessAdminsModule,
    BusinessesModule,
    ReviewsModule,
    SeoModule,
    PaymentsModule,
    TuitionModule,
    StoreModule,
    UploadsModule,
    StatsModule,
    AdminModule,
    WalletModule,
    NotificationsModule,
    SupportModule,
    AiModule,
    BannerAdsModule,
    PostsModule,
    PlatformAccountsModule,
    NeshanModule,
  ],
})
export class AppModule {}
