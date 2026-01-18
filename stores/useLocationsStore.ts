import { create } from 'zustand';
import { locationsRepo } from '@/services/database/repos';
import type { Location, NewLocation, LocationTravelTime, NewLocationTravelTime } from '@/types/models';

interface LocationsStore {
  locations: Location[];
  travelTimes: LocationTravelTime[];
  defaultLocation: Location | null;
  loading: boolean;
  error: string | null;

  // Actions
  loadLocations: () => Promise<void>;
  loadTravelTimes: () => Promise<void>;
  createLocation: (data: NewLocation) => Promise<Location>;
  updateLocation: (id: string, updates: Partial<NewLocation>) => Promise<void>;
  deleteLocation: (id: string) => Promise<boolean>;
  setDefaultLocation: (id: string) => Promise<void>;
  reorderLocations: (orderedIds: string[]) => Promise<void>;

  // Travel times
  setTravelTime: (data: NewLocationTravelTime) => Promise<LocationTravelTime>;
  getTravelTime: (fromId: string, toId: string, mode?: LocationTravelTime['travelMode']) => number | null;
  deleteTravelTime: (id: string) => Promise<void>;

  // Getters
  getLocationById: (id: string) => Location | undefined;
}

export const useLocationsStore = create<LocationsStore>((set, get) => ({
  locations: [],
  travelTimes: [],
  defaultLocation: null,
  loading: false,
  error: null,

  loadLocations: async () => {
    set({ loading: true, error: null });
    try {
      const locations = await locationsRepo.getAll();
      const defaultLocation = locations.find(l => l.isDefault) || null;
      set({ locations, defaultLocation, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load locations:', error);
    }
  },

  loadTravelTimes: async () => {
    try {
      const travelTimes = await locationsRepo.getAllTravelTimes();
      set({ travelTimes });
    } catch (error) {
      console.error('Failed to load travel times:', error);
    }
  },

  createLocation: async (data: NewLocation) => {
    try {
      const location = await locationsRepo.create(data);
      const locations = [...get().locations, location].sort((a, b) => a.sortIndex - b.sortIndex);
      const defaultLocation = data.isDefault ? location : get().defaultLocation;
      set({ locations, defaultLocation });
      return location;
    } catch (error) {
      console.error('Failed to create location:', error);
      throw error;
    }
  },

  updateLocation: async (id: string, updates: Partial<NewLocation>) => {
    try {
      await locationsRepo.update(id, updates);
      let locations = get().locations.map(l =>
        l.id === id ? { ...l, ...updates, updatedAt: new Date().toISOString() } : l
      );

      // If setting as default, unset others
      if (updates.isDefault) {
        locations = locations.map(l => ({
          ...l,
          isDefault: l.id === id,
        }));
      }

      const defaultLocation = locations.find(l => l.isDefault) || null;
      set({ locations, defaultLocation });
    } catch (error) {
      console.error('Failed to update location:', error);
      throw error;
    }
  },

  deleteLocation: async (id: string) => {
    try {
      const success = await locationsRepo.delete(id);
      if (success) {
        const locations = get().locations.filter(l => l.id !== id);
        const defaultLocation = locations.find(l => l.isDefault) || null;
        // Also remove related travel times
        const travelTimes = get().travelTimes.filter(
          t => t.fromLocationId !== id && t.toLocationId !== id
        );
        set({ locations, defaultLocation, travelTimes });
      }
      return success;
    } catch (error) {
      console.error('Failed to delete location:', error);
      throw error;
    }
  },

  setDefaultLocation: async (id: string) => {
    try {
      await locationsRepo.update(id, { isDefault: true });
      const locations = get().locations.map(l => ({
        ...l,
        isDefault: l.id === id,
      }));
      const defaultLocation = locations.find(l => l.isDefault) || null;
      set({ locations, defaultLocation });
    } catch (error) {
      console.error('Failed to set default location:', error);
      throw error;
    }
  },

  reorderLocations: async (orderedIds: string[]) => {
    try {
      await locationsRepo.reorder(orderedIds);
      const locations = get().locations;
      const reordered = orderedIds
        .map((id, index) => {
          const location = locations.find(l => l.id === id);
          return location ? { ...location, sortIndex: index } : null;
        })
        .filter((l): l is Location => l !== null);
      set({ locations: reordered });
    } catch (error) {
      console.error('Failed to reorder locations:', error);
      throw error;
    }
  },

  setTravelTime: async (data: NewLocationTravelTime) => {
    try {
      const travelTime = await locationsRepo.setTravelTime(data);
      const existing = get().travelTimes.find(t => t.id === travelTime.id);
      let travelTimes: LocationTravelTime[];
      if (existing) {
        travelTimes = get().travelTimes.map(t =>
          t.id === travelTime.id ? travelTime : t
        );
      } else {
        travelTimes = [...get().travelTimes, travelTime];
      }
      set({ travelTimes });
      return travelTime;
    } catch (error) {
      console.error('Failed to set travel time:', error);
      throw error;
    }
  },

  getTravelTime: (fromId: string, toId: string, mode: LocationTravelTime['travelMode'] = 'driving') => {
    const time = get().travelTimes.find(
      t => t.fromLocationId === fromId && t.toLocationId === toId && t.travelMode === mode
    );
    return time?.travelMinutes ?? null;
  },

  deleteTravelTime: async (id: string) => {
    try {
      await locationsRepo.deleteTravelTime(id);
      set({ travelTimes: get().travelTimes.filter(t => t.id !== id) });
    } catch (error) {
      console.error('Failed to delete travel time:', error);
      throw error;
    }
  },

  getLocationById: (id: string) => {
    return get().locations.find(l => l.id === id);
  },
}));
