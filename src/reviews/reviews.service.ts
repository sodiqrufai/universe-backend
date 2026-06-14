import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  async createReview(data: {
    order_id: string;
    reviewer_id: string;
    rating: number;
    comment?: string;
  }) {
    // Check order exists
    const order = await this.prisma.order.findUnique({
      where: { id: data.order_id },
    });

    if (!order) throw new NotFoundException('Order not found');

    // Only buyer can review
    if (order.buyer_id !== data.reviewer_id)
      throw new ForbiddenException('Only the buyer can leave a review');

    // Order must be completed
    if (order.status !== 'COMPLETED')
      throw new BadRequestException(
        'You can only review a completed order',
      );

    // Check if review already exists
    const existing = await this.prisma.review.findUnique({
      where: { order_id: data.order_id },
    });
    if (existing)
      throw new BadRequestException('You have already reviewed this order');

    // Validate rating
    if (data.rating < 1 || data.rating > 5)
      throw new BadRequestException('Rating must be between 1 and 5');

    // Create review
    const review = await this.prisma.review.create({
      data,
      include: {
        reviewer: {
          select: { id: true, name: true },
        },
      },
    });

    // Update listing average rating
    const listing_reviews = await this.prisma.review.findMany({
      where: {
        order: { listing_id: order.listing_id },
      },
    });

    const avg =
      listing_reviews.reduce((sum, r) => sum + r.rating, 0) /
      listing_reviews.length;

    await this.prisma.listing.update({
      where: { id: order.listing_id },
      data: { rating_avg: avg },
    });

    return review;
  }

  async getReviewsByListing(listing_id: string) {
    return this.prisma.review.findMany({
      where: {
        order: { listing_id },
      },
      include: {
        reviewer: {
          select: { id: true, name: true },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getReviewsBySeller(seller_id: string) {
    return this.prisma.review.findMany({
      where: {
        order: { seller_id },
      },
      include: {
        reviewer: {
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
      orderBy: { created_at: 'desc' },
    });
  }
}