import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  // Dashboard stats
  async getDashboardStats() {
    const [
      total_users,
      total_listings,
      total_orders,
      total_disputes,
      pending_disputes,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.listing.count(),
      this.prisma.order.count(),
      this.prisma.dispute.count(),
      this.prisma.dispute.count({ where: { status: 'OPEN' } }),
    ]);

    const payments = await this.prisma.payment.findMany({
      where: { status: 'RELEASED' },
    });

    const total_revenue = payments.reduce(
      (sum, p) => sum + p.platform_fee,
      0,
    );

    return {
      total_users,
      total_listings,
      total_orders,
      total_disputes,
      pending_disputes,
      total_revenue,
    };
  }

  // User management
  async getAllUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        is_verified: true,
        created_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async verifyUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id },
      data: { is_verified: true },
    });
  }

  async banUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id },
      data: { is_verified: false },
    });
  }

  // Order management
  async getAllOrders() {
    return this.prisma.order.findMany({
      include: {
        buyer: { select: { id: true, name: true, email: true } },
        seller: { select: { id: true, name: true, email: true } },
        listing: { select: { title: true, price: true } },
        payment: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  // Listing management
  async getAllListings() {
    return this.prisma.listing.findMany({
      include: {
        seller: { select: { id: true, name: true, email: true } },
        category: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async removeListing(id: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Listing not found');

    return this.prisma.listing.update({
      where: { id },
      data: { status: 'INACTIVE' },
    });
  }

  // Payment management
  async getAllPayments() {
    return this.prisma.payment.findMany({
      include: {
        order: {
          include: {
            buyer: { select: { id: true, name: true } },
            seller: { select: { id: true, name: true } },
            listing: { select: { title: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }
}