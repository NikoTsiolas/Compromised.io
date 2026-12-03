-- Plain words written by fixed rules beside a CISA catalog entry's own (pipeline.plain_words):
-- a sentence for readers who do not follow security, and the catalog's stock required action in
-- plain words. Null for everything else. Re-derived on every refresh.
alter table events add column plain_summary text;
alter table events add column action_plain text;
