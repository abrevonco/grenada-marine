// Separate entry point: the migrator reads SQL files from disk and is only
// needed by CLI scripts, never by the request-serving runtime.
export { migrate } from "./infrastructure/database/migrate";
