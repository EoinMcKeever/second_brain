import { create } from 'zustand';
import { notesRepo } from '@/services/database/repos';
import type { Note, NewNote } from '@/types/models';

interface NotesStore {
  notes: Note[];
  notesBySection: Record<string, Note[]>;
  notesByTask: Record<string, Note[]>;
  recentNotes: Note[];
  loading: boolean;
  error: string | null;

  // Actions
  loadNotes: () => Promise<void>;
  loadNotesForSection: (sectionId: string) => Promise<void>;
  loadNotesForTask: (taskId: string) => Promise<void>;
  loadRecentNotes: (limit?: number) => Promise<void>;
  createNote: (data: NewNote) => Promise<Note>;
  updateNote: (id: string, updates: Partial<NewNote>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  moveNoteToSection: (noteId: string, sectionId: string) => Promise<void>;
  assignNoteToTask: (noteId: string, taskId: string | null) => Promise<void>;
  getNoteById: (id: string) => Note | undefined;
  fetchNoteById: (id: string) => Promise<Note | null>;
  getNotesForTask: (taskId: string) => Note[];
  onTaskDeleted: (taskId: string) => void;
}

export const useNotesStore = create<NotesStore>((set, get) => ({
  notes: [],
  notesBySection: {},
  notesByTask: {},
  recentNotes: [],
  loading: false,
  error: null,

  loadNotes: async () => {
    set({ loading: true, error: null });
    try {
      const notes = await notesRepo.getAll();
      set({ notes, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load notes:', error);
    }
  },

  loadNotesForSection: async (sectionId: string) => {
    try {
      const notes = await notesRepo.getNotesForSection(sectionId);
      set({
        notesBySection: {
          ...get().notesBySection,
          [sectionId]: notes,
        },
      });
    } catch (error) {
      console.error('Failed to load notes for section:', error);
    }
  },

  loadNotesForTask: async (taskId: string) => {
    try {
      const notes = await notesRepo.getNotesForTask(taskId);
      set({
        notesByTask: {
          ...get().notesByTask,
          [taskId]: notes,
        },
      });
    } catch (error) {
      console.error('Failed to load notes for task:', error);
    }
  },

  loadRecentNotes: async (limit = 10) => {
    try {
      const notes = await notesRepo.getRecentNotes(limit);
      set({ recentNotes: notes });
    } catch (error) {
      console.error('Failed to load recent notes:', error);
    }
  },

  createNote: async (data: NewNote) => {
    try {
      const note = await notesRepo.create(data);

      set({
        notes: [note, ...get().notes],
        recentNotes: [note, ...get().recentNotes.slice(0, 9)],
      });

      // Update section cache
      const sectionNotes = get().notesBySection[data.sectionId];
      if (sectionNotes) {
        set({
          notesBySection: {
            ...get().notesBySection,
            [data.sectionId]: [note, ...sectionNotes],
          },
        });
      }

      // Update task cache if note is tagged to a task
      if (data.taskId) {
        const taskNotes = get().notesByTask[data.taskId];
        if (taskNotes) {
          set({
            notesByTask: {
              ...get().notesByTask,
              [data.taskId]: [note, ...taskNotes],
            },
          });
        }
      }

      return note;
    } catch (error) {
      console.error('Failed to create note:', error);
      throw error;
    }
  },

  updateNote: async (id: string, updates: Partial<NewNote>) => {
    try {
      await notesRepo.update(id, updates);

      const oldNote = get().getNoteById(id);
      const updatedNote = { ...oldNote!, ...updates, updatedAt: new Date().toISOString() };

      set({
        notes: get().notes.map(n => (n.id === id ? updatedNote : n)),
        recentNotes: get().recentNotes.map(n => (n.id === id ? updatedNote : n)),
      });

      // Update section cache
      if (oldNote) {
        const sectionNotes = get().notesBySection[oldNote.sectionId];
        if (sectionNotes) {
          set({
            notesBySection: {
              ...get().notesBySection,
              [oldNote.sectionId]: sectionNotes.map(n => (n.id === id ? updatedNote : n)),
            },
          });
        }

        // Update task cache if taskId changed
        if (updates.taskId !== undefined && updates.taskId !== oldNote.taskId) {
          const newNotesByTask = { ...get().notesByTask };

          // Remove from old task cache
          if (oldNote.taskId && newNotesByTask[oldNote.taskId]) {
            newNotesByTask[oldNote.taskId] = newNotesByTask[oldNote.taskId].filter(n => n.id !== id);
          }

          // Add to new task cache
          if (updates.taskId && newNotesByTask[updates.taskId]) {
            newNotesByTask[updates.taskId] = [updatedNote, ...newNotesByTask[updates.taskId]];
          }

          set({ notesByTask: newNotesByTask });
        } else if (oldNote.taskId) {
          // Update note in existing task cache
          const taskNotes = get().notesByTask[oldNote.taskId];
          if (taskNotes) {
            set({
              notesByTask: {
                ...get().notesByTask,
                [oldNote.taskId]: taskNotes.map(n => (n.id === id ? updatedNote : n)),
              },
            });
          }
        }
      }
    } catch (error) {
      console.error('Failed to update note:', error);
      throw error;
    }
  },

  deleteNote: async (id: string) => {
    try {
      const note = get().getNoteById(id);
      await notesRepo.delete(id);

      set({
        notes: get().notes.filter(n => n.id !== id),
        recentNotes: get().recentNotes.filter(n => n.id !== id),
      });

      // Update section cache
      if (note) {
        const sectionNotes = get().notesBySection[note.sectionId];
        if (sectionNotes) {
          set({
            notesBySection: {
              ...get().notesBySection,
              [note.sectionId]: sectionNotes.filter(n => n.id !== id),
            },
          });
        }

        // Update task cache
        if (note.taskId) {
          const taskNotes = get().notesByTask[note.taskId];
          if (taskNotes) {
            set({
              notesByTask: {
                ...get().notesByTask,
                [note.taskId]: taskNotes.filter(n => n.id !== id),
              },
            });
          }
        }
      }
    } catch (error) {
      console.error('Failed to delete note:', error);
      throw error;
    }
  },

  moveNoteToSection: async (noteId: string, sectionId: string) => {
    try {
      await notesRepo.moveToSection(noteId, sectionId);
      // Reload to refresh caches
      await get().loadNotes();
    } catch (error) {
      console.error('Failed to move note to section:', error);
      throw error;
    }
  },

  getNoteById: (id: string) => {
    return get().notes.find(n => n.id === id);
  },

  fetchNoteById: async (id: string) => {
    // First check in-memory
    const cached = get().getNoteById(id);
    if (cached) return cached;

    // Fetch from database
    try {
      const note = await notesRepo.getById(id);
      return note;
    } catch (error) {
      console.error('Failed to fetch note by id:', error);
      return null;
    }
  },

  assignNoteToTask: async (noteId: string, taskId: string | null) => {
    try {
      await notesRepo.assignToTask(noteId, taskId);
      await get().updateNote(noteId, { taskId });
    } catch (error) {
      console.error('Failed to assign note to task:', error);
      throw error;
    }
  },

  getNotesForTask: (taskId: string) => {
    return get().notesByTask[taskId] || [];
  },

  // Called when a task is deleted to clean up caches
  // The database sets taskId to NULL via ON DELETE SET NULL,
  // so we need to update our caches to match
  onTaskDeleted: (taskId: string) => {
    const { notesByTask, notes, notesBySection, recentNotes } = get();

    // Remove from notesByTask cache
    const newNotesByTask = { ...notesByTask };
    delete newNotesByTask[taskId];

    // Update notes that had this taskId to have null taskId
    const updateNote = (note: Note): Note =>
      note.taskId === taskId ? { ...note, taskId: null } : note;

    const updatedNotes = notes.map(updateNote);
    const updatedRecentNotes = recentNotes.map(updateNote);

    // Update notesBySection caches
    const updatedNotesBySection: Record<string, Note[]> = {};
    for (const [sectionId, sectionNotes] of Object.entries(notesBySection)) {
      updatedNotesBySection[sectionId] = sectionNotes.map(updateNote);
    }

    set({
      notesByTask: newNotesByTask,
      notes: updatedNotes,
      recentNotes: updatedRecentNotes,
      notesBySection: updatedNotesBySection,
    });
  },
}));
