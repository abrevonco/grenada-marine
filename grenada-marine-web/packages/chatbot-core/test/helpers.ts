import { randomUUID } from "node:crypto";
import { createChatbotEngine } from "../src";
import { FakeEmbedder } from "../src/testing";
import { TEST_APP_URL } from "./env";

export function testEngine() {
  const embedder = new FakeEmbedder();
  const engine = createChatbotEngine({ databaseUrl: TEST_APP_URL, embedder, maxConnections: 4 });
  return { engine, embedder };
}

export const uniqueSlug = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;

/** Low thresholds suit the fake embedder, whose similarities are lower than a real model's. */
export const FAKE_EMBEDDER_CONFIG = { minScore: 0.45, floorScore: 0.2 };
