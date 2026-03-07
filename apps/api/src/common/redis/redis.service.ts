import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client!: Redis;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const url = this.configService.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
      tls: url.startsWith('rediss://') ? {} : undefined,
    });
    this.client.on('error', (err) =>
      this.logger.error('Redis connection error', err),
    );
    void this.client.connect();
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  get raw(): Redis {
    return this.client;
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }

  async hSet(key: string, data: Record<string, string | number>, ttlSeconds?: number): Promise<void> {
    const pipeline = this.client.pipeline();
    pipeline.hset(key, data);
    if (ttlSeconds) pipeline.expire(key, ttlSeconds);
    await pipeline.exec();
  }

  async lRange(key: string, start: number, stop: number): Promise<string[]> {
    return this.client.lrange(key, start, stop);
  }

  async rPush(key: string, value: string, ttlSeconds?: number): Promise<void> {
    await this.client.rpush(key, value);
    if (ttlSeconds) await this.client.expire(key, ttlSeconds);
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async exists(key: string): Promise<boolean> {
    return (await this.client.exists(key)) > 0;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }
}
