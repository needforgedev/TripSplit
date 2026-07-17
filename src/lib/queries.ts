import { useQuery } from '@tanstack/react-query';
import { dataService } from '../services';
import type { TripBundle } from './derive';

/** Every trip with its expenses — the query most pages share. */
export function useBundles() {
  return useQuery({
    queryKey: ['bundles'],
    queryFn: async (): Promise<TripBundle[]> => {
      const trips = await dataService.listTrips();
      return Promise.all(
        trips.map(async (trip) => ({ trip, expenses: await dataService.listExpenses(trip.id) })),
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
