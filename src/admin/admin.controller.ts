import {
  Controller,
  Get,
  Put,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/jwt.guard';

@UseGuards(JwtAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('dashboard')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  // Users
  @Get('users')
  getAllUsers() {
    return this.adminService.getAllUsers();
  }

  @Put('users/:id/verify')
  verifyUser(@Param('id') id: string) {
    return this.adminService.verifyUser(id);
  }

  @Put('users/:id/ban')
  banUser(@Param('id') id: string) {
    return this.adminService.banUser(id);
  }

  // Orders
  @Get('orders')
  getAllOrders() {
    return this.adminService.getAllOrders();
  }

  // Listings
  @Get('listings')
  getAllListings() {
    return this.adminService.getAllListings();
  }

  @Put('listings/:id/remove')
  removeListing(@Param('id') id: string) {
    return this.adminService.removeListing(id);
  }

  // Payments
  @Get('payments')
  getAllPayments() {
    return this.adminService.getAllPayments();
  }
}