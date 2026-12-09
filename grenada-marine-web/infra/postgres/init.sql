-- Runs once, as superuser, when the data volume is first created.
-- chatbot_owner runs migrations and owns the tables.
-- chatbot_app is the runtime role: not an owner, no BYPASSRLS, so RLS applies.
CREATE ROLE chatbot_owner LOGIN PASSWORD 'chatbot_owner';
CREATE ROLE chatbot_app LOGIN PASSWORD 'chatbot_app' NOBYPASSRLS;

CREATE DATABASE chatbot OWNER chatbot_owner;
CREATE DATABASE chatbot_test OWNER chatbot_owner;

\connect chatbot
CREATE EXTENSION IF NOT EXISTS vector;
GRANT CONNECT ON DATABASE chatbot TO chatbot_app;

\connect chatbot_test
CREATE EXTENSION IF NOT EXISTS vector;
GRANT CONNECT ON DATABASE chatbot_test TO chatbot_app;
