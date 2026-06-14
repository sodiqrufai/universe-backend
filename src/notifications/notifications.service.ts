import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async createNotification(data: {
    user_id: string;
    type: string;
    message: string;
  }) {
    return this.prisma.notification.create({ data });
  }

  async getMyNotifications(user_id: string) {
    return this.prisma.notification.findMany({
      where: { user_id },
      orderBy: { created_at: 'desc' },
    });
  }

  async markAsRead(id: string, user_id: string) {
    return this.prisma.notification.updateMany({
      where: { id, user_id },
      data: { is_read: true },
    });
  }

  async markAllAsRead(user_id: string) {
    return this.prisma.notification.updateMany({
      where: { user_id, is_read: false },
      data: { is_read: true },
    });
  }

  async getUnreadCount(user_id: string) {
    const count = await this.prisma.notification.count({
      where: { user_id, is_read: false },
    });
    return { unread_count: count };
  }

  async deleteNotification(id: string, user_id: string) {
    return this.prisma.notification.deleteMany({
      where: { id, user_id },
    });
  }
}