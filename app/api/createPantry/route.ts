import { ChefResponse, GenericHandler } from "@/utils/api";
import { verifySession } from "@/lib/session";
import { ApiError, Pantry } from "@/utils/types";
import { ErrorMessages } from "@/serverConfig";
import { WithExistingIngredientIds } from "@/utils/queries/ingredient";
import { ReplacePantryIngredients } from "@/utils/queries/pantry";

const PROCESS = "Create Pantry";
export async function POST(req: Request) {
    return await GenericHandler(req, createPantry, PROCESS);
}

/**
 * Saves the logged-in user's pantry. Same as updatePantry, except that at least one valid
 * ingredient is required. Calling it again replaces the pantry rather than adding duplicates.
 * Ideally, the two endpoints would be combined.
 */
async function createPantry(req: Request, resp: ChefResponse) {
    const session = await verifySession();
    if (!session)
        throw new ApiError(ErrorMessages.Auth.INVALID_SESSION, { status: 401 })

    const pantry = await req.json() as Pantry;

    // Pantry items are picked from the existing ingredient list, so only known ids are accepted
    const ingredients = await WithExistingIngredientIds(pantry.ingredients ?? []);
    if (!ingredients.length) {
        throw new ApiError(ErrorMessages.Pantry.CREATE_FAILED, { status: 400 });
    }

    const pantryId = await ReplacePantryIngredients(session.id, ingredients);
    resp.setData({ pantryId, ingredients });
}
