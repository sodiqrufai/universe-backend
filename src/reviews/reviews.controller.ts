import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('reviews')
export class ReviewsController {
  constructor(private reviewsService: ReviewsService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  createReview(
    @Request() req,
    @Body()
    body: {
      order_id: string;
      rating: number;
      comment?: string;
    },
  ) {
    return this.reviewsService.createReview({
      reviewer_id: req.user.id,
      ...body,
    });
  }

  @Get('listing/:listing_id')
  getReviewsByListing(@Param('listing_id') listing_id: string) {
    return this.reviewsService.getReviewsByListing(listing_id);
  }

  @Get('seller/:seller_id')
  getReviewsBySeller(@Param('seller_id') seller_id: string) {
    return this.reviewsService.getReviewsBySeller(seller_id);
  }
}