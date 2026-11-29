CREATE TABLE ingredients (
  ingredient_id serial primary key,
  name text unique not null,
  cost numeric(10,2),
  base_unit text
);