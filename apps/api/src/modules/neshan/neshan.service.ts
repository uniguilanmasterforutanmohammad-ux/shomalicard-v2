import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface ReverseGeocodeResult {
  address: string | null;
  city: string | null;
  state: string | null;
  neighbourhood: string | null;
  municipalityZone: string | null;
  inTrafficZone: boolean;
  inOddEvenZone: boolean;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
}

interface NeshanReverseResponse {
  status?: string;
  formatted_address?: string;
  city?: string;
  state?: string;
  neighbourhood?: string;
  municipality_zone?: string;
  in_traffic_zone?: boolean;
  in_odd_even_zone?: boolean;
}

interface NeshanGeocodeResponse {
  status?: string;
  location?: { x?: number; y?: number };
}

/**
 * Thin server-side proxy over the Neshan web services so the API key never
 * reaches the browser. Currently Reverse Geocoding (`/v5/reverse`) and
 * Geocoding (`/v6/geocoding`); add more endpoints here as needed (see
 * `docs/neshan-platform-guide.md`).
 */
@Injectable()
export class NeshanService {
  private readonly logger = new Logger(NeshanService.name);
  // City/address lookups are stable, so cache them to save Neshan quota.
  private readonly geocodeCache = new Map<string, GeocodeResult | null>();
  private static readonly GEOCODE_CACHE_LIMIT = 500;

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return Boolean(this.config.get<string>("neshan.apiKey"));
  }

  async reverse(lat: number, lng: number): Promise<ReverseGeocodeResult> {
    const key = this.config.get<string>("neshan.apiKey");
    if (!key) {
      throw new BadRequestException("سرویس نقشهٔ نشان تنظیم نشده است");
    }
    const base = this.config.get<string>("neshan.baseUrl") ??
      "https://api.neshan.org";
    const timeout = this.config.get<number>("neshan.timeoutMs") ?? 8000;
    const url = `${base}/v5/reverse?lat=${lat}&lng=${lng}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        headers: { "Api-Key": key },
        signal: controller.signal,
      });
      if (!response.ok) {
        this.logger.warn(`Neshan reverse failed: ${response.status}`);
        throw new BadRequestException(
          `سرویس نشان پاسخ نداد (${response.status})`,
        );
      }
      const data = (await response.json()) as NeshanReverseResponse;
      return {
        address: data.formatted_address ?? null,
        city: data.city ?? null,
        state: data.state ?? null,
        neighbourhood: data.neighbourhood ?? null,
        municipalityZone: data.municipality_zone ?? null,
        inTrafficZone: Boolean(data.in_traffic_zone),
        inOddEvenZone: Boolean(data.in_odd_even_zone),
      };
    } catch (caught) {
      if (caught instanceof BadRequestException) {
        throw caught;
      }
      this.logger.warn(`Neshan reverse error: ${String(caught)}`);
      throw new BadRequestException("ارتباط با سرویس نشان برقرار نشد");
    } finally {
      clearTimeout(timer);
    }
  }

  async geocode(address: string): Promise<GeocodeResult | null> {
    const query = address.trim();
    if (!query) {
      return null;
    }
    const cacheKey = query.toLowerCase();
    if (this.geocodeCache.has(cacheKey)) {
      return this.geocodeCache.get(cacheKey) ?? null;
    }
    const key = this.config.get<string>("neshan.apiKey");
    if (!key) {
      throw new BadRequestException("سرویس نقشهٔ نشان تنظیم نشده است");
    }
    const base = this.config.get<string>("neshan.baseUrl") ??
      "https://api.neshan.org";
    const timeout = this.config.get<number>("neshan.timeoutMs") ?? 8000;
    const url = `${base}/v6/geocoding?address=${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        headers: { "Api-Key": key },
        signal: controller.signal,
      });
      if (!response.ok) {
        this.logger.warn(`Neshan geocode failed: ${response.status}`);
        throw new BadRequestException(
          `سرویس نشان پاسخ نداد (${response.status})`,
        );
      }
      const data = (await response.json()) as NeshanGeocodeResponse;
      const lng = Number(data.location?.x);
      const lat = Number(data.location?.y);
      const result =
        data.status === "OK" && Number.isFinite(lat) && Number.isFinite(lng)
          ? { lat, lng }
          : null;
      this.rememberGeocode(cacheKey, result);
      return result;
    } catch (caught) {
      if (caught instanceof BadRequestException) {
        throw caught;
      }
      this.logger.warn(`Neshan geocode error: ${String(caught)}`);
      throw new BadRequestException("ارتباط با سرویس نشان برقرار نشد");
    } finally {
      clearTimeout(timer);
    }
  }

  private rememberGeocode(key: string, result: GeocodeResult | null): void {
    if (this.geocodeCache.size >= NeshanService.GEOCODE_CACHE_LIMIT) {
      const oldest = this.geocodeCache.keys().next().value;
      if (oldest !== undefined) {
        this.geocodeCache.delete(oldest);
      }
    }
    this.geocodeCache.set(key, result);
  }
}
