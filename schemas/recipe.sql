CREATE TABLE recipes (
  recipe_id serial primary key,
  name text not null,
  user_id integer references users,
  instructions text[],
  created_on timestamptz default current_date,
  is_deleted boolean not null default false,
  source_url text,
  image_url text,
  servings integer,
  prep_minutes integer,
  cook_minutes integer,
  difficulty text
);

-- Partial indexes: only live recipes, already in each sort's order, so a page can read the first rows
-- instead of sorting the whole table. Postgres reads an index backwards too, so the first one also
-- serves "oldest first".
CREATE INDEX recipes_live_newest_idx ON recipes (created_on DESC, recipe_id DESC) WHERE NOT is_deleted;
CREATE INDEX recipes_live_name_idx ON recipes (name, recipe_id) WHERE NOT is_deleted;

-- Trigram index for name search (ILIKE '%text%'), which a normal sorted index can't help with
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX recipes_name_trgm_idx ON recipes USING gin (name gin_trgm_ops);
