import { migrate } from "../src/infrastructure/database/migrate";
import { resetSchema } from "../src/testing";
import { TEST_OWNER_URL } from "./env";

export default async function setup() {
  await resetSchema(TEST_OWNER_URL);
  await migrate(TEST_OWNER_URL);
}
