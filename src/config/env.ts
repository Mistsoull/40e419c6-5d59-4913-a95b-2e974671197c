export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  roomPin: string;
  defaultRoom: string;
  turnUrls: string;
  turnUsername: string;
  turnCredential: string;
  hasSupabase: boolean;
}

export function getAppEnv(): AppEnv {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const roomPin = (import.meta.env.VITE_ROOM_PIN || '1234').trim();
  const defaultRoom = (import.meta.env.VITE_DEFAULT_ROOM || 'bizim-oda').trim();
  const turnUrls = (import.meta.env.VITE_TURN_URLS || '').trim();
  const turnUsername = (import.meta.env.VITE_TURN_USERNAME || '').trim();
  const turnCredential = (import.meta.env.VITE_TURN_CREDENTIAL || '').trim();

  return {
    supabaseUrl,
    supabaseAnonKey,
    roomPin,
    defaultRoom,
    turnUrls,
    turnUsername,
    turnCredential,
    hasSupabase: Boolean(supabaseUrl && supabaseAnonKey),
  };
}
