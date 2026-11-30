CREATE TABLE recipe_to_ingredients (
  row_id serial primary key,
  recipe_id integer references recipes,
  ingredient_id integer references ingredients,
  amount text not null default '',
  unit text,
  note text
);

-- One row per ingredient per recipe. The unique index also serves "ingredients of this recipe"
-- (recipe_id comes first); the second index covers "recipes using this ingredient".
ALTER TABLE recipe_to_ingredients ADD CONSTRAINT recipe_to_ingredients_recipe_ingredient_key UNIQUE (recipe_id, ingredient_id);
CREATE INDEX recipe_to_ingredients_ingredient_idx ON recipe_to_ingredients (ingredient_id, recipe_id);
