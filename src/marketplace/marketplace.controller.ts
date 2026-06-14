import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { MarketplaceService } from './marketplace.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('marketplace')
export class MarketplaceController {
  constructor(private marketplaceService: MarketplaceService) {}

  // Categories
  @UseGuards(JwtAuthGuard)
  @Post('categories')
  createCategory(@Body() body: { name: string }) {
    return this.marketplaceService.createCategory(body.name);
  }

  @Get('categories')
  getAllCategories() {
    return this.marketplaceService.getAllCategories();
  }

  // Listings
  @UseGuards(JwtAuthGuard)
  @Post('listings')
  createListing(
    @Request() req,
    @Body()
    body: {
      title: string;
      description: string;
      price: number;
      category_id: string;
    },
  ) {
    return this.marketplaceService.createListing({
      seller_id: req.user.id,
      ...body,
    });
  }

  @Get('listings')
  getAllListings(
    @Query('category_id') category_id?: string,
    @Query('search') search?: string,
  ) {
    return this.marketplaceService.getAllListings(category_id, search);
  }

  @Get('listings/:id')
  getListingById(@Param('id') id: string) {
    return this.marketplaceService.getListingById(id);
  }

  @UseGuards(JwtAuthGuard)
  @Put('listings/:id')
  updateListing(
    @Param('id') id: string,
    @Request() req,
    @Body()
    body: Partial<{
      title: string;
      description: string;
      price: number;
      status: 'ACTIVE' | 'INACTIVE';
    }>,
  ) {
    return this.marketplaceService.updateListing(id, req.user.id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('listings/:id')
  deleteListing(@Param('id') id: string, @Request() req) {
    return this.marketplaceService.deleteListing(id, req.user.id);
  }
}