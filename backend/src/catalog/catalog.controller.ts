import { Controller, Get, Query } from "@nestjs/common";
import { LookupQueryDto } from "./dto/lookup-query.dto";
import { CatalogService } from "./catalog.service";

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get("products")
  list() {
    return this.catalog.list();
  }

  @Get("customers/lookup")
  lookup(@Query() query: LookupQueryDto) {
    return this.catalog.lookup(query.email ?? "");
  }
}
