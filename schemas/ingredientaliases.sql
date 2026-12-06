-- Maps alternate / duplicate ingredient names to a single canonical ingredient.
-- e.g. 'plain flour' -> flour, 'bay leaves' -> bay leaf.
CREATE TABLE ingredient_aliases (
  alias text primary key,
  ingredient_id integer not null references ingredients on delete cascade
);
