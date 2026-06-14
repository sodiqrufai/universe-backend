import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  async sendMessage(data: {
    order_id: string;
    sender_id: string;
    message: string;
    file_url?: string;
  }) {
    return this.prisma.message.create({
      data,
      include: {
        sender: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async getMessages(order_id: string) {
    return this.prisma.message.findMany({
      where: { order_id },
      include: {
        sender: {
          select: { id: true, name: true },
        },
      },
      orderBy: { created_at: 'asc' },
    });
  }
}