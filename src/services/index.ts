import type { DataService } from './dataService';
import { WebStorageDataService } from './webStorageService';
import { ApiDataService } from './apiDataService';
import { DEMO_MODE } from '../lib/supabase';

// THE seam: demo mode (VITE_DEMO_MODE=true, or Supabase unconfigured) keeps
// the sessionStorage service so the marketing demo never needs a login.
// Otherwise every read/write goes through the Edge Function API.
export const dataService: DataService = DEMO_MODE
  ? new WebStorageDataService(window.sessionStorage)
  : new ApiDataService();

export type { DataService, CreateTripInput, AddExpenseInput } from './dataService';
export { profileApi, type Profile } from './apiDataService';
