import { ChefResponse, GenericHandler } from "@/utils/api";
import { verifySession } from "@/lib/session";
import { ApiError, Pantry } from "@/utils/types";
import { ErrorMessages } from "@/serverConfig";
import { WithExistingIngredientIds } from "@/utils/queries/ingredient";
import { ReplacePantryIngredients } from "@/utils/queries/pantry";

const PROCESS = "Update Pantry";
export async function POST(req: Request) {
    return await GenericHandler(req, updatePantry, PROCESS);
}

/**
 * Replaces the logged-in user's pantry with the submitted ingredients (used by the pantry page).
 * An empty list clears the pantry; the pantry page asks the user to confirm before sending one.
 * Ideally, the two endpoints would be combined.
 */
async function updatePantry(req: Request, resp: ChefResponse) {
    const session = await verifySession();
    if (!session)
        throw new ApiError(ErrorMessages.Auth.INVALID_SESSION, { status: 401 })

    const pantry = await req.json() as Pantry;

    // Pantry items are picked from the existing ingredient list, so only known ids are accepted
    // A non-empty request with no valid ids is rejected, so a bad request can't wipe the pantry.
    const ingredients = await WithExistingIngredientIds(pantry.ingredients ?? []);
    if (pantry.ingredients?.length && !ingredients.length) {
        throw new ApiError(ErrorMessages.Pantry.UPDATE_FAILED, { status: 400 });
    }

    const pantryId = await ReplacePantryIngredients(session.id, ingredients);
    resp.setData({ pantryId, ingredients });
}
