import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, TextInput } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { useTasksStore } from '@/stores/useTasksStore';
import { useNotesStore } from '@/stores/useNotesStore';
import { useEventsStore } from '@/stores/useEventsStore';
import { useGoalsStore } from '@/stores/useGoalsStore';
import { SectionPicker } from '@/components/ui/SectionPicker';
import { GoalPicker } from '@/components/ui/GoalPicker';
import { DependencyPicker } from '@/components/ui/DependencyPicker';
import { DateTimePicker } from '@/components/ui/DateTimePicker';
import { TaskPicker } from '@/components/ui/TaskPicker';
import type { CaptureType, TaskType } from '@/types/models';

const PRIORITY_OPTIONS = [
  { value: 1, label: 'P1', color: '#D97066' },
  { value: 2, label: 'P2', color: '#E8C468' },
  { value: 3, label: 'P3', color: '#6B8EC9' },
  { value: 4, label: 'P4', color: '#86BCAA' },
  { value: 5, label: 'P5', color: '#9CA3AF' },
];

const TASK_TYPE_OPTIONS: { value: TaskType; label: string; icon: string; color: string }[] = [
  { value: 'general', label: 'General', icon: 'tasks', color: '#6B8EC9' },
  { value: 'deep_work', label: 'Deep', icon: 'lightbulb-o', color: '#9B59B6' },
  { value: 'shallow_work', label: 'Shallow', icon: 'envelope', color: '#3498DB' },
  { value: 'exercise', label: 'Exercise', icon: 'heartbeat', color: '#E74C3C' },
  { value: 'social', label: 'Social', icon: 'users', color: '#F39C12' },
  { value: 'rest', label: 'Rest', icon: 'bed', color: '#1ABC9C' },
  { value: 'cleaning', label: 'Cleaning', icon: 'home', color: '#95A5A6' },
];

