import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

const KEY_BYTES = 32;
const DERIVATION_SALT = "shomalicard:secrets:v1";
const VERSION = "v1";

/**
 * Symmetric encryption for third-party integration secrets (e.g. Rahyab
 * delivery credentials) that must be stored reversibly but never in clear text.
 *
 * Uses AES-256-GCM. The key comes from `SECRETS_KEY` (base64 32 bytes). When it
 * is absent the key is derived deterministically from `JWT_SECRET` so an
 * existing deployment keeps working; production should always set `SECRETS_KEY`.
 */
@Injectable()
export class SecretCryptoService {
  private readonly logger = new Logger(SecretCryptoService.name);
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const raw = config.get<string>("security.secretsKey")?.trim();
    let key: Buffer | null = null;
    if (raw) {
      const decoded = Buffer.from(raw, "base64");
      if (decoded.length === KEY_BYTES) {
        key = decoded;
      } else {
        throw new Error("SECRETS_KEY must be a base64-encoded 32-byte key");
      }
    }
    if (!key) {
      if ((config.get<string>("nodeEnv") ?? "development") === "production") {
        throw new Error(
          "SECRETS_KEY must be set when NODE_ENV=production (refusing to derive a key from JWT_SECRET)",
        );
      }
      this.logger.warn(
        "SECRETS_KEY is not set; deriving an encryption key from JWT_SECRET. Set SECRETS_KEY in production.",
      );
      key = scryptSync(
        config.get<string>("jwt.secret") ?? "change-me",
        DERIVATION_SALT,
        KEY_BYTES,
      );
    }
    this.key = key;
  }

  encrypt(plainText: string): string {
    return this.encryptWithKey(this.key, plainText);
  }

  decrypt(payload: string): string {
    return this.decryptWithKey(this.key, payload);
  }

  /**
   * Derives a purpose-specific subkey from the master key via HKDF (RFC 5869)
   * and encrypts with it. Using a distinct `context` per secret family keeps
   * key material separated: compromising one family does not weaken another.
   */
  encryptWithContext(context: string, plainText: string): string {
    return this.encryptWithKey(this.contextKey(context), plainText);
  }

  decryptWithContext(context: string, payload: string): string {
    return this.decryptWithKey(this.contextKey(context), payload);
  }

  private contextKey(context: string): Buffer {
    return Buffer.from(
      hkdfSync(
        "sha256",
        this.key,
        Buffer.alloc(0),
        Buffer.from(`${DERIVATION_SALT}:${context}`, "utf8"),
        KEY_BYTES,
      ),
    );
  }

  private encryptWithKey(key: Buffer, plainText: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(plainText, "utf8"),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return [
      VERSION,
      iv.toString("base64url"),
      tag.toString("base64url"),
      encrypted.toString("base64url"),
    ].join(".");
  }

  private decryptWithKey(key: Buffer, payload: string): string {
    const [version, ivRaw, tagRaw, encryptedRaw] = payload.split(".");
    if (version !== VERSION || !ivRaw || !tagRaw || !encryptedRaw) {
      throw new Error("Invalid encrypted payload");
    }
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivRaw, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedRaw, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  }

  randomToken(bytes = 24): string {
    return randomBytes(bytes).toString("base64url");
  }

  hmacBase64Url(secret: string, payload: string): string {
    return createHmac("sha256", secret).update(payload).digest("base64url");
  }

  sha256Hex(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }

  safeEqual(left: string, right: string): boolean {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  /** Returns a non-reversible hint like `dk_ab12…` for UI display only. */
  mask(value: string): string {
    if (value.length <= 6) {
      return "••••";
    }
    return `${value.slice(0, 5)}••••${value.slice(-3)}`;
  }
}
