import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dataService, profileApi } from '../services';
import type { TripBundle } from './derive';
import { DEMO_MODE } from './supabase';

/** Every trip with its expenses + recorded payments — the query most pages share. */
export function useBundles() {
  return useQuery({
    queryKey: ['bundles'],
    queryFn: async (): Promise<TripBundle[]> => {
      const trips = await dataService.listTrips();
      return Promise.all(
        trips.map(async (trip) => {
          const [expenses, settlements] = await Promise.all([
            dataService.listExpenses(trip.id),
            dataService.listSettlements(trip.id),
          ]);
          return { trip, expenses, settlements };
        }),
      );
    },
  });
}

export function useTrip(tripId: string | undefined) {
  return useQuery({
    queryKey: ['trips', tripId],
    queryFn: () => dataService.getTrip(tripId!),
    enabled: Boolean(tripId),
  });
}

export function useExpenses(tripId: string | undefined) {
  return useQuery({
    queryKey: ['expenses', tripId],
    queryFn: () => dataService.listExpenses(tripId!),
    enabled: Boolean(tripId),
  });
}

export function useSettlements(tripId: string | undefined) {
  return useQuery({
    queryKey: ['settlements', tripId],
    queryFn: () => dataService.listSettlements(tripId!),
    enabled: Boolean(tripId),
  });
}

/** The caller's account profile — authed mode only (demo uses local prefs). */
export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => profileApi.get(),
    enabled: !DEMO_MODE,
    staleTime: 60_000,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: { displayName?: string; defaultCurrency?: string }) =>
      profileApi.update(patch),
    onSuccess: (profile) => queryClient.setQueryData(['profile'], profile),
  });
}
