import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DisputesService {
  constructor(private prisma: PrismaService) {}

  async raiseDispute(data: {
    order_id: string;
    raised_by: string;
    reason: string;
  }) {
    const order = await this.prisma.order.findUnique({
      where: { id: data.order_id },
    });

    if (!order) throw new NotFoundException('Order not found');

    // Only buyer or seller can raise a dispute
    if (order.buyer_id !== data.raised_by && order.seller_id !== data.raised_by)
      throw new ForbiddenException('You are not part of this order');

    // Can only dispute active orders
    if (!['PAID', 'IN_PROGRESS', 'DELIVERED'].includes(order.status))
      throw new BadRequestException('This order cannot be disputed');

    // Check if dispute already exists
    const existing = await this.prisma.dispute.findUnique({
      where: { order_id: data.order_id },
    });
    if (existing)
      throw new BadRequestException('A dispute already exists for this order');

    // Create dispute and update order status
    const dispute = await this.prisma.dispute.create({
      data,
      include: {
        raisedBy: {
          select: { id: true, name: true, email: true },
        },
        order: true,
      },
    });

    await this.prisma.order.update({
      where: { id: data.order_id },
      data: { status: 'DISPUTED' },
    });

    return dispute;
  }

  async getMyDisputes(user_id: string) {
    return this.prisma.dispute.findMany({
      where: {
        OR: [
          { raised_by: user_id },
          { order: { buyer_id: user_id } },
          { order: { seller_id: user_id } },
        ],
      },
      include: {
        raisedBy: {
          select: { id: true, name: true },
        },
        order: {
          include: {
            listing: {
              select: { title: true },
            },
          },
        },
      },
      orderBy: { id: 'desc' },
    });
  }

  async getDisputeById(id: string, user_id: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
      include: {
        raisedBy: {
          select: { id: true, name: true },
        },
        order: {
          include: {
            buyer: { select: { id: true, name: true } },
            seller: { select: { id: true, name: true } },
            listing: true,
          },
        },
      },
    });

    if (!dispute) throw new NotFoundException('Dispute not found');

    const order = dispute.order;
    if (order.buyer_id !== user_id && order.seller_id !== user_id)
      throw new ForbiddenException('You do not have access to this dispute');

    return dispute;
  }

  async resolveDispute(
    id: string,
    admin_id: string,
    data: {
      status: 'RESOLVED' | 'REJECTED';
      resolution_note: string;
    },
  ) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
      include: { order: { include: { payment: true } } },
    });

    if (!dispute) throw new NotFoundException('Dispute not found');
    if (dispute.status !== 'OPEN')
      throw new BadRequestException('Dispute is already closed');

    // Update dispute
    const updated = await this.prisma.dispute.update({
      where: { id },
      data: {
        status: data.status,
        resolution_note: data.resolution_note,
      },
    });

    // If resolved in buyer's favor — refund
    if (data.status === 'RESOLVED') {
      await this.prisma.order.update({
        where: { id: dispute.order_id },
        data: { status: 'CANCELLED' },
      });

      if (dispute.order.payment) {
        await this.prisma.payment.update({
          where: { id: dispute.order.payment.id },
          data: { status: 'REFUNDED' },
        });

        // Remove locked balance from seller wallet
        await this.prisma.wallet.update({
          where: { user_id: dispute.order.seller_id },
          data: {
            locked_balance: {
              decrement: dispute.order.payment.seller_amount,
            },
          },
        });
      }
    }

    // If rejected — release payment to seller normally
    if (data.status === 'REJECTED') {
      await this.prisma.order.update({
        where: { id: dispute.order_id },
        data: { status: 'COMPLETED' },
      });

      if (dispute.order.payment) {
        await this.prisma.payment.update({
          where: { id: dispute.order.payment.id },
          data: { status: 'RELEASED' },
        });

        await this.prisma.wallet.update({
          where: { user_id: dispute.order.seller_id },
          data: {
            locked_balance: {
              decrement: dispute.order.payment.seller_amount,
            },
            balance: {
              increment: dispute.order.payment.seller_amount,
            },
          },
        });
      }
    }

    return updated;
  }

  // Admin: get all disputes
  async getAllDisputes() {
    return this.prisma.dispute.findMany({
      include: {
        raisedBy: {
          select: { id: true, name: true },
        },
        order: {
          include: {
            buyer: { select: { id: true, name: true } },
            seller: { select: { id: true, name: true } },
            listing: { select: { title: true } },
          },
        },
      },
      orderBy: { id: 'desc' },
    });
  }
}