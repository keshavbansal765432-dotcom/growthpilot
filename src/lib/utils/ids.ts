import { customAlphabet } from "nanoid";

const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
const gen = customAlphabet(alphabet, 16);

export function id(prefix?: string) {
  return prefix ? `${prefix}_${gen()}` : gen();
}
