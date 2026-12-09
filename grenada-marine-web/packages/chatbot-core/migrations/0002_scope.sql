-- Out-of-scope handling: questions unrelated to the business (weather, news,
-- recommendations elsewhere…) get a scope message instead of the
-- "not found" fallback, and are not logged as unanswered.

ALTER TABLE chatbot.tenant_config
  ADD COLUMN out_of_scope_message text NOT NULL
    DEFAULT 'I can only help with questions about our business — our services, facilities, rates and policies.',
  ADD COLUMN off_topic_examples text[] NOT NULL DEFAULT '{}';

-- answered | not_found | out_of_scope; null for user messages.
ALTER TABLE chatbot.messages
  ADD COLUMN outcome text CHECK (outcome IN ('answered', 'not_found', 'out_of_scope'));
