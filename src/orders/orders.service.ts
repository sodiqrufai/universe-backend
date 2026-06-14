import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async createOrder(data: {
    buyer_id: string;
    listing_id: string;
  }) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: data.listing_id },
    });

    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.status === 'INACTIVE')
      throw new BadRequestException('Listing is not available');
    if (listing.seller_id === data.buyer_id)
      throw new BadRequestException('You cannot order your own listing');

    const order = await this.prisma.order.create({
      data: {
        buyer_id: data.buyer_id,
        seller_id: listing.seller_id,
        listing_id: data.listing_id,
        amount: listing.price,
        status: 'PENDING',
      },
      include: {
        listing: true,
        buyer: {
          select: { id: true, name: true, email: true },
        },
        seller: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    // Notify seller of new order
    await this.notificationsService.createNotification({
      user_id: listing.seller_id,
      type: 'NEW_ORDER',
      message: `You have a new order for "${listing.title}"`,
    });

    return order;
  }

  async getMyOrders(user_id: string, role: 'buyer' | 'seller') {
    return this.prisma.order.findMany({
      where: role === 'buyer' ? { buyer_id: user_id } : { seller_id: user_id },
      include: {
        listing: true,
        buyer: {
          select: { id: true, name: true, email: true },
        },
        seller: {
          select: { id: true, name: true, email: true },
        },
        payment: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getOrderById(id: string, user_id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        listing: true,
        buyer: {
          select: { id: true, name: true, email: true },
        },
        seller: {
          select: { id: true, name: true, email: true },
        },
        payment: true,
        messages: {
          include: {
            sender: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    if (!order) throw new NotFoundException('Order not found');
    if (order.buyer_id !== user_id && order.seller_id !== user_id)
      throw new ForbiddenException('You do not have access to this order');

    return order;
  }

  async updateOrderStatus(
    id: string,
    user_id: string,
    status: 'DELIVERED' | 'COMPLETED' | 'CANCELLED',
  ) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');

    if (status === 'DELIVERED' && order.seller_id !== user_id)
      throw new ForbiddenException('Only the seller can mark as delivered');

    if (status === 'COMPLETED' && order.buyer_id !== user_id)
      throw new ForbiddenException('Only the buyer can confirm completion');

    if (status === 'CANCELLED') {
      if (order.buyer_id !== user_id && order.seller_id !== user_id)
        throw new ForbiddenException('You do not have access to this order');
      if (order.status !== 'PENDING')
        throw new BadRequestException('Only pending orders can be cancelled');
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: { status },
    });

    // Notify the other party
    const notify_user =
      status === 'DELIVERED' ? order.buyer_id : order.seller_id;
    const notify_message =
      status === 'DELIVERED'
        ? 'Your order has been marked as delivered. Please confirm to release payment.'
        : status === 'COMPLETED'
        ? 'Order completed! Payment has been released to your wallet.'
        : 'Your order has been cancelled.';

    await this.notificationsService.createNotification({
      user_id: notify_user,
      type: status,
      message: notify_message,
    });

    return updated;
  }
}