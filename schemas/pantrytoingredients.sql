CREATE TABLE pantry_to_ingredients (
  row_id serial primary key,
  pantry_id integer references pantries,
  ingredient_id integer references ingredients,
  amount text not null default '',
  unit text,
  note text
);

-- One row per ingredient per pantry, and fast "ingredients in this pantry" lookups.
-- No reverse (ingredient_id) index: nothing looks up pantries by ingredient.
ALTER TABLE pantry_to_ingredients ADD CONSTRAINT pantry_to_ingredients_pantry_ingredient_key UNIQUE (pantry_id, ingredient_id);
