import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MarketplaceService {
  constructor(private prisma: PrismaService) {}

  async createListing(data: {
    seller_id: string;
    title: string;
    description: string;
    price: number;
    category_id: string;
  }) {
    return this.prisma.listing.create({
      data,
    });
  }

  async getAllListings(category_id?: string, search?: string) {
    return this.prisma.listing.findMany({
      where: {
        status: 'ACTIVE',
        ...(category_id && { category_id }),
        ...(search && {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        category: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async getListingById(id: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        category: true,
      },
    });

    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }

  async updateListing(
    id: string,
    seller_id: string,
    data: Partial<{
      title: string;
      description: string;
      price: number;
      status: 'ACTIVE' | 'INACTIVE';
    }>,
  ) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.seller_id !== seller_id)
      throw new ForbiddenException('You do not own this listing');

    return this.prisma.listing.update({
      where: { id },
      data,
    });
  }

  async deleteListing(id: string, seller_id: string) {
    const listing = await this.prisma.listing.findUnique({ where: { id } });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.seller_id !== seller_id)
      throw new ForbiddenException('You do not own this listing');

    return this.prisma.listing.delete({ where: { id } });
  }

  async createCategory(name: string) {
    return this.prisma.category.create({ data: { name } });
  }

  async getAllCategories() {
    return this.prisma.category.findMany();
  }
}