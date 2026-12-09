export const TEST_OWNER_URL =
  process.env.CHATBOT_TEST_MIGRATION_DATABASE_URL ??
  "postgres://chatbot_owner:chatbot_owner@localhost:5433/chatbot_test";
export const TEST_APP_URL =
  process.env.CHATBOT_TEST_DATABASE_URL ?? "postgres://chatbot_app:chatbot_app@localhost:5433/chatbot_test";
