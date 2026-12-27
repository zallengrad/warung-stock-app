export type UserRole = 'superadmin' | 'owner';

export interface SessionPayload {
  user_id: string;
  username: string;
  nama_warung: string;
  role: UserRole;
  spreadsheet_id: string;
  spreadsheet_url?: string;
}

export type SessionUser = SessionPayload;

export interface WarungAccount {
  user_id: string;
  username: string;
  nama_warung: string;
  role: UserRole;
  spreadsheet_id: string;
  spreadsheet_url?: string;
  owner_email?: string;
  status: string;
  share_warning?: string;
}

export interface CreateWarungInput {
  nama_warung: string;
  username: string;
  password: string;
  owner_email?: string;
}

export interface AuthApiResponse {
  success: boolean;
  message?: string;
  data?: SessionPayload;
  mode?: 'gas' | 'demo';
}
