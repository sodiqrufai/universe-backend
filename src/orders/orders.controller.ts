import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  createOrder(
    @Request() req,
    @Body() body: { listing_id: string },
  ) {
    return this.ordersService.createOrder({
      buyer_id: req.user.id,
      listing_id: body.listing_id,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  getMyOrders(
    @Request() req,
    @Query('role') role: 'buyer' | 'seller' = 'buyer',
  ) {
    return this.ordersService.getMyOrders(req.user.id, role);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getOrderById(@Param('id') id: string, @Request() req) {
    return this.ordersService.getOrderById(id, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/status')
  updateOrderStatus(
    @Param('id') id: string,
    @Request() req,
    @Body() body: { status: 'DELIVERED' | 'COMPLETED' | 'CANCELLED' },
  ) {
    return this.ordersService.updateOrderStatus(id, req.user.id, body.status);
  }
}