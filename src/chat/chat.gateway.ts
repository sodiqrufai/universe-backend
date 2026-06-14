import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private chatService: ChatService) {}

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  // Join an order's chat room
  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @MessageBody() data: { order_id: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.join(data.order_id);
    client.emit('joinedRoom', { room: data.order_id });
  }

  // Send a message
  @SubscribeMessage('sendMessage')
  async handleMessage(
    @MessageBody()
    data: {
      order_id: string;
      sender_id: string;
      message: string;
      file_url?: string;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const saved = await this.chatService.sendMessage(data);

    // Broadcast to everyone in the order room
    this.server.to(data.order_id).emit('newMessage', saved);

    return saved;
  }

  // Get message history
  @SubscribeMessage('getMessages')
  async handleGetMessages(
    @MessageBody() data: { order_id: string },
    @ConnectedSocket() client: Socket,
  ) {
    const messages = await this.chatService.getMessages(data.order_id);
    client.emit('messageHistory', messages);
  }
}