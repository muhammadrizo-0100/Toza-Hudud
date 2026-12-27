import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { resolveJwtSecret } from '../../modules/auth/jwt-secret';
import { JwtPayload } from '../../modules/auth/types/jwt-payload.type';
import { AdminRole } from '../../database/entities/admin.entity';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true
  }
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService
  ) {}

  /**
   * Live events carry citizens' data, so rooms are chosen from the verified login
   * token only. Nothing the client says about its own role or district is used.
   */
  handleConnection(client: Socket): void {
    const user = this.verify(client.handshake.auth?.token);
    if (!user) {
      client.disconnect(true);
      return;
    }

    if (user.role === AdminRole.SUPERADMIN) {
      client.join('room:superadmin');
    } else if (user.districtId && (user.role === AdminRole.MANAGER || user.role === AdminRole.DISPATCHER)) {
      // Field staff get only what is addressed to them, not the whole district.
      client.join(`room:district_${user.districtId}`);
    }
    client.join(`room:admin_${user.id}`);
    this.logger.log(`Client ${client.id} connected: role=${user.role}, adminId=${user.id}`);
  }

  private verify(token: unknown): JwtPayload | null {
    if (typeof token !== 'string' || !token) return null;
    try {
      const secret = resolveJwtSecret({
        JWT_SECRET: this.configService.get<string>('JWT_SECRET'),
        NODE_ENV: this.configService.get<string>('NODE_ENV')
      });
      return this.jwtService.verify<JwtPayload>(token, { secret });
    } catch {
      return null;
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('ping')
  handlePing(): { pong: number } {
    return { pong: Date.now() };
  }
}
