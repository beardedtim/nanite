import type { IdGenerator } from "@nanite/use-cases";

const HEX = 16;
const BYTE_HEX_DIGITS = 2;
/** `unix_ts_ms` is 48 bits. */
const TIMESTAMP_HEX_DIGITS = 12;
const VERSION = "7";
/** `rand_a` is 12 bits. */
const RAND_A_HEX_DIGITS = 3;
/** The first hex digit of the fourth group: variant bits `10`, then 2 random bits. */
const VARIANT_DIGITS = "89ab";
/** One byte picks the variant digit; 9 more give `rand_a` and the last 60 bits of `rand_b`. */
const RANDOM_BYTES = 10;
/** The 32 hex digits, split into groups of 8-4-4-4-12. */
const GROUPS =
  /^(?<time>.{8})(?<timeLow>.{4})(?<verRandA>.{4})(?<varRandB>.{4})(?<randB>.{12})$/u;

const toHex = (byte: number) =>
  byte.toString(HEX).padStart(BYTE_HEX_DIGITS, "0");

/**
 * Lowercase UUIDv7 (RFC 9562 §5.7): the Unix time in milliseconds, then random bits. Unique
 * without coordinating with other tabs or devices, and an ID drawn in a later millisecond sorts
 * after an earlier one. Within one millisecond the order is random.
 */
export const randomIds: IdGenerator = {
  next: () => {
    const [variantByte = 0, ...randomBytes] = crypto.getRandomValues(
      new Uint8Array(RANDOM_BYTES),
    );
    const random = randomBytes.map(toHex).join("");
    const hex =
      Date.now().toString(HEX).padStart(TIMESTAMP_HEX_DIGITS, "0") +
      VERSION +
      random.slice(0, RAND_A_HEX_DIGITS) +
      VARIANT_DIGITS.charAt(variantByte % VARIANT_DIGITS.length) +
      random.slice(RAND_A_HEX_DIGITS);

    return hex.replace(
      GROUPS,
      "$<time>-$<timeLow>-$<verRandA>-$<varRandB>-$<randB>",
    );
  },
};
