import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @UseGuards(JwtAuthGuard)
  @Post('initialize/:order_id')
  initializePayment(
    @Param('order_id') order_id: string,
    @Request() req,
  ) {
    return this.paymentsService.initializePayment(order_id, req.user.id);
  }

  @Post('verify/:reference')
  verifyPayment(@Param('reference') reference: string) {
    return this.paymentsService.verifyPayment(reference);
  }

  @UseGuards(JwtAuthGuard)
  @Post('release/:order_id')
  releasePayment(
    @Param('order_id') order_id: string,
    @Request() req,
  ) {
    return this.paymentsService.releasePayment(order_id, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('wallet')
  getWallet(@Request() req) {
    return this.paymentsService.getWallet(req.user.id);
  }
}