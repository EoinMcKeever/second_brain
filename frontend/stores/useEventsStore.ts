import { create } from 'zustand';
import { eventsRepo } from '@/services/database/repos';
import type { Event, NewEvent } from '@/types/models';

interface EventsStore {
  events: Event[];
  eventsBySection: Record<string, Event[]>;
  upcomingEvents: Event[];
  loading: boolean;
  error: string | null;

  // Actions
  loadEvents: () => Promise<void>;
  loadEventsForSection: (sectionId: string) => Promise<void>;
  loadUpcomingEvents: (limit?: number) => Promise<void>;
  loadEventsInRange: (startISO: string, endISO: string) => Promise<Event[]>;
  createEvent: (data: NewEvent) => Promise<Event>;
  updateEvent: (id: string, updates: Partial<NewEvent>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  moveEventToSection: (eventId: string, sectionId: string) => Promise<void>;
  getEventById: (id: string) => Event | undefined;
}

export const useEventsStore = create<EventsStore>((set, get) => ({
  events: [],
  eventsBySection: {},
  upcomingEvents: [],
  loading: false,
  error: null,

  loadEvents: async () => {
    set({ loading: true, error: null });
    try {
      const events = await eventsRepo.getAll();
      set({ events, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load events:', error);
    }
  },

  loadEventsForSection: async (sectionId: string) => {
    try {
      const events = await eventsRepo.getEventsForSection(sectionId);
      set({
        eventsBySection: {
          ...get().eventsBySection,
          [sectionId]: events,
        },
      });
    } catch (error) {
      console.error('Failed to load events for section:', error);
    }
  },

  loadUpcomingEvents: async (limit = 10) => {
    try {
      const events = await eventsRepo.getUpcomingEvents(limit);
      set({ upcomingEvents: events });
    } catch (error) {
      console.error('Failed to load upcoming events:', error);
    }
  },

  loadEventsInRange: async (startISO: string, endISO: string) => {
    try {
      return await eventsRepo.getEventsInRange(startISO, endISO);
    } catch (error) {
      console.error('Failed to load events in range:', error);
      return [];
    }
  },

  createEvent: async (data: NewEvent) => {
    try {
      const event = await eventsRepo.create(data);

      set({ events: [event, ...get().events] });

      // Update section cache
      const sectionEvents = get().eventsBySection[data.sectionId];
      if (sectionEvents) {
        set({
          eventsBySection: {
            ...get().eventsBySection,
            [data.sectionId]: [event, ...sectionEvents],
          },
        });
      }

      // Refresh upcoming events
      await get().loadUpcomingEvents();

      return event;
    } catch (error) {
      console.error('Failed to create event:', error);
      throw error;
    }
  },

  updateEvent: async (id: string, updates: Partial<NewEvent>) => {
    try {
      await eventsRepo.update(id, updates);

      const oldEvent = get().getEventById(id);
      const updatedEvent = { ...oldEvent!, ...updates, updatedAt: new Date().toISOString() };

      set({
        events: get().events.map(e => (e.id === id ? updatedEvent : e)),
        upcomingEvents: get().upcomingEvents.map(e => (e.id === id ? updatedEvent : e)),
      });

      // Update section cache
      if (oldEvent) {
        const sectionEvents = get().eventsBySection[oldEvent.sectionId];
        if (sectionEvents) {
          set({
            eventsBySection: {
              ...get().eventsBySection,
              [oldEvent.sectionId]: sectionEvents.map(e => (e.id === id ? updatedEvent : e)),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to update event:', error);
      throw error;
    }
  },

  deleteEvent: async (id: string) => {
    try {
      const event = get().getEventById(id);
      await eventsRepo.delete(id);

      set({
        events: get().events.filter(e => e.id !== id),
        upcomingEvents: get().upcomingEvents.filter(e => e.id !== id),
      });

      // Update section cache
      if (event) {
        const sectionEvents = get().eventsBySection[event.sectionId];
        if (sectionEvents) {
          set({
            eventsBySection: {
              ...get().eventsBySection,
              [event.sectionId]: sectionEvents.filter(e => e.id !== id),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to delete event:', error);
      throw error;
    }
  },

  moveEventToSection: async (eventId: string, sectionId: string) => {
    try {
      await eventsRepo.moveToSection(eventId, sectionId);
      await get().loadEvents();
    } catch (error) {
      console.error('Failed to move event to section:', error);
      throw error;
    }
  },

  getEventById: (id: string) => {
    return get().events.find(e => e.id === id);
  },
}));
