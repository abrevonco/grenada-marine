import { migrate } from "../src/infrastructure/database/migrate";

const url =
  process.env.CHATBOT_MIGRATION_DATABASE_URL ??
  "postgres://chatbot_owner:chatbot_owner@localhost:5433/chatbot";

await migrate(url, console.log);
console.log("migrations up to date");
