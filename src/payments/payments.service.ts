import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class PaymentsService {
  private paystackSecret: string;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    this.paystackSecret = this.configService.get<string>(
      'PAYSTACK_SECRET_KEY',
    ) as string;
  }

  // Step 1: Initialize payment
  async initializePayment(order_id: string, buyer_id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: order_id },
      include: {
        buyer: true,
        listing: true,
      },
    });

    if (!order) throw new NotFoundException('Order not found');
    if (order.buyer_id !== buyer_id)
      throw new BadRequestException('You are not the buyer of this order');
    if (order.status !== 'PENDING')
      throw new BadRequestException('Order is not in a payable state');

    const amount = order.amount * 100; // Paystack uses kobo (multiply by 100)

    const response = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email: order.buyer.email,
        amount,
        reference: `UNIVERSE-${order_id}-${Date.now()}`,
        metadata: {
          order_id,
          buyer_id,
        },
        callback_url: `${this.configService.get('FRONTEND_URL')}/payment/verify`,
      },
      {
        headers: {
          Authorization: `Bearer ${this.paystackSecret}`,
          'Content-Type': 'application/json',
        },
      },
    );

    return {
      payment_url: response.data.data.authorization_url,
      reference: response.data.data.reference,
    };
  }

  // Step 2: Verify payment (called after Paystack redirects)
  async verifyPayment(reference: string) {
    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${this.paystackSecret}`,
        },
      },
    );

    const data = response.data.data;

    if (data.status !== 'success')
      throw new BadRequestException('Payment not successful');

    const { order_id, buyer_id } = data.metadata;

    // Calculate fees
    const amount = data.amount / 100;
    const platform_fee = amount * 0.1; // 10% commission
    const seller_amount = amount * 0.9; // 90% to seller

    // Get order
    const order = await this.prisma.order.findUnique({
      where: { id: order_id },
    });
    if (!order) throw new NotFoundException('Order not found');

    // Create payment record
    const payment = await this.prisma.payment.create({
      data: {
        order_id,
        user_id: buyer_id,
        amount,
        platform_fee,
        seller_amount,
        status: 'HELD',
        transaction_ref: reference,
      },
    });

    // Lock the amount in seller's wallet
    await this.prisma.wallet.upsert({
      where: { user_id: order.seller_id },
      update: { locked_balance: { increment: seller_amount } },
      create: {
        user_id: order.seller_id,
        balance: 0,
        locked_balance: seller_amount,
      },
    });

    // Update order status to PAID
    await this.prisma.order.update({
      where: { id: order_id },
      data: { status: 'PAID' },
    });

    return { message: 'Payment verified and held in escrow', payment };
  }

  // Step 3: Release payment to seller (called when buyer confirms delivery)
  async releasePayment(order_id: string, buyer_id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: order_id },
      include: { payment: true },
    });

    if (!order) throw new NotFoundException('Order not found');
    if (order.buyer_id !== buyer_id)
      throw new BadRequestException('Only the buyer can release payment');
    if (order.status !== 'DELIVERED')
      throw new BadRequestException('Order has not been delivered yet');
    if (!order.payment)
      throw new BadRequestException('No payment found for this order');

    // Release locked balance to seller actual balance
    await this.prisma.wallet.update({
      where: { user_id: order.seller_id },
      data: {
        locked_balance: { decrement: order.payment.seller_amount },
        balance: { increment: order.payment.seller_amount },
      },
    });

    // Update payment status
    await this.prisma.payment.update({
      where: { id: order.payment.id },
      data: { status: 'RELEASED' },
    });

    // Update order status to COMPLETED
    await this.prisma.order.update({
      where: { id: order_id },
      data: { status: 'COMPLETED' },
    });

    return { message: 'Payment released to seller successfully' };
  }

  // Get wallet balance
  async getWallet(user_id: string) {
    const wallet = await this.prisma.wallet.upsert({
      where: { user_id },
      update: {},
      create: {
        user_id,
        balance: 0,
        locked_balance: 0,
      },
    });
    return wallet;
  }
}