export default function InboxScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [captureText, setCaptureText] = useState('');
  const [captureType, setCaptureType] = useState<CaptureType>('task');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [selectedDependencyIds, setSelectedDependencyIds] = useState<string[]>([]);
  const [selectedTaskIdForNote, setSelectedTaskIdForNote] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<Date | null>(null);

  // Scheduling attributes
  const [priority, setPriority] = useState(3);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [taskType, setTaskType] = useState<TaskType>('general');

  const { sections, inboxSection, loadSections } = useSectionsStore();
  const { createTask, tasksBySection, loadTasksForSection } = useTasksStore();
  const { createNote, recentNotes, loadRecentNotes } = useNotesStore();
  const { createEvent, upcomingEvents, loadUpcomingEvents } = useEventsStore();
  const { goalsBySection, loadGoalsForSection } = useGoalsStore();

  // Get goals for the selected section
  const sectionGoals = selectedSectionId ? (goalsBySection[selectedSectionId] || []) : [];
  // Get tasks for the selected section (for dependencies)
  const sectionTasks = selectedSectionId ? (tasksBySection[selectedSectionId] || []) : [];

  useEffect(() => {
    loadSections();
    loadRecentNotes(5);
    loadUpcomingEvents(5);
  }, []);

  // Set default section to Inbox when loaded
  useEffect(() => {
    if (inboxSection && !selectedSectionId) {
      setSelectedSectionId(inboxSection.id);
    }
  }, [inboxSection]);

  // Load goals and tasks when section changes
  useEffect(() => {
    if (selectedSectionId) {
      loadGoalsForSection(selectedSectionId);
      loadTasksForSection(selectedSectionId);
      setSelectedGoalId(null); // Reset goal when section changes
      setSelectedDependencyIds([]); // Reset dependencies when section changes
      setSelectedTaskIdForNote(null); // Reset task for note when section changes
    }
  }, [selectedSectionId]);

  const handleCapture = async () => {
    if (!captureText.trim() || !selectedSectionId) return;

    try {
      if (captureType === 'task') {
        await createTask({
          sectionId: selectedSectionId,
          title: captureText.trim(),
          goalId: selectedGoalId,
          parentTaskId: null,
          sortIndex: 0,
          description: null,
          status: 'todo',
          priority,
          effort: 3,
          durationMinutes,
          dueDate: dueDate?.toISOString() || null,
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
          locationId: null,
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
        // Reload tasks for the section to update the dependency picker
        loadTasksForSection(selectedSectionId);
      } else if (captureType === 'note') {
        await createNote({
          sectionId: selectedSectionId,
          taskId: selectedTaskIdForNote,
          title: captureText.trim(),
          content: '',
        });
        loadRecentNotes(5);
        setSelectedTaskIdForNote(null);
      } else if (captureType === 'event') {
        const now = new Date();
        const endTime = new Date(now.getTime() + 60 * 60 * 1000);
        await createEvent({
          sectionId: selectedSectionId,
          title: captureText.trim(),
          startsAt: now.toISOString(),
          endsAt: endTime.toISOString(),
          location: null,
        });
        loadUpcomingEvents(5);
      }
      setCaptureText('');
      setSelectedDependencyIds([]);
      setDueDate(null);
      // Reset scheduling attributes to defaults
      setPriority(3);
      setDurationMinutes(30);
      setTaskType('general');
    } catch (error) {
      console.error('Failed to capture:', error);
    }
  };

  const captureTypes: { type: CaptureType; icon: React.ComponentProps<typeof FontAwesome>['name']; label: string }[] = [
    { type: 'task', icon: 'check-square-o', label: 'Task' },
    { type: 'note', icon: 'sticky-note-o', label: 'Note' },
    { type: 'event', icon: 'calendar-plus-o', label: 'Event' },
  ];

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Capture Section */}
      <View style={[styles.captureSection, { backgroundColor: colors.cardBackground }]}>
        <View style={styles.captureTypeRow}>
          {captureTypes.map(({ type, icon, label }) => (
            <Pressable
              key={type}
              style={[
                styles.captureTypeButton,
                captureType === type && { backgroundColor: colors.primary + '20' },
              ]}
              onPress={() => setCaptureType(type)}
            >
              <FontAwesome
                name={icon}
                size={18}
                color={captureType === type ? colors.primary : colors.secondaryText}
              />
              <Text style={[
                styles.captureTypeLabel,
                { color: captureType === type ? colors.primary : colors.secondaryText },
              ]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Section and Goal Pickers */}
        <View style={styles.pickersRow}>
          <View style={styles.pickerContainer}>
            <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>Section</Text>
            <SectionPicker
              sections={sections}
              selectedSectionId={selectedSectionId}
              onSelectSection={setSelectedSectionId}
            />
          </View>
          {captureType === 'task' && (
            <View style={styles.pickerContainer}>
              <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>Goal</Text>
              <GoalPicker
                goals={sectionGoals}
                selectedGoalId={selectedGoalId}
                onSelectGoal={setSelectedGoalId}
                placeholder="No goal (optional)"
              />
            </View>
          )}
        </View>

        {/* Task Picker for Notes */}
        {captureType === 'note' && sectionTasks.length > 0 && (
          <View style={styles.taskPickerContainer}>
            <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>
              Link to Task (optional)
            </Text>
            <TaskPicker
              tasks={sectionTasks}
              selectedTaskId={selectedTaskIdForNote}
              onSelectTask={setSelectedTaskIdForNote}
              placeholder="No task"
            />
          </View>
        )}

        {/* Dependency Picker for Tasks */}
        {captureType === 'task' && sectionTasks.length > 0 && (
          <View style={styles.dependencyPickerContainer}>
            <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>
              Depends on (must complete first)
            </Text>
            <DependencyPicker
              availableTasks={sectionTasks}
              selectedTaskIds={selectedDependencyIds}
              onSelectTasks={setSelectedDependencyIds}
            />
          </View>
        )}

        {/* Due Date Picker for Tasks */}
        {captureType === 'task' && (
          <View style={styles.dueDatePickerContainer}>
            <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>
              Due Date (optional)
            </Text>
            <DateTimePicker
              value={dueDate}
              onChange={setDueDate}
              placeholder="No due date"
            />
          </View>
        )}

        {/* Task Scheduling Attributes */}
        {captureType === 'task' && (
          <View style={styles.schedulingSection}>
            {/* Priority & Duration Row */}
            <View style={styles.attributeRow}>
              <View style={styles.attributeGroup}>
                <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>Priority</Text>
                <View style={styles.optionRow}>
                  {PRIORITY_OPTIONS.map(opt => (
                    <Pressable
                      key={opt.value}
                      style={[
                        styles.optionButton,
                        {
                          backgroundColor: priority === opt.value ? opt.color + '20' : colors.cardBackground,
                          borderColor: priority === opt.value ? opt.color : colors.border,
                        },
                      ]}
                      onPress={() => setPriority(opt.value)}
                    >
                      <Text style={[styles.optionText, { color: priority === opt.value ? opt.color : colors.secondaryText }]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.attributeGroup}>
                <Text style={[styles.pickerLabel, { color: colors.secondaryText }]}>Duration (min)</Text>
                <TextInput
                  style={[styles.durationInput, {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                  }]}
                  value={String(durationMinutes)}
                  onChangeText={(text) => {
                    const num = parseInt(text) || 0;
                    setDurationMinutes(num);
                  }}
                  keyboardType="number-pad"
                  placeholder="30"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
            </View>

            {/* Task Type Row */}
            <Text style={[styles.pickerLabel, { color: colors.secondaryText, marginTop: spacing.sm }]}>Task Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.typeRow}>
                {TASK_TYPE_OPTIONS.map(opt => (
                  <Pressable
                    key={opt.value}
                    style={[
                      styles.typeButton,
                      {
                        backgroundColor: taskType === opt.value ? opt.color + '20' : colors.cardBackground,
                        borderColor: taskType === opt.value ? opt.color : colors.border,
                      },
                    ]}
                    onPress={() => setTaskType(opt.value)}
                  >
                    <FontAwesome name={opt.icon as any} size={12} color={taskType === opt.value ? opt.color : colors.secondaryText} />
                    <Text style={[styles.typeButtonText, { color: taskType === opt.value ? opt.color : colors.secondaryText }]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        <View style={styles.captureInputRow}>
          <TextInput
            style={[styles.captureInput, {
              backgroundColor: colors.background,
              color: colors.text,
              borderColor: colors.border,
            }]}
            placeholder={`Add ${captureType}...`}
            placeholderTextColor={colors.placeholder}
            value={captureText}
            onChangeText={setCaptureText}
            onSubmitEditing={handleCapture}
            returnKeyType="done"
          />
          <Pressable
            style={[styles.captureButton, { backgroundColor: colors.primary }]}
            onPress={handleCapture}
            disabled={!captureText.trim()}
          >
            <FontAwesome name="plus" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>

      {/* Recent Notes */}
      {recentNotes.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>RECENT NOTES</Text>
          {recentNotes.map(note => (
            <Pressable
              key={note.id}
              style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}
              onPress={() => router.push(`/notes/${note.id}` as any)}
            >
              <FontAwesome name="sticky-note-o" size={16} color={colors.ideaAccent} />
              <Text style={[styles.itemText, { color: colors.text }]} numberOfLines={1}>
                {note.title}
              </Text>
              <FontAwesome name="chevron-right" size={12} color={colors.secondaryText} />
            </Pressable>
          ))}
        </View>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>UPCOMING EVENTS</Text>
          {upcomingEvents.map(event => (
            <Pressable key={event.id} style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}>
              <FontAwesome name="calendar" size={16} color={colors.taskAccent} />
              <View style={styles.eventInfo}>
                <Text style={[styles.itemText, { color: colors.text }]} numberOfLines={1}>
                  {event.title}
                </Text>
                <Text style={[styles.eventTime, { color: colors.secondaryText }]}>
                  {new Date(event.startsAt).toLocaleString()}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {/* Empty State */}
      {recentNotes.length === 0 && upcomingEvents.length === 0 && (
        <View style={styles.emptyState}>
          <FontAwesome name="inbox" size={48} color={colors.secondaryText} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            Capture your first task, note, or event
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  captureSection: {
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
  },
  captureTypeRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  captureTypeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    gap: spacing.xs,
  },
  captureTypeLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  pickersRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  pickerContainer: {
    flex: 1,
  },
  pickerLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },
  taskPickerContainer: {
    marginBottom: spacing.md,
  },
  dependencyPickerContainer: {
    marginBottom: spacing.md,
  },
  dueDatePickerContainer: {
    marginBottom: spacing.md,
  },
  schedulingSection: {
    marginBottom: spacing.md,
  },
  attributeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  attributeGroup: {
    flex: 1,
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  optionText: {
    ...typography.caption,
    fontWeight: '500',
  },
  durationInput: {
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    ...typography.body,
    textAlign: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingRight: spacing.md,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    gap: spacing.xs,
  },
  typeButtonText: {
    ...typography.caption,
    fontWeight: '500',
  },
  captureInputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  captureInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...typography.body,
  },
  captureButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  section: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  itemText: {
    ...typography.body,
    flex: 1,
  },
  eventInfo: {
    flex: 1,
  },
  eventTime: {
    ...typography.caption,
    marginTop: 2,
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
});
