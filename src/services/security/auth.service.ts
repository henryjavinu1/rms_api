import { query } from '@/helpers/db.helper';
import { LoginByPinDto } from '@/models/security/loginByPin.dto';
import { LoginDto } from '@/models/security/login.dto';

/**
 * JSON shape returned by `security.fn_login` (RETURNS json). The function
 * itself RAISE EXCEPTIONs (SQLSTATE P0001) on invalid/inactive credentials,
 * so a successful resolve always carries a populated object.
 */
export interface FnLoginResult {
  id_user: string;
  nick_name: string;
  id_employee: string;
  employee_full_name: string;
  id_role: string;
  role_name: string;
  first_login: boolean;
  permissions: string[];
  menu_codes: string[];
}

/**
 * JSON shape returned by `security.fn_login_by_pin` — lighter than
 * fn_login (no permissions/menu_codes), scoped to the waiter-app flow.
 */
export interface FnLoginPinResult {
  id_user: string;
  nick_name: string;
  id_employee: string;
  employee_full_name: string;
  id_role: string;
  role_name: string;
}

interface QueryRow<T> {
  result: T;
}

export async function login(dto: LoginDto): Promise<FnLoginResult> {
  const rows = await query<QueryRow<FnLoginResult>>(
    'SELECT security.fn_login($1, $2) AS result',
    [dto.nickName, dto.password],
  );
  return rows[0].result;
}

export async function loginByPin(dto: LoginByPinDto): Promise<FnLoginPinResult> {
  const rows = await query<QueryRow<FnLoginPinResult>>(
    'SELECT security.fn_login_by_pin($1, $2) AS result',
    [dto.idBranch, dto.pinCode],
  );
  return rows[0].result;
}
