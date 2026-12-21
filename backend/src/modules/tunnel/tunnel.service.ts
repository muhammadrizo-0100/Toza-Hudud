import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import * as http from 'http';

@Injectable()
export class TunnelService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TunnelService.name);
  private tunnelProcess: ChildProcess | null = null;
  private activeTunnelUrl: string | null = null;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const configuredUrl = (this.configService.get<string>('FRONTEND_URL') || '').trim();

    // 1. Agar haqiqiy production domen bo'lsa (trycloudflare yoki localhost bo'lmasa), tunnel shart emas
    const isCustomDomain =
      configuredUrl.startsWith('https://') &&
      !configuredUrl.includes('trycloudflare.com') &&
      !configuredUrl.includes('localhost') &&
      !configuredUrl.includes('127.0.0.1');

    if (isCustomDomain) {
      this.activeTunnelUrl = configuredUrl;
      this.logger.log(`🌐 Rasmiy production domen aniqlandi: ${configuredUrl} (Tunnel talab qilinmaydi)`);
      return;
    }

    // 2. Local muhitda avtomatik Cloudflare tunnel ishga tushirish
    await this.startAutoTunnel();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopTunnel();
  }

  /**
   * Telegram Bot va boshqa modullar uchun hozirgi faol HTTPS manzilni qaytaradi
   */
  getLiveFrontendUrl(): string | null {
    if (this.activeTunnelUrl) {
      return this.activeTunnelUrl.replace(/\/+$/, '');
    }
    const envUrl = (process.env.FRONTEND_URL || this.configService.get<string>('FRONTEND_URL') || '').trim();
    if (envUrl.startsWith('https://')) {
      return envUrl.replace(/\/+$/, '');
    }
    return null;
  }

  /**
   * Mini App xaritasi hozir ishlaydimi yoki yo'qligini tekshiradi
   */
  isMiniAppReady(): boolean {
    const url = this.getLiveFrontendUrl();
    return typeof url === 'string' && url.startsWith('https://');
  }

  private async detectFrontendPort(): Promise<number> {
    const ports = [5174, 5173, 3000];
    for (const port of ports) {
      const isAlive = await this.pingPort(port);
      if (isAlive) {
        return port;
      }
    }
    return 5174; // default fallback
  }

  private pingPort(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get(`http://127.0.0.1:${port}`, (res) => {
        resolve(res.statusCode !== undefined);
      });
      req.on('error', () => resolve(false));
      req.setTimeout(800, () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  private findCloudflaredBinary(): string | null {
    const candidates = [
      path.resolve(process.cwd(), 'cloudflared.exe'),
      path.resolve(process.cwd(), '../cloudflared.exe'),
      path.resolve(process.cwd(), '../../cloudflared.exe')
    ];

    for (const c of candidates) {
      if (fs.existsSync(c)) {
        return c;
      }
    }
    return null;
  }

  private async startAutoTunnel(): Promise<void> {
    const bin = this.findCloudflaredBinary();
    if (!bin) {
      this.logger.warn('⚠️ cloudflared.exe topilmadi. Mini App faqat mavjud FRONTEND_URL orqali ishlaydi.');
      return;
    }

    const port = await this.detectFrontendPort();
    this.logger.log(`🚀 Frontend porti: ${port} — Cloudflare Tunnel avtomatik ishga tushirilmoqda...`);

    try {
      this.tunnelProcess = spawn(bin, ['tunnel', '--url', `http://127.0.0.1:${port}`], {
        stdio: ['ignore', 'pipe', 'pipe']
      });

      const handleOutput = (data: Buffer) => {
        const text = data.toString();
        const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (match && !this.activeTunnelUrl) {
          const freshUrl = match[0];
          this.activeTunnelUrl = freshUrl;
          process.env.FRONTEND_URL = freshUrl;

          this.logger.log(`=======================================================`);
          this.logger.log(`✅ Jonli Telegram Mini App HTTPS manzili ulandi:`);
          this.logger.log(`👉 ${freshUrl}`);
          this.logger.log(`=======================================================`);

          // backend/.env ni ham yangilab qo'yamiz
          this.syncEnvFile(freshUrl);
        }
      };

      this.tunnelProcess.stdout?.on('data', handleOutput);
      this.tunnelProcess.stderr?.on('data', handleOutput);

      this.tunnelProcess.on('close', (code) => {
        this.logger.warn(`Cloudflare tunnel yopildi (kod: ${code})`);
        this.activeTunnelUrl = null;
      });
    } catch (err) {
      this.logger.error(`Tunnelni ishga tushirishda xatolik: ${String(err)}`);
    }
  }

  private syncEnvFile(freshUrl: string): void {
    try {
      const envPath = path.resolve(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        let content = fs.readFileSync(envPath, 'utf-8');
        if (content.includes('FRONTEND_URL=')) {
          content = content.replace(/FRONTEND_URL=.*/, `FRONTEND_URL=${freshUrl}`);
        } else {
          content += `\nFRONTEND_URL=${freshUrl}\n`;
        }
        fs.writeFileSync(envPath, content, 'utf-8');
      }
    } catch {
      // ignore env file write error
    }
  }

  private stopTunnel(): void {
    if (this.tunnelProcess) {
      try {
        this.tunnelProcess.kill();
      } catch {
        // ignore
      }
      this.tunnelProcess = null;
      this.activeTunnelUrl = null;
    }
  }
}
