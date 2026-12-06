# Chef Choice

**Pick what you have, and we'll choose what's for dinner.**

Chef Choice is a recipe recommender. Tell it which ingredients you have on hand (or save them to your pantry once) and it ranks recipes by how much of each one you can already make.

**Live site: [chefchoice.org](https://chefchoice.org)** · New here? Start with the [User Guide](USER_GUIDE.md).

![Recommended recipes ranked by how many of their ingredients you have](docs/screenshots/home-recommendations.png)

## Features

- **Recipe recommendations.** Select ingredients and get the 10 best-matching recipes, ranked by the share of each recipe's ingredients you have, then by how few you're missing. Each result shows what you have and what you still need.
- **Pantry.** Save the ingredients you keep at home. They appear at the top of the home page picker, already selected, so you don't re-select them every time. Without an account, the pantry is saved in the browser and moves into your account when you sign up or log in.
- **Recipe browser.** All recipes with images, paging, sorting (newest, oldest, A–Z, most or fewest ingredients), a difficulty filter and search by name. Each card shows how many of the ingredients are in your pantry.
- **Ingredient filter.** Search for ingredients on the recipe browser to see recipes that use any of them, with recipes using the most of them listed first. Searched ingredients are highlighted on each card, filled in when they're also in your pantry.
- **Favorites.** Heart any recipe from its card or its page, then find it on the Favorites page (sortable, newest favorite first by default). Without an account, favorites are saved in the browser and move into your account when you sign up or log in.
- **Recipe pages.** Ingredients with amounts and notes, a checklist for what you already have, step-by-step instructions and a link to the original recipe.
- **Cost estimates.** Each recipe shows a rough cost at typical US grocery prices, and how much of it you'd still need to buy given what you have. Ingredients carry a typical per-recipe-use cost, so totals aren't scaled by quantity.
- **Accounts.** Sign up, log in, and update your username, email or password from the profile page.
- **Ingredient aliases.** Different names for the same thing ("plain flour", "all purpose flour") resolve to one ingredient, so matching isn't thrown off by wording.
- **Light and dark themes.**

<table>
  <tr>
    <td><img src="docs/screenshots/home.png" alt="Home page ingredient picker with the user's pantry pre-listed"></td>
    <td><img src="docs/screenshots/recipes.png" alt="Recipe browser with name search, ingredient filter, favorites and pantry match bars"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/recipe-detail.png" alt="Recipe page with ingredient checklist and cost estimate"></td>
    <td><img src="docs/screenshots/pantry.png" alt="Pantry editor"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/recipes-dark.png" alt="Recipe browser in dark mode"></td>
    <td><img src="docs/screenshots/login.png" alt="Login page"></td>
  </tr>
</table>

## Tech stack

| Area | Tools |
|---|---|
| Framework | [Next.js 16.3](https://nextjs.org) App Router with `cacheComponents`, React 19, TypeScript |
| UI | Tailwind CSS v4, [shadcn/ui](https://ui.shadcn.com) (Radix), lucide icons, next-themes |
| Database | [Neon](https://neon.tech) Postgres via `@neondatabase/serverless` |
| Auth | JWT sessions signed with [jose](https://github.com/panva/jose) in an http-only cookie; passwords hashed with bcrypt (per-password salt plus a server-side pepper) |
| Testing | [Vitest](https://vitest.dev), React Testing Library, jsdom |
| Hosting | [Vercel](https://vercel.com) |

## Running it locally

You need **Node 22.22 or newer** and a **Neon** Postgres database. The app talks to Neon over HTTP, so a plain local Postgres won't connect.

### 1. Install

```bash
npm install
```

### 2. Environment variables

The app reads these from `.env.local`:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `SESSION_SECRET` | Secret used to sign login sessions |
| `PEPPER` | Secret mixed into every password before hashing. |
| `DATABASE_URL_TEST` | Only for `npm run test:db`. See [Tests](#tests). |

**If you have access to the team's Vercel project**, pull the shared values instead of creating your own:

```bash
npx vercel link
npx vercel env pull .env.local
```

**Otherwise, set up your own database:**

1. Create a free project at [neon.tech](https://neon.tech) and copy its connection string into `DATABASE_URL`.
2. Generate the two secrets, e.g. with `openssl rand -base64 32`, and set `SESSION_SECRET` and `PEPPER`.
3. Create the tables, then load the recipe data. Either paste each file into the Neon SQL Editor in this order, or run them with `psql`:

   ```bash
   for f in user ingredient ingredientaliases recipe recipetoingredients pantry pantrytoingredients favorite seed; do
     psql "$DATABASE_URL" -f "schemas/$f.sql"
   done
   ```

   `seed.sql` holds the 58 recipes, their ingredients and the ingredient aliases. It adds three recipe-author accounts that can't be logged into; sign up through the app to get your own.

### 3. Start

```bash
npm run dev      # development server at http://localhost:3000
# or
npm run build && npm run start   # production build
```

## Tests

| Command | What it runs |
|---|---|
| `npm test` | Unit, route and component tests in watch mode |
| `npm run test:run` | The same, once |
| `npm run test:db` | SQL tests against a real database |
| `npm run test:all` | Everything |

`npm test` and `npm run test:run` need no database: SQL is mocked and the Next.js server modules are stubbed (see `__tests__/mocks/`). They cover password hashing, session tokens, error handling, signup validation, the recipe and favorites list parameters, guest pantry and favorites storage, the API routes, and the main components (recipe cards, pantry picker and editor, ingredient filter, name search, the user, pantry and favorites providers, and the login/signup forms).

`npm run test:db` runs the real queries: ingredient alias resolution, recipe paging, sorting and filtering, recommendation ranking, favorites (including merging a guest's favorites into an account), and a sign up → log in → pantry flow. It needs `DATABASE_URL_TEST` pointing at a **separate copy** of the database with the seed data loaded. In Neon, the easiest way is a branch of your main database. The tests refuse to run if `DATABASE_URL_TEST` matches `DATABASE_URL`, and they delete the rows they create (all prefixed `zz_test_`).

## Project structure

```
app/                 Pages (App Router) and API route handlers
  api/               JSON endpoints: auth, signup, pantry, recommendations, recipes
  recipes/           Recipe browser and recipe pages
  favorites/         Favorites page (account or browser-saved)
  pantry/  profile/  login/  signup/
components/          React components
  ui/                shadcn/ui primitives
  providers/         User, pantry and favorites context
lib/                 Server-only code
  db.ts              Shared Neon SQL client
  passwords.ts       Password hashing and checks
  session.ts         JWT session cookie handling
  actions/           Server actions: favorites, pantry, profile, user
utils/
  queries/           Shared SQL (ingredients, recipes, pantry, favorites)
  types/             Types and database row converters
  api/               Client fetch helpers and the route handler wrapper
proxy.ts             Redirects logged-out users away from the profile page
schemas/             Table definitions and seed data
__tests__/           Vitest suites (unit, api, components, db)
```

## Database

The tables are defined in `schemas/`:

- `users`, `pantries`, `pantry_to_ingredients`: accounts and saved pantries
- `recipes`, `recipe_to_ingredients`, `ingredients`: recipe data
- `ingredient_aliases`: alternate names that resolve to a canonical ingredient
- `favorites`: recipes each user has hearted

`rating.sql` and `mealprep.sql` describe planned features and aren't currently used by the app.

## Credits

Built by [KidEkko](https://github.com/KidEkko), [TheodoraG1](https://github.com/TheodoraG1) and [ProjPepper](https://github.com/ProjPepper).

Recipe data and images come from [TheMealDB](https://www.themealdb.com).
