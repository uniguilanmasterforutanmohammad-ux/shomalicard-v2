import { randomInt } from "node:crypto";

export function randomPublicCode(): string {
  return String(randomInt(10000, 100000));
}
