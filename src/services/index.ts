import type { DataService } from './dataService';
import { WebStorageDataService } from './webStorageService';

// Demo build: sessionStorage, so every browser session starts as a fresh demo.
// Sprint 4 replaces this line with the Supabase implementation — nothing else
// in the app should change.
export const dataService: DataService = new WebStorageDataService(window.sessionStorage);

export type { DataService, CreateTripInput, AddExpenseInput } from './dataService';
