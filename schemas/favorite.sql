-- Recipes a user has hearted.
-- When one user_id or recipe_id is removed, then we also don't need their other rows
CREATE TABLE favorites (
  user_id integer not null references users on delete cascade,
  recipe_id integer not null references recipes on delete cascade,
  created_on timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
