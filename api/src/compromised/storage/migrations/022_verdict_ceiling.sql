-- The highest level the model may propose for a verdict (pipeline.verdict): "worth_checking" for a
-- flaw in software that businesses run, so a model never makes one "Act now"; null means no limit.
-- Not one of the five columns the email-and-teams half reads, and nullable, so a row with only
-- those five stays valid.
alter table event_verdicts add column ceiling text
    check (ceiling is null or ceiling in ('act_now', 'worth_checking', 'not_enough_known', 'no_action'));
