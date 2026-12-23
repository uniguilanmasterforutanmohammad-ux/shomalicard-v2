import { Controller, Get } from "@nestjs/common";
import { HomeSectionsService } from "./home-sections.service";

@Controller("home-sections")
export class HomeSectionsController {
  constructor(private readonly homeSections: HomeSectionsService) {}

  @Get()
  list() {
    return this.homeSections.getPublicSections();
  }
}
