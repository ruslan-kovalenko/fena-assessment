import { Controller, Get, HttpCode, Param, Post, Body } from "@nestjs/common";
import { OrderInputDto } from "./dto/order-input.dto";
import { OrdersService } from "./orders.service";

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post("preview")
  @HttpCode(200)
  preview(@Body() body: OrderInputDto) {
    return this.orders.preview(body);
  }

  @Post()
  @HttpCode(201)
  place(@Body() body: OrderInputDto) {
    return this.orders.place(body);
  }

  @Get()
  list() {
    return this.orders.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.orders.get(id);
  }
}
