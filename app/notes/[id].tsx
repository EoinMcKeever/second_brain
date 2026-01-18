import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  TextInput,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useNotesStore } from '@/stores/useNotesStore';
import { useTasksStore } from '@/stores/useTasksStore';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { TaskPicker } from '@/components/ui/TaskPicker';
import type { Note } from '@/types/models';

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Form state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Stores
  const { getNoteById, fetchNoteById, updateNote, deleteNote } = useNotesStore();
  const { tasks, loadTasks, getTaskById, tasksBySection, loadTasksForSection } = useTasksStore();
  const { sections } = useSectionsStore();

  // Local state for the note (fetched from DB if not in memory)
  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Get the linked task - if it doesn't exist (was deleted), linkedTask will be undefined
  // In that case, the note's taskId should be cleared
  const linkedTask = note?.taskId ? getTaskById(note.taskId) : null;
  const sectionTasks = note ? (tasksBySection[note.sectionId] || []) : [];

  // Fetch note on mount
  useEffect(() => {
    const loadNote = async () => {
      setIsLoading(true);
      const fetchedNote = await fetchNoteById(id!);
      setNote(fetchedNote);
      setIsLoading(false);
    };
    loadNote();
  }, [id]);

  // If note has a taskId but task doesn't exist, it means task was deleted
  // Clear the taskId in the note to match database state
  useEffect(() => {
    if (note?.taskId && !linkedTask && tasks.length > 0) {
      // Task was deleted, clear the reference in state
      setSelectedTaskId(null);
    }
  }, [note?.taskId, linkedTask, tasks.length]);

  // Load data when note is available
  useEffect(() => {
    if (note) {
      setTitle(note.title);
      setContent(note.content);
      setSelectedTaskId(note.taskId);
      loadTasksForSection(note.sectionId);
    }
  }, [note?.id]);

  // Also load all tasks to find the linked task
  useEffect(() => {
    loadTasks();
  }, []);

  // Sync selectedTaskId when note.taskId changes (e.g., after task deletion)
  useEffect(() => {
    if (note) {
      setSelectedTaskId(note.taskId);
    }
  }, [note?.taskId]);

  // Track changes
  useEffect(() => {
    if (!note) return;

    const changed =
      title !== note.title ||
      content !== note.content ||
      selectedTaskId !== note.taskId;

    setHasChanges(changed);
  }, [title, content, selectedTaskId, note]);

  if (isLoading || !note) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: isLoading ? 'Loading...' : 'Not Found' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>
            {isLoading ? 'Loading note...' : 'Note not found'}
          </Text>
        </View>
      </View>
    );
  }

  const section = sections.find(s => s.id === note.sectionId);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Note title is required');
      return;
    }

    try {
      await updateNote(id!, {
        title: title.trim(),
        content: content.trim(),
        taskId: selectedTaskId,
      });

      setHasChanges(false);
      Alert.alert('Saved', 'Note updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update note');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Note',
      `Are you sure you want to delete "${note.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteNote(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete note');
            }
          },
        },
      ]
    );
  };

  const handleGoBack = () => {
    if (hasChanges) {
      Alert.alert(
        'Unsaved Changes',
        'You have unsaved changes. Do you want to save before leaving?',
        [
          { text: 'Discard', style: 'destructive', onPress: () => router.back() },
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: async () => { await handleSave(); router.back(); } },
        ]
      );
    } else {
      router.back();
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Edit Note',
          headerLeft: () => (
            <Pressable onPress={handleGoBack} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <View style={styles.headerRight}>
              <Pressable onPress={handleDelete} style={{ marginRight: spacing.md }}>
                <FontAwesome name="trash-o" size={20} color={colors.error} />
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={!hasChanges}
                style={{ opacity: hasChanges ? 1 : 0.5 }}
              >
                <Text style={[styles.saveButton, { color: colors.primary }]}>Save</Text>
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Section Info */}
        {section && (
          <View style={[styles.sectionBadge, { backgroundColor: section.color + '20' }]}>
            <FontAwesome name={section.icon as any || 'folder'} size={12} color={section.color || colors.primary} />
            <Text style={[styles.sectionName, { color: section.color || colors.primary }]}>
              {section.name}
            </Text>
          </View>
        )}

        {/* Title */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={title}
          onChangeText={setTitle}
          placeholder="Note title"
          placeholderTextColor={colors.placeholder}
        />

        {/* Content */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Content</Text>
        <TextInput
          style={[styles.input, styles.textArea, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={content}
          onChangeText={setContent}
          placeholder="Write your note here..."
          placeholderTextColor={colors.placeholder}
          multiline
        />

        {/* Linked Task */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Linked Task</Text>
        <TaskPicker
          tasks={sectionTasks}
          selectedTaskId={selectedTaskId}
          onSelectTask={setSelectedTaskId}
          placeholder="No task linked"
        />

        {/* Show linked task info if exists */}
        {linkedTask && (
          <Pressable
            style={[styles.linkedTaskCard, { backgroundColor: colors.cardBackground }]}
            onPress={() => router.push(`/tasks/${linkedTask.id}` as any)}
          >
            <View style={styles.linkedTaskHeader}>
              <FontAwesome name="check-square-o" size={16} color={colors.taskAccent} />
              <Text style={[styles.linkedTaskTitle, { color: colors.text }]} numberOfLines={1}>
                {linkedTask.title}
              </Text>
              <FontAwesome name="chevron-right" size={12} color={colors.secondaryText} />
            </View>
            <View style={styles.linkedTaskMeta}>
              <View style={[
                styles.statusBadge,
                { backgroundColor: linkedTask.status === 'done' ? colors.success + '20' : colors.warning + '20' }
              ]}>
                <Text style={[
                  styles.statusText,
                  { color: linkedTask.status === 'done' ? colors.success : colors.warning }
                ]}>
                  {linkedTask.status === 'done' ? 'Completed' : 'To Do'}
                </Text>
              </View>
              {linkedTask.dueDate && (
                <Text style={[styles.linkedTaskDate, { color: colors.secondaryText }]}>
                  Due: {new Date(linkedTask.dueDate).toLocaleDateString()}
                </Text>
              )}
            </View>
          </Pressable>
        )}

        {/* Meta Info */}
        <View style={[styles.metaCard, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Created</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {new Date(note.createdAt).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Last Updated</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {new Date(note.updatedAt).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButton: {
    ...typography.body,
    fontWeight: '600',
  },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  sectionName: {
    ...typography.caption,
    fontWeight: '500',
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  input: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...typography.body,
  },
  textArea: {
    height: 200,
    textAlignVertical: 'top',
  },
  linkedTaskCard: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  linkedTaskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  linkedTaskTitle: {
    ...typography.body,
    flex: 1,
  },
  linkedTaskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    marginLeft: 24,
  },
  linkedTaskDate: {
    ...typography.caption,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  statusText: {
    ...typography.caption,
    fontWeight: '600',
  },
  metaCard: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    ...typography.caption,
    fontWeight: '500',
  },
});
