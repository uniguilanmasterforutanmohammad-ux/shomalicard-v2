import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import type { AuthUser } from "../decorators/current-user.decorator";

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  handleRequest<TUser = AuthUser>(
    error: unknown,
    user: TUser | false | null | undefined,
  ): TUser | null {
    if (error || !user) {
      return null;
    }
    return user;
  }
}
