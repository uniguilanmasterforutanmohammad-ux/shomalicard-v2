import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { NeshanService } from "./neshan.service";

@Controller("geo")
export class NeshanController {
  constructor(private readonly neshan: NeshanService) {}

  @Get("status")
  status() {
    return { enabled: this.neshan.enabled };
  }

  @UseGuards(JwtAuthGuard)
  @Get("reverse")
  reverse(@Query("lat") lat?: string, @Query("lng") lng?: string) {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new BadRequestException("مختصات نامعتبر است");
    }
    return this.neshan.reverse(latitude, longitude);
  }

  @UseGuards(JwtAuthGuard)
  @Get("geocode")
  geocode(@Query("address") address?: string) {
    const query = address?.trim() ?? "";
    if (query.length < 2) {
      throw new BadRequestException("نام شهر نامعتبر است");
    }
    return this.neshan.geocode(query);
  }
}
