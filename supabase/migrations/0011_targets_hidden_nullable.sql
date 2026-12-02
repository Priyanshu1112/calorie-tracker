-- T-14: hidden (safety-flagged) targets store no numbers, so the number columns must be nullable.
alter table public.targets
  alter column kcal drop not null,
  alter column protein_g drop not null,
  alter column fat_g drop not null,
  alter column carbs_g drop not null;

alter table public.targets
  add constraint targets_numbers_unless_hidden
    check (hidden or (kcal is not null and protein_g is not null and fat_g is not null and carbs_g is not null)),
  add constraint targets_hidden_no_kcal
    check (not hidden or kcal is null);
