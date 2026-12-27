export interface SessionUser {
  username: string;
  nama: string;
  role: string;
}

export interface AuthApiResponse {
  success: boolean;
  message?: string;
  data?: SessionUser;
}
