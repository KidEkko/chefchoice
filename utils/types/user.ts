export interface User {
    avatar?: string;
    id: number;
    username: string;
    password?: string;
    email: string;
}

export interface UserAuthRow {
  user_id: number,
  username: string,
  password: string,
  email: string,
}

// Leaves out the password hash: the result goes into the session token, which is signed but not encrypted
export function UserAuthRowToUser(row: UserAuthRow): User {
  return {
    id: row.user_id,
    username: row.username,
    email: row.email,
  }
}