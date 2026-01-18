/**
 * Navigation types for Expo Router
 */

export type RootStackParamList = {
  '(tabs)': undefined;
  'ideas/[id]': { id: string };
  'tasks': undefined;
  'tasks/[id]': { id: string };
  'tasks/new': undefined;
  'goals': undefined;
  'goals/[id]': { id: string };
  'goals/new': undefined;
  'routines': undefined;
  'routines/[id]': { id: string };
  'routines/new': undefined;
  'documents': undefined;
  'documents/[id]': { id: string };
  'documents/new': undefined;
  'events/[id]': { id: string };
  'events/new': { selectedDate?: number };
};

export type TabsParamList = {
  index: undefined;
  notes: undefined;
  calendar: undefined;
};
