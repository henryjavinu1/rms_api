export type ApiResponse<T> = {
  success: boolean;
  status: number;
  data: T | null;
  message?: string;
};

export function ok<T>(data: T, status = 200): ApiResponse<T> {
  return { success: true, status, data };
}

export function fail(message: string, status = 400): ApiResponse<null> {
  return { success: false, status, data: null, message };
}
