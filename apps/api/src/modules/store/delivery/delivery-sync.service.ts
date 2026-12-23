import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { StoreDeliveryService } from "./delivery.service";

const SYNC_INTERVAL_MS = 5 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 30 * 1000;

/**
 * Lightweight polling fallback so store orders stay in sync with Rahyab even
 * when the webhook endpoint is unreachable or not configured yet.
 */
@Injectable()
export class StoreDeliverySyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StoreDeliverySyncService.name);
  private timer?: NodeJS.Timeout;
  private firstRun?: NodeJS.Timeout;

  constructor(private readonly delivery: StoreDeliveryService) {}

  onModuleInit(): void {
    this.firstRun = setTimeout(() => void this.run(), FIRST_RUN_DELAY_MS);
    this.firstRun.unref?.();
    this.timer = setInterval(() => void this.run(), SYNC_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.firstRun) {
      clearTimeout(this.firstRun);
    }
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private async run(): Promise<void> {
    try {
      await this.delivery.syncActiveShipments();
    } catch (error) {
      this.logger.error(`Delivery sync failed: ${(error as Error).message}`);
    }
  }
}
