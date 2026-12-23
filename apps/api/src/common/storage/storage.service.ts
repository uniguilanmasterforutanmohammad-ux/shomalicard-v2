import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Client } from "minio";
import type { MinioConfig } from "../../config/configuration";

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: Client;
  private readonly config: MinioConfig;

  constructor(config: ConfigService) {
    this.config = config.getOrThrow<MinioConfig>("minio");
    this.client = new Client({
      endPoint: this.config.endPoint,
      port: this.config.port,
      useSSL: this.config.useSSL,
      accessKey: this.config.accessKey,
      secretKey: this.config.secretKey,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      const exists = await this.client.bucketExists(this.config.bucket);
      if (!exists) {
        await this.client.makeBucket(this.config.bucket);
      }
    } catch (error) {
      this.logger.warn(`MinIO unavailable: ${(error as Error).message}`);
    }
  }

  async upload(
    objectName: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string> {
    await this.client.putObject(this.config.bucket, objectName, buffer, undefined, {
      "Content-Type": contentType,
    });
    return `${this.config.publicUrl}/${this.config.bucket}/${objectName}`;
  }
}
