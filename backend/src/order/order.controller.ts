import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { OrderRequestDto } from './dto/order.dto';
import { OrderService } from './order.service';

@Controller('order')
export class OrderController {
  constructor(private readonly orders: OrderService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  create(@Body() order: OrderRequestDto) {
    return this.orders.create(order);
  }
}
