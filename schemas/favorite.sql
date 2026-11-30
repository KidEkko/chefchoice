-- Recipes a user has hearted. Guests keep theirs in localStorage until they log in or sign up,
-- when they're merged in here (see components/providers/favorites.tsx).
CREATE TABLE favorites (
  user_id integer not null references users on delete cascade,
  recipe_id integer not null references recipes on delete cascade,
  created_on timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
