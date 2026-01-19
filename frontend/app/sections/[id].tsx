import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { useGoalsStore } from '@/stores/useGoalsStore';
import { useTasksStore } from '@/stores/useTasksStore';
import { useNotesStore } from '@/stores/useNotesStore';
import { useEventsStore } from '@/stores/useEventsStore';
import { GoalPicker } from '@/components/ui/GoalPicker';
import { DependencyPicker } from '@/components/ui/DependencyPicker';
import { DateTimePicker } from '@/components/ui/DateTimePicker';
import { TaskPicker } from '@/components/ui/TaskPicker';
import { useLocationsStore } from '@/stores/useLocationsStore';
import type { Goal, Task, Note, Event, TaskType } from '@/types/models';

const TASK_TYPE_OPTIONS: { value: TaskType; label: string; icon: string; color: string }[] = [
  { value: 'general', label: 'General', icon: 'tasks', color: '#6B8EC9' },
  { value: 'non_negotiable', label: 'Non-negotiable', icon: 'exclamation-circle', color: '#D97066' },
  { value: 'exercise', label: 'Exercise', icon: 'heartbeat', color: '#E74C3C' },
  { value: 'deep_work', label: 'Deep Work', icon: 'lightbulb-o', color: '#9B59B6' },
  { value: 'shallow_work', label: 'Shallow Work', icon: 'envelope', color: '#3498DB' },
  { value: 'hobby', label: 'Hobby', icon: 'gamepad', color: '#2ECC71' },
  { value: 'social', label: 'Social', icon: 'users', color: '#F39C12' },
  { value: 'rest', label: 'Rest', icon: 'bed', color: '#1ABC9C' },
  { value: 'cleaning', label: 'Cleaning', icon: 'home', color: '#95A5A6' },
  { value: 'commute', label: 'Commute', icon: 'car', color: '#34495E' },
];

const PRIORITY_OPTIONS = [
  { value: 1, label: 'P1', color: '#D97066' },
  { value: 2, label: 'P2', color: '#E8C468' },
  { value: 3, label: 'P3', color: '#6B8EC9' },
  { value: 4, label: 'P4', color: '#86BCAA' },
  { value: 5, label: 'P5', color: '#9CA3AF' },
];

type SectionTab = 'goals' | 'tasks' | 'notes' | 'events';

const TABS: { key: SectionTab; label: string; icon: React.ComponentProps<typeof FontAwesome>['name'] }[] = [
  { key: 'goals', label: 'Goals', icon: 'bullseye' },
  { key: 'tasks', label: 'Tasks', icon: 'check-square-o' },
  { key: 'notes', label: 'Notes', icon: 'sticky-note-o' },
  { key: 'events', label: 'Events', icon: 'calendar' },
];

