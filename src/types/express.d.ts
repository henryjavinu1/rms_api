// Identity payload decoded from the signed JWT (minted at login against
// security.fn_login). Identity fields ONLY — never sourced from the DB.
export interface AuthPayload {
  idUser: string;
  nickName: string;
  idRole: string;
}

// What the JWT middleware attaches to req.auth after revalidation.
// idUser/nickName/idRole are copied from the decoded JWT payload (AuthPayload).
// permissions is the FRESH o_permissions returned by
// security.fn_get_user_auth_status on every request.
export interface AuthContext {
  idUser: string;
  nickName: string;
  idRole: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export {};
