import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { DisputesService } from './disputes.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('disputes')
export class DisputesController {
  constructor(private disputesService: DisputesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  raiseDispute(
    @Request() req,
    @Body() body: { order_id: string; reason: string },
  ) {
    return this.disputesService.raiseDispute({
      raised_by: req.user.id,
      ...body,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  getMyDisputes(@Request() req) {
    return this.disputesService.getMyDisputes(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('all')
  getAllDisputes() {
    return this.disputesService.getAllDisputes();
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getDisputeById(@Param('id') id: string, @Request() req) {
    return this.disputesService.getDisputeById(id, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/resolve')
  resolveDispute(
    @Param('id') id: string,
    @Request() req,
    @Body()
    body: {
      status: 'RESOLVED' | 'REJECTED';
      resolution_note: string;
    },
  ) {
    return this.disputesService.resolveDispute(id, req.user.id, body);
  }
}