export default function SectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [activeTab, setActiveTab] = useState<SectionTab>('tasks');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [selectedDependencyIds, setSelectedDependencyIds] = useState<string[]>([]);
  const [selectedTaskIdForNote, setSelectedTaskIdForNote] = useState<string | null>(null);
  const [taskDueDate, setTaskDueDate] = useState<Date | null>(null);
  const [goalTargetDate, setGoalTargetDate] = useState<Date | null>(null);
  const [goalDescription, setGoalDescription] = useState('');

  // Task scheduling options
  const [showSchedulingOptions, setShowSchedulingOptions] = useState(false);
  const [taskType, setTaskType] = useState<TaskType>('general');
  const [taskLocationId, setTaskLocationId] = useState<string | null>(null);
  const [taskPriority, setTaskPriority] = useState(3);
  const [taskDurationMinutes, setTaskDurationMinutes] = useState(30);

  const { getSectionById, deleteSection, loadSections } = useSectionsStore();
  const { goalsBySection, loadGoalsForSection, createGoal, deleteGoal, goalProgress, loadProgressForGoals, refreshGoalProgress } = useGoalsStore();
  const { tasksBySection, loadTasksForSection, createTask, completeTask, deleteTask, dependencyCounts, loadDependencyCountsForTasks } = useTasksStore();
  const { notesBySection, loadNotesForSection, createNote, deleteNote } = useNotesStore();
  const { eventsBySection, loadEventsForSection, createEvent, deleteEvent } = useEventsStore();
  const { locations, loadLocations } = useLocationsStore();

  const section = getSectionById(id!);
  const goals = goalsBySection[id!] || [];
  const tasks = tasksBySection[id!] || [];
  const notes = notesBySection[id!] || [];
  const events = eventsBySection[id!] || [];

  useEffect(() => {
    if (id) {
      loadSections();
      loadGoalsForSection(id);
      loadTasksForSection(id);
      loadNotesForSection(id);
      loadEventsForSection(id);
      loadLocations();
    }
  }, [id]);

  // Load dependency counts when tasks change
  useEffect(() => {
    if (tasks.length > 0) {
      const taskIds = tasks.map(t => t.id);
      loadDependencyCountsForTasks(taskIds);
    }
  }, [tasks.length]);

  // Load goal progress when goals change
  useEffect(() => {
    if (goals.length > 0) {
      const goalIds = goals.map(g => g.id);
      loadProgressForGoals(goalIds);
    }
  }, [goals.length]);

  if (!section) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>Loading section...</Text>
        </View>
      </View>
    );
  }

  const handleDeleteSection = () => {
    if (section.isSystem) {
      Alert.alert('Cannot Delete', 'System sections cannot be deleted.');
      return;
    }

    Alert.alert(
      'Delete Section',
      `Are you sure you want to delete "${section.name}"? All items inside will be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSection(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete section');
            }
          },
        },
      ]
    );
  };

  const handleCreateItem = async () => {
    if (!newItemTitle.trim()) return;

    try {
      if (activeTab === 'goals') {
        await createGoal({
          sectionId: id!,
          title: newItemTitle.trim(),
          description: goalDescription.trim() || null,
          targetDate: goalTargetDate?.toISOString() || null,
          status: 'active',
        });
        loadGoalsForSection(id!);
      } else if (activeTab === 'tasks') {
        await createTask({
          sectionId: id!,
          title: newItemTitle.trim(),
          goalId: selectedGoalId,
          parentTaskId: null,
          sortIndex: 0,
          description: null,
          status: 'todo',
          priority: taskPriority,
          effort: 2,
          durationMinutes: taskDurationMinutes,
          dueDate: taskDueDate?.toISOString() || null,
          scheduledStart: null,
          scheduledEnd: null,
          energyLevel: null,
          timeWindowStart: null,
          timeWindowEnd: null,
          reminderEnabled: true,
          reminderOffsetMinutes: 5,
          reminderNotificationId: null,
          // Scheduling optimization fields
          taskType,
          customTypeName: null,
          locationId: taskLocationId,
          frequencyType: 'once',
          frequencyCount: 1,
          frequencyDays: null,
          timeOfDayPreference: 'any',
          isFlexible: true,
          mustStartAfter: null,
          mustEndBefore: null,
          canBeSplit: false,
          minSessionMinutes: null,
          sessionTypeId: null,
        }, selectedDependencyIds.length > 0 ? selectedDependencyIds : undefined);
        loadTasksForSection(id!);
        // Refresh goal progress if task is linked to a goal
        if (selectedGoalId) {
          refreshGoalProgress(selectedGoalId);
        }
      } else if (activeTab === 'notes') {
        await createNote({
          sectionId: id!,
          taskId: selectedTaskIdForNote,
          title: newItemTitle.trim(),
          content: '',
        });
        loadNotesForSection(id!);
      } else if (activeTab === 'events') {
        const now = new Date();
        const endTime = new Date(now.getTime() + 60 * 60 * 1000);
        await createEvent({
          sectionId: id!,
          title: newItemTitle.trim(),
          startsAt: now.toISOString(),
          endsAt: endTime.toISOString(),
          location: null,
        });
        loadEventsForSection(id!);
      }

      setShowCreateModal(false);
      setNewItemTitle('');
      setSelectedGoalId(null);
      setSelectedDependencyIds([]);
      setSelectedTaskIdForNote(null);
      setTaskDueDate(null);
      setGoalTargetDate(null);
      setGoalDescription('');
      // Reset scheduling options
      setShowSchedulingOptions(false);
      setTaskType('general');
      setTaskLocationId(null);
      setTaskPriority(3);
      setTaskDurationMinutes(30);
    } catch (error) {
      Alert.alert('Error', `Failed to create ${activeTab.slice(0, -1)}`);
    }
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setNewItemTitle('');
    setSelectedGoalId(null);
    setSelectedDependencyIds([]);
    setSelectedTaskIdForNote(null);
    setTaskDueDate(null);
    setGoalTargetDate(null);
    setGoalDescription('');
    // Reset scheduling options
    setShowSchedulingOptions(false);
    setTaskType('general');
    setTaskLocationId(null);
    setTaskPriority(3);
    setTaskDurationMinutes(30);
  };

  const handleDeleteGoal = (goal: Goal) => {
    Alert.alert('Delete Goal', `Delete "${goal.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteGoal(goal.id);
          loadGoalsForSection(id!);
        },
      },
    ]);
  };

  const handleDeleteTask = (task: Task) => {
    Alert.alert('Delete Task', `Delete "${task.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTask(task.id);
          loadTasksForSection(id!);
        },
      },
    ]);
  };

  const handleDeleteNote = (note: Note) => {
    Alert.alert('Delete Note', `Delete "${note.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(note.id);
          loadNotesForSection(id!);
        },
      },
    ]);
  };

  const handleDeleteEvent = (event: Event) => {
    Alert.alert('Delete Event', `Delete "${event.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteEvent(event.id);
          loadEventsForSection(id!);
        },
      },
    ]);
  };

  const formatDate = (isoDate: string): string => {
    const date = new Date(isoDate);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  // Get tasks linked to a specific goal
  const getTasksForGoal = (goalId: string): Task[] => {
    return tasks.filter(t => t.goalId === goalId);
  };

  const renderGoals = () => (
    <>
      {goals.length === 0 ? (
        <View style={styles.emptyState}>
          <FontAwesome name="bullseye" size={48} color={colors.secondaryText} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No goals yet
          </Text>
        </View>
      ) : (
        goals.map(goal => {
          const progress = goalProgress[goal.id] || { total: 0, completed: 0 };
          const progressPercent = progress.total > 0 ? (progress.completed / progress.total) * 100 : 0;
          const linkedTasks = getTasksForGoal(goal.id);

          return (
            <View key={goal.id} style={[styles.goalCard, { backgroundColor: colors.cardBackground }]}>
              {/* Goal Header */}
              <View style={styles.goalHeader}>
                <Pressable style={styles.goalHeaderLeft} onPress={() => router.push(`/goals/${goal.id}` as any)}>
                  <FontAwesome name="bullseye" size={16} color={section.color || colors.primary} />
                  <View style={styles.goalHeaderInfo}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>{goal.title}</Text>
                    {goal.targetDate && (
                      <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                        Target: {formatDate(goal.targetDate)}
                      </Text>
                    )}
                  </View>
                </Pressable>
                <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} style={{ marginRight: spacing.sm }} />
                <Pressable onPress={() => handleDeleteGoal(goal)} hitSlop={8}>
                  <FontAwesome name="trash-o" size={16} color={colors.error} />
                </Pressable>
              </View>

              {/* Progress Section */}
              {progress.total > 0 && (
                <View style={styles.progressSection}>
                  <View style={styles.progressHeader}>
                    <Text style={[styles.progressText, { color: colors.secondaryText }]}>
                      {progress.completed}/{progress.total} tasks completed
                    </Text>
                    <Text style={[styles.progressPercent, { color: section.color || colors.primary }]}>
                      {Math.round(progressPercent)}%
                    </Text>
                  </View>
                  <View style={[styles.progressBarBackground, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          backgroundColor: section.color || colors.primary,
                          width: `${progressPercent}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              )}

              {/* Linked Tasks */}
              {linkedTasks.length > 0 && (
                <View style={styles.linkedTasksSection}>
                  <Text style={[styles.linkedTasksLabel, { color: colors.secondaryText }]}>
                    Linked Tasks
                  </Text>
                  {linkedTasks.map(task => {
                    const depInfo = dependencyCounts[task.id];
                    const hasIncompleteDeps = depInfo && depInfo.incomplete > 0;

                    return (
                      <View key={task.id} style={styles.linkedTaskItem}>
                        <Pressable
                          style={[
                            styles.linkedTaskCheckbox,
                            { borderColor: hasIncompleteDeps ? colors.warning : colors.border },
                          ]}
                          onPress={() => handleCompleteTask(task)}
                        >
                          {hasIncompleteDeps ? (
                            <FontAwesome name="lock" size={8} color={colors.warning} />
                          ) : null}
                        </Pressable>
                        <Text
                          style={[
                            styles.linkedTaskTitle,
                            { color: colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {task.title}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Empty Tasks State */}
              {progress.total === 0 && (
                <View style={styles.noTasksHint}>
                  <Text style={[styles.noTasksHintText, { color: colors.placeholder }]}>
                    No tasks linked to this goal yet
                  </Text>
                </View>
              )}
            </View>
          );
        })
      )}
    </>
  );

  const getGoalById = (goalId: string | null) => {
    if (!goalId) return null;
    return goals.find(g => g.id === goalId) || null;
  };

  const handleCompleteTask = async (task: Task) => {
    const result = await completeTask(task.id);
    if (result.blocked) {
      const blockingNames = result.blockingTasks.map(t => `• ${t.title}`).join('\n');
      Alert.alert(
        'Cannot Complete',
        `This task depends on other tasks that aren't done yet:\n\n${blockingNames}`,
        [{ text: 'OK' }]
      );
    } else if (task.goalId) {
      // Refresh goal progress when task is completed
      refreshGoalProgress(task.goalId);
    }
    loadTasksForSection(id!);
  };

  const renderTasks = () => (
    <>
      {tasks.length === 0 ? (
        <View style={styles.emptyState}>
          <FontAwesome name="check-circle" size={48} color={colors.success} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No tasks in this section
          </Text>
        </View>
      ) : (
        tasks.map(task => {
          const linkedGoal = getGoalById(task.goalId);
          const depInfo = dependencyCounts[task.id];
          const hasIncompleteDeps = depInfo && depInfo.incomplete > 0;

          return (
            <View key={task.id} style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}>
              <Pressable
                style={[
                  styles.checkbox,
                  { borderColor: hasIncompleteDeps ? colors.warning : colors.border },
                ]}
                onPress={() => handleCompleteTask(task)}
              >
                {hasIncompleteDeps ? (
                  <FontAwesome name="lock" size={10} color={colors.warning} />
                ) : null}
              </Pressable>
              <Pressable style={styles.itemInfo} onPress={() => router.push(`/tasks/${task.id}` as any)}>
                <Text
                  style={[
                    styles.itemTitle,
                    { color: colors.text },
                  ]}
                >
                  {task.title}
                </Text>
                {linkedGoal && (
                  <View style={styles.goalTag}>
                    <FontAwesome name="bullseye" size={10} color={colors.primary} />
                    <Text style={[styles.goalTagText, { color: colors.primary }]}>
                      {linkedGoal.title}
                    </Text>
                  </View>
                )}
                {hasIncompleteDeps && (
                  <View style={styles.dependencyTag}>
                    <FontAwesome name="link" size={10} color={colors.warning} />
                    <Text style={[styles.dependencyTagText, { color: colors.warning }]}>
                      Waiting on {depInfo.incomplete} task{depInfo.incomplete > 1 ? 's' : ''}
                    </Text>
                  </View>
                )}
                {task.dueDate && (
                  <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                    Due: {formatDate(task.dueDate)}
                  </Text>
                )}
              </Pressable>
              <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} style={{ marginRight: spacing.sm }} />
              <Pressable onPress={() => handleDeleteTask(task)} hitSlop={8}>
                <FontAwesome name="trash-o" size={16} color={colors.error} />
              </Pressable>
            </View>
          );
        })
      )}
    </>
  );

  const renderNotes = () => (
    <>
      {notes.length === 0 ? (
        <View style={styles.emptyState}>
          <FontAwesome name="sticky-note-o" size={48} color={colors.secondaryText} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No notes yet
          </Text>
        </View>
      ) : (
        notes.map(note => {
          // Only show linked task if it still exists
          const linkedTask = note.taskId ? tasks.find(t => t.id === note.taskId) : null;
          return (
            <Pressable
              key={note.id}
              style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}
              onPress={() => router.push(`/notes/${note.id}` as any)}
            >
              <View style={styles.itemMain}>
                <FontAwesome name="sticky-note-o" size={16} color={colors.ideaAccent} />
                <View style={styles.itemInfo}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>{note.title}</Text>
                  {linkedTask && (
                    <View style={styles.linkedTaskTag}>
                      <FontAwesome name="link" size={10} color={colors.taskAccent} />
                      <Text style={[styles.linkedTaskTagText, { color: colors.taskAccent }]} numberOfLines={1}>
                        {linkedTask.title}
                      </Text>
                    </View>
                  )}
                  <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                    Updated: {formatDate(note.updatedAt)}
                  </Text>
                </View>
              </View>
              <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} style={{ marginRight: spacing.sm }} />
              <Pressable onPress={(e) => { e.stopPropagation(); handleDeleteNote(note); }} hitSlop={8}>
                <FontAwesome name="trash-o" size={16} color={colors.error} />
              </Pressable>
            </Pressable>
          );
        })
      )}
    </>
  );

  const renderEvents = () => (
    <>
      {events.length === 0 ? (
        <View style={styles.emptyState}>
          <FontAwesome name="calendar-o" size={48} color={colors.secondaryText} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No events yet
          </Text>
        </View>
      ) : (
        events.map(event => (
          <View key={event.id} style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.itemMain}>
              <FontAwesome name="calendar" size={16} color={colors.taskAccent} />
              <View style={styles.itemInfo}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>{event.title}</Text>
                <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                  {formatDate(event.startsAt)}
                </Text>
                {event.location && (
                  <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                    {event.location}
                  </Text>
                )}
              </View>
            </View>
            <Pressable onPress={() => handleDeleteEvent(event)} hitSlop={8}>
              <FontAwesome name="trash-o" size={16} color={colors.error} />
            </Pressable>
          </View>
        ))
      )}
    </>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'goals':
        return renderGoals();
      case 'tasks':
        return renderTasks();
      case 'notes':
        return renderNotes();
      case 'events':
        return renderEvents();
    }
  };

  const getItemCount = (tab: SectionTab): number => {
    switch (tab) {
      case 'goals':
        return goals.length;
      case 'tasks':
        return tasks.length;
      case 'notes':
        return notes.length;
      case 'events':
        return events.length;
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: section.name,
          headerRight: () =>
            !section.isSystem ? (
              <Pressable onPress={handleDeleteSection} style={{ marginRight: spacing.sm }}>
                <FontAwesome name="trash-o" size={20} color={colors.error} />
              </Pressable>
            ) : null,
        }}
      />

      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Section Header */}
        <View style={[styles.header, { backgroundColor: (section.color || colors.primary) + '15' }]}>
          <View style={[styles.iconContainer, { backgroundColor: (section.color || colors.primary) + '25' }]}>
            <FontAwesome
              name={(section.icon as any) || 'folder'}
              size={32}
              color={section.color || colors.primary}
            />
          </View>
          <View style={styles.headerInfo}>
            <Text style={[styles.sectionName, { color: colors.text }]}>{section.name}</Text>
            <Text style={[styles.sectionStats, { color: colors.secondaryText }]}>
              {goals.length} goals, {tasks.length} tasks, {notes.length} notes, {events.length} events
            </Text>
          </View>
        </View>

        {/* Tab Selector */}
        <View style={[styles.tabRow, { backgroundColor: colors.cardBackground }]}>
          {TABS.map(tab => (
            <Pressable
              key={tab.key}
              style={[
                styles.tab,
                activeTab === tab.key && { backgroundColor: (section.color || colors.primary) + '20' },
              ]}
              onPress={() => setActiveTab(tab.key)}
            >
              <FontAwesome
                name={tab.icon}
                size={14}
                color={activeTab === tab.key ? section.color || colors.primary : colors.secondaryText}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: activeTab === tab.key ? section.color || colors.primary : colors.secondaryText },
                ]}
              >
                {tab.label}
              </Text>
              {getItemCount(tab.key) > 0 && (
                <View style={[styles.tabBadge, { backgroundColor: colors.border }]}>
                  <Text style={[styles.tabBadgeText, { color: colors.secondaryText }]}>
                    {getItemCount(tab.key)}
                  </Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>

        {/* Content */}
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
          {renderTabContent()}
        </ScrollView>

        {/* FAB */}
        <Pressable
          style={[styles.fab, { backgroundColor: section.color || colors.primary }]}
          onPress={() => setShowCreateModal(true)}
        >
          <FontAwesome name="plus" size={24} color="#fff" />
        </Pressable>
      </View>

      {/* Create Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={closeCreateModal}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                New {activeTab.slice(0, -1).charAt(0).toUpperCase() + activeTab.slice(1, -1)}
              </Text>
              <Pressable onPress={closeCreateModal} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <TextInput
              style={[styles.input, {
                backgroundColor: colors.cardBackground,
                color: colors.text,
                borderColor: colors.border,
              }]}
              placeholder={`Enter ${activeTab.slice(0, -1)} title...`}
              placeholderTextColor={colors.placeholder}
              value={newItemTitle}
              onChangeText={setNewItemTitle}
              autoFocus
            />

            {/* Goal Picker for Tasks */}
            {activeTab === 'tasks' && (
              <View style={styles.goalPickerContainer}>
                <Text style={[styles.goalPickerLabel, { color: colors.secondaryText }]}>
                  Link to Goal (optional)
                </Text>
                <GoalPicker
                  goals={goals}
                  selectedGoalId={selectedGoalId}
                  onSelectGoal={setSelectedGoalId}
                  placeholder="No goal"
                />
              </View>
            )}

            {/* Dependency Picker for Tasks */}
            {activeTab === 'tasks' && tasks.length > 0 && (
              <View style={styles.dependencyPickerContainer}>
                <Text style={[styles.dependencyPickerLabel, { color: colors.secondaryText }]}>
                  Depends on (must complete first)
                </Text>
                <DependencyPicker
                  availableTasks={tasks}
                  selectedTaskIds={selectedDependencyIds}
                  onSelectTasks={setSelectedDependencyIds}
                />
              </View>
            )}

            {/* Due Date Picker for Tasks */}
            {activeTab === 'tasks' && (
              <View style={styles.datePickerContainer}>
                <Text style={[styles.datePickerLabel, { color: colors.secondaryText }]}>
                  Due Date (optional)
                </Text>
                <DateTimePicker
                  value={taskDueDate}
                  onChange={setTaskDueDate}
                  placeholder="No due date"
                />
              </View>
            )}

            {/* Scheduling Options for Tasks */}
            {activeTab === 'tasks' && (
              <>
                <Pressable
                  style={[styles.schedulingToggle, { backgroundColor: colors.cardBackground }]}
                  onPress={() => setShowSchedulingOptions(!showSchedulingOptions)}
                >
                  <View style={styles.schedulingToggleLeft}>
                    <FontAwesome name="calendar-check-o" size={16} color={colors.primary} />
                    <Text style={[styles.schedulingToggleText, { color: colors.text }]}>
                      Scheduling Options
                    </Text>
                  </View>
                  <FontAwesome
                    name={showSchedulingOptions ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={colors.secondaryText}
                  />
                </Pressable>

                {showSchedulingOptions && (
                  <View style={[styles.schedulingOptionsContainer, { backgroundColor: colors.cardBackground }]}>
                    {/* Priority & Duration Row */}
                    <View style={styles.priorityDurationRow}>
                      <View style={styles.prioritySection}>
                        <Text style={[styles.schedulingLabel, { color: colors.secondaryText }]}>Priority</Text>
                        <View style={styles.priorityRow}>
                          {PRIORITY_OPTIONS.map(opt => (
                            <Pressable
                              key={opt.value}
                              style={[
                                styles.priorityButton,
                                {
                                  backgroundColor: taskPriority === opt.value ? opt.color + '20' : colors.background,
                                  borderColor: taskPriority === opt.value ? opt.color : colors.border,
                                },
                              ]}
                              onPress={() => setTaskPriority(opt.value)}
                            >
                              <Text style={[styles.priorityButtonText, { color: taskPriority === opt.value ? opt.color : colors.secondaryText }]}>
                                {opt.label}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                      <View style={styles.durationSection}>
                        <Text style={[styles.schedulingLabel, { color: colors.secondaryText }]}>Duration (min)</Text>
                        <View style={styles.durationInputRow}>
                          <TextInput
                            style={[styles.durationInput, {
                              backgroundColor: colors.background,
                              color: colors.text,
                              borderColor: colors.border,
                            }]}
                            value={String(taskDurationMinutes)}
                            onChangeText={(text) => {
                              const num = parseInt(text, 10);
                              if (!isNaN(num) && num > 0) {
                                setTaskDurationMinutes(num);
                              } else if (text === '') {
                                setTaskDurationMinutes(0);
                              }
                            }}
                            keyboardType="numeric"
                            placeholder="30"
                            placeholderTextColor={colors.placeholder}
                          />
                          <Text style={[styles.durationUnit, { color: colors.secondaryText }]}>min</Text>
                        </View>
                      </View>
                    </View>

                    {/* Task Type */}
                    <Text style={[styles.schedulingLabel, { color: colors.secondaryText }]}>Task Type</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.schedulingScroll}>
                      <View style={styles.schedulingRow}>
                        {TASK_TYPE_OPTIONS.map(opt => (
                          <Pressable
                            key={opt.value}
                            style={[
                              styles.schedulingChip,
                              {
                                backgroundColor: taskType === opt.value ? opt.color + '20' : colors.background,
                                borderColor: taskType === opt.value ? opt.color : colors.border,
                              },
                            ]}
                            onPress={() => setTaskType(opt.value)}
                          >
                            <FontAwesome name={opt.icon as any} size={12} color={taskType === opt.value ? opt.color : colors.secondaryText} />
                            <Text style={[styles.schedulingChipText, { color: taskType === opt.value ? opt.color : colors.secondaryText }]}>
                              {opt.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </ScrollView>

                    {/* Location */}
                    <Text style={[styles.schedulingLabel, { color: colors.secondaryText }]}>Location</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.schedulingScroll}>
                      <View style={styles.schedulingRow}>
                        <Pressable
                          style={[
                            styles.schedulingChip,
                            {
                              backgroundColor: taskLocationId === null ? colors.primary + '20' : colors.background,
                              borderColor: taskLocationId === null ? colors.primary : colors.border,
                            },
                          ]}
                          onPress={() => setTaskLocationId(null)}
                        >
                          <FontAwesome name="globe" size={12} color={taskLocationId === null ? colors.primary : colors.secondaryText} />
                          <Text style={[styles.schedulingChipText, { color: taskLocationId === null ? colors.primary : colors.secondaryText }]}>
                            Any
                          </Text>
                        </Pressable>
                        {locations.map(loc => (
                          <Pressable
                            key={loc.id}
                            style={[
                              styles.schedulingChip,
                              {
                                backgroundColor: taskLocationId === loc.id ? (loc.color || colors.primary) + '20' : colors.background,
                                borderColor: taskLocationId === loc.id ? (loc.color || colors.primary) : colors.border,
                              },
                            ]}
                            onPress={() => setTaskLocationId(loc.id)}
                          >
                            <FontAwesome name={(loc.icon as any) || 'map-marker'} size={12} color={taskLocationId === loc.id ? (loc.color || colors.primary) : colors.secondaryText} />
                            <Text style={[styles.schedulingChipText, { color: taskLocationId === loc.id ? (loc.color || colors.primary) : colors.secondaryText }]}>
                              {loc.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </ScrollView>

                  </View>
                )}
              </>
            )}

            {/* Task Picker for Notes */}
            {activeTab === 'notes' && tasks.length > 0 && (
              <View style={styles.taskPickerContainer}>
                <Text style={[styles.taskPickerLabel, { color: colors.secondaryText }]}>
                  Link to Task (optional)
                </Text>
                <TaskPicker
                  tasks={tasks}
                  selectedTaskId={selectedTaskIdForNote}
                  onSelectTask={setSelectedTaskIdForNote}
                  placeholder="No task"
                />
              </View>
            )}

            {/* Description for Goals */}
            {activeTab === 'goals' && (
              <TextInput
                style={[styles.descriptionInput, {
                  backgroundColor: colors.cardBackground,
                  color: colors.text,
                  borderColor: colors.border,
                }]}
                placeholder="Description (optional)"
                placeholderTextColor={colors.placeholder}
                value={goalDescription}
                onChangeText={setGoalDescription}
                multiline
              />
            )}

            {/* Target Date Picker for Goals */}
            {activeTab === 'goals' && (
              <View style={styles.datePickerContainer}>
                <Text style={[styles.datePickerLabel, { color: colors.secondaryText }]}>
                  Target Date (optional)
                </Text>
                <DateTimePicker
                  value={goalTargetDate}
                  onChange={setGoalTargetDate}
                  placeholder="No target date"
                />
              </View>
            )}

            <Pressable
              style={[styles.createButton, { backgroundColor: section.color || colors.primary }]}
              onPress={handleCreateItem}
            >
              <Text style={styles.createButtonText}>Create</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  sectionName: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  sectionStats: {
    ...typography.caption,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    gap: spacing.xs,
  },
  tabLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 2,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  itemMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    ...typography.body,
  },
  itemMeta: {
    ...typography.caption,
    marginTop: 2,
  },
  goalTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  goalTagText: {
    ...typography.caption,
    fontWeight: '500',
  },
  dependencyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  dependencyTagText: {
    ...typography.caption,
    fontWeight: '500',
  },
  linkedTaskTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  linkedTaskTagText: {
    ...typography.caption,
    fontWeight: '500',
    flex: 1,
  },
  // Goal card styles
  goalCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  goalHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  goalHeaderInfo: {
    flex: 1,
  },
  // Progress styles
  progressSection: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  progressText: {
    ...typography.caption,
  },
  progressPercent: {
    ...typography.caption,
    fontWeight: '600',
  },
  progressBarBackground: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  // Linked tasks styles
  linkedTasksSection: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  linkedTasksLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  linkedTaskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  linkedTaskCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkedTaskTitle: {
    ...typography.caption,
    flex: 1,
  },
  noTasksHint: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  noTasksHintText: {
    ...typography.caption,
    fontStyle: 'italic',
  },
  completedText: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    ...typography.h3,
  },
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
    ...typography.body,
  },
  goalPickerContainer: {
    marginBottom: spacing.md,
  },
  goalPickerLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },
  dependencyPickerContainer: {
    marginBottom: spacing.md,
  },
  dependencyPickerLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },
  datePickerContainer: {
    marginBottom: spacing.md,
  },
  datePickerLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },
  taskPickerContainer: {
    marginBottom: spacing.md,
  },
  taskPickerLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },
  descriptionInput: {
    height: 80,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
    textAlignVertical: 'top',
    ...typography.body,
  },
  createButton: {
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
  // Scheduling options styles
  schedulingToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  schedulingToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  schedulingToggleText: {
    ...typography.body,
    fontWeight: '600',
  },
  schedulingOptionsContainer: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    marginTop: -spacing.sm,
  },
  schedulingLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  schedulingScroll: {
    marginBottom: spacing.xs,
  },
  schedulingRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.md,
  },
  schedulingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  schedulingChipText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  timeOfDayRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  timeOfDayButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityDurationRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  prioritySection: {
    flex: 1,
  },
  durationSection: {
    flex: 1,
  },
  durationInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  durationInput: {
    flex: 1,
    height: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    ...typography.body,
    fontSize: 14,
  },
  durationUnit: {
    ...typography.caption,
    fontWeight: '500',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  priorityButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  priorityButtonText: {
    ...typography.caption,
    fontWeight: '500',
  },
});
