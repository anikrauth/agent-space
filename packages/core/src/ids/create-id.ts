import { customAlphabet } from "nanoid";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BLOCK_ID_PATTERN = /^b_[A-Za-z0-9]{8}$/;
const randomSuffix = customAlphabet(ALPHABET, 8);

export function createBlockId(): string {
  return `b_${randomSuffix()}`;
}

export function isBlockId(value: unknown): value is string {
  return typeof value === "string" && BLOCK_ID_PATTERN.test(value);
}
