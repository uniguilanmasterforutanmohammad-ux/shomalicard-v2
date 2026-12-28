import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { BaleModule } from "../bale/bale.module";
import { AuthController } from "./auth.controller";
import { AuthCookiesService } from "./auth-cookies.service";
import { AuthService } from "./auth.service";
import { OtpDeliveryService } from "./otp-delivery.service";
import { PasskeyController } from "./passkey.controller";
import { PasskeyService } from "./passkey.service";
import { PasskeysController } from "./passkeys.controller";
import { JwtStrategy } from "./strategies/jwt.strategy";

type ExpiresIn = `${number}${"ms" | "s" | "m" | "h" | "d" | "w" | "y"}`;

@Module({
  imports: [
    PassportModule,
    BaleModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("jwt.secret"),
        signOptions: {
          expiresIn: config.getOrThrow<string>("jwt.expiresIn") as ExpiresIn,
        },
      }),
    }),
  ],
  controllers: [AuthController, PasskeyController, PasskeysController],
  providers: [
    AuthService,
    AuthCookiesService,
    OtpDeliveryService,
    PasskeyService,
    JwtStrategy,
  ],
  exports: [AuthService, AuthCookiesService],
})
export class AuthModule {}
