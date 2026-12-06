import { ChefResponse, GenericHandler } from "@/utils/api"; 
import { createSession } from "@/lib/session";
import { ApiError, UserAuthRow, UserAuthRowToUser } from "@/utils/types"; 
import { ErrorMessages } from "@/serverConfig";
import { sql } from "@/lib/db";
import { checkPassword } from "@/lib/passwords";

const PROCESS = "Authentication";
export async function POST(req: Request) {
  return await GenericHandler(req, logInCheck, PROCESS);
}

async function logInCheck(req: Request, resp: ChefResponse) {
  const user = await req.json();
  const query =
    (await sql`SELECT User_id, username, password, email FROM Users WHERE Email = ${user.email} AND NOT is_deleted;`) as UserAuthRow[];

  if (!query.length) throw new ApiError(ErrorMessages.Auth.INVALID_CREDENTIALS, { status: 401 });
  const userInfo = query[0];

  checkPassword(user.password, userInfo.password);

  // Session holds id, username and email only
  const session = UserAuthRowToUser(userInfo);
  await createSession(session);

  // Return safe user object without password
  const response = {
    id: userInfo.user_id,
    username: userInfo.username,
    email: userInfo.email
  };

  resp.setData(response);
  return;
}
