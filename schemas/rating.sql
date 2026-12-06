-- Table is not currently used
-- Devised on initial development. Leaving for potential future use
CREATE TABLE ratings (
  row_id serial primary key,
  user_id integer references users,
  recipe_id integer references recipes,
  unique (user_id, recipe_id),
  rating integer not null check (rating > 0 and rating < 6),
  created_on timestamptz default current_date
);