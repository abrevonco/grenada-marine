import { createHash } from "node:crypto";
import type { Embedder } from "../../domain/types";
import { keyTerms } from "../../application/text";

/**
 * Deterministic bag-of-stems embedding for tests: texts sharing words get
 * similar vectors, unrelated texts are near-orthogonal. Not for production.
 */
export class FakeEmbedder implements Embedder {
  readonly model = "fake-bag-of-words";
  calls = 0;

  constructor(readonly dimensions = 768) {}

  async embed(texts: string[]): Promise<number[][]> {
    this.calls++;
    return texts.map((text) => {
      const vector = new Array<number>(this.dimensions).fill(0);
      for (const term of keyTerms(text)) {
        const digest = createHash("sha256").update(term).digest();
        vector[digest.readUInt32BE(0) % this.dimensions] += 1;
      }
      // A text with no key terms still needs a valid (non-zero) vector.
      if (!vector.some((v) => v !== 0)) vector[0] = 1;
      const norm = Math.hypot(...vector);
      return vector.map((v) => v / norm);
    });
  }
}
