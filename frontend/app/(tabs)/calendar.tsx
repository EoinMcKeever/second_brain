import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, ScrollView, Pressable, Dimensions, ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useTasksStore } from '@/stores/useTasksStore';
import { useEventsStore } from '@/stores/useEventsStore';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { useScheduleStore } from '@/stores/useScheduleStore';
import type { CalendarViewMode, Task, Event, FrequencyType } from '@/types/models';

const VIEW_MODES: { key: CalendarViewMode; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: '3days', label: '3 Days' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
];

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 60;
const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CalendarItem {
  id: string;
  type: 'task' | 'event';
  title: string;
  startTime: Date;
  endTime?: Date;
  sectionId: string;
  priority?: number;
  isScheduled: boolean;
  frequencyType?: FrequencyType;
}

export default function CalendarScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [viewMode, setViewMode] = useState<CalendarViewMode>('day');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [showUnscheduled, setShowUnscheduled] = useState(false);
  const timelineScrollRef = useRef<ScrollView>(null);

  const { getAgendaTasks, getUnscheduledTodoTasks } = useTasksStore();
  const { loadEventsInRange } = useEventsStore();
  const { sections, loadSections } = useSectionsStore();
  const {
    isOptimizing,
    unscheduledTaskIds,
    error: scheduleError,
    optimize,
    applySchedule,
    lastOptimizedAt,
  } = useScheduleStore();

  useEffect(() => {
    loadSections();
  }, []);

  useEffect(() => {
    loadItems();
  }, [currentDate, viewMode]);

  // Auto-scroll to current time when viewing today in timeline views
  useEffect(() => {
    if (viewMode !== 'month') {
      const days = getDaysToShow();
      const today = new Date();
      const viewingToday = days.some(day => day.toDateString() === today.toDateString());

      if (viewingToday && timelineScrollRef.current) {
        const currentHour = today.getHours();
        const currentMinutes = today.getMinutes();
        // Scroll to current time, offset by header height (50px)
        const scrollPosition = (currentHour + currentMinutes / 60) * HOUR_HEIGHT + 50;
        // Small delay to ensure layout is complete
        setTimeout(() => {
          timelineScrollRef.current?.scrollTo({ y: scrollPosition, animated: true });
        }, 100);
      }
    }
  }, [viewMode, currentDate]);

  const getDateRange = () => {
    const start = new Date(currentDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(currentDate);
    if (viewMode === '3days') {
      end.setDate(end.getDate() + 3);
    } else if (viewMode === 'week') {
      // Start from Sunday
      start.setDate(start.getDate() - start.getDay());
      end.setDate(start.getDate() + 7);
    } else if (viewMode === 'month') {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1);
      end.setDate(1);
    } else {
      end.setDate(end.getDate() + 1);
    }
    end.setHours(0, 0, 0, 0);

    return { start, end };
  };

  const loadItems = async () => {
    const { start, end } = getDateRange();
    const startISO = start.toISOString();
    const endISO = end.toISOString();

    const [tasks, events] = await Promise.all([
      getAgendaTasks(startISO, endISO),
      loadEventsInRange(startISO, endISO),
    ]);

    const calendarItems: CalendarItem[] = [
      ...tasks.map((task: Task) => ({
        id: task.id,
        type: 'task' as const,
        title: task.title,
        startTime: new Date(task.scheduledStart || task.dueDate || ''),
        endTime: task.scheduledEnd ? new Date(task.scheduledEnd) : undefined,
        sectionId: task.sectionId,
        priority: task.priority,
        isScheduled: !!task.scheduledStart,
        frequencyType: task.frequencyType,
      })),
      ...events.map((event: Event) => ({
        id: event.id,
        type: 'event' as const,
        title: event.title,
        startTime: new Date(event.startsAt),
        endTime: event.endsAt ? new Date(event.endsAt) : undefined,
        sectionId: event.sectionId,
        isScheduled: true,
      })),
    ];

    setItems(calendarItems);
  };

  const getSectionColor = (sectionId: string): string => {
    const section = sections.find(s => s.id === sectionId);
    return section?.color || colors.primary;
  };

  const formatDateHeader = (): string => {
    if (viewMode === 'month') {
      return currentDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const { start } = getDateRange();
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return currentDate.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    const delta = direction === 'next' ? 1 : -1;

    if (viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + delta);
    } else if (viewMode === 'week') {
      newDate.setDate(newDate.getDate() + (7 * delta));
    } else if (viewMode === '3days') {
      newDate.setDate(newDate.getDate() + (3 * delta));
    } else {
      newDate.setDate(newDate.getDate() + delta);
    }
    setCurrentDate(newDate);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const handleOptimize = async () => {
    const result = await optimize(currentDate);

    if (result.success) {
      // Show success and offer to apply
      Alert.alert(
        'Schedule Optimized',
        `Found optimal schedule in ${result.optimizationTimeMs}ms.\n` +
        `${result.scheduledItems?.length || 0} tasks scheduled.\n` +
        `${result.unscheduledTaskIds?.length || 0} tasks could not be scheduled.`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Apply Schedule',
            onPress: async () => {
              await applySchedule();
              await loadItems();
              Alert.alert('Done', 'Schedule applied to your tasks.');
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Optimization Failed',
        result.error || 'Could not optimize the schedule. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const unscheduledTasks = getUnscheduledTodoTasks();

  const getDaysToShow = (): Date[] => {
    const { start } = getDateRange();
    const days: Date[] = [];
    const numDays = viewMode === 'month' ? 42 : viewMode === 'week' ? 7 : viewMode === '3days' ? 3 : 1;

    if (viewMode === 'month') {
      // Start from the first day of the week containing the 1st of the month
      const firstOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const startDay = new Date(firstOfMonth);
      startDay.setDate(startDay.getDate() - startDay.getDay());

      for (let i = 0; i < numDays; i++) {
        const day = new Date(startDay);
        day.setDate(startDay.getDate() + i);
        days.push(day);
      }
    } else {
      for (let i = 0; i < numDays; i++) {
        const day = new Date(start);
        day.setDate(start.getDate() + i);
        days.push(day);
      }
    }
    return days;
  };

  const getItemsForDay = (day: Date): CalendarItem[] => {
    return items.filter(item => {
      const itemDate = new Date(item.startTime);
      return itemDate.toDateString() === day.toDateString();
    });
  };

  const isToday = (date: Date): boolean => {
    return date.toDateString() === new Date().toDateString();
  };

  const isCurrentMonth = (date: Date): boolean => {
    return date.getMonth() === currentDate.getMonth();
  };

  // Timeline view for day/3days/week
  const renderTimelineView = () => {
    const days = getDaysToShow();
    const columnWidth = viewMode === 'day' ? SCREEN_WIDTH - 60 : (SCREEN_WIDTH - 60) / days.length;

    return (
      <ScrollView ref={timelineScrollRef} style={styles.timelineContainer}>
        <View style={styles.timelineContent}>
          {/* Time labels column */}
          <View style={styles.timeLabels}>
            {HOURS.map(hour => (
              <View key={hour} style={[styles.hourLabel, { height: HOUR_HEIGHT }]}>
                <Text style={[styles.hourText, { color: colors.secondaryText }]}>
                  {hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
                </Text>
              </View>
            ))}
          </View>

          {/* Day columns */}
          <View style={styles.daysContainer}>
            {days.map((day, dayIndex) => (
              <View key={dayIndex} style={[styles.dayColumn, { width: columnWidth }]}>
                {/* Day header */}
                <View style={[
                  styles.dayHeader,
                  { backgroundColor: colors.cardBackground },
                  isToday(day) && { backgroundColor: colors.primary + '20' }
                ]}>
                  <Text style={[
                    styles.dayName,
                    { color: isToday(day) ? colors.primary : colors.secondaryText }
                  ]}>
                    {day.toLocaleDateString(undefined, { weekday: 'short' })}
                  </Text>
                  <Text style={[
                    styles.dayNumber,
                    { color: isToday(day) ? colors.primary : colors.text }
                  ]}>
                    {day.getDate()}
                  </Text>
                </View>

                {/* Hour grid */}
                <View style={styles.hourGrid}>
                  {HOURS.map(hour => (
                    <View
                      key={hour}
                      style={[
                        styles.hourCell,
                        { height: HOUR_HEIGHT, borderBottomColor: colors.border }
                      ]}
                    />
                  ))}

                  {/* Events/Tasks */}
                  {getItemsForDay(day).map(item => {
                    const startHour = item.startTime.getHours() + item.startTime.getMinutes() / 60;
                    const duration = item.endTime
                      ? (item.endTime.getTime() - item.startTime.getTime()) / (1000 * 60 * 60)
                      : 1;
                    const top = startHour * HOUR_HEIGHT;
                    const height = Math.max(duration * HOUR_HEIGHT, 30);

                    const itemColor = getSectionColor(item.sectionId);
                    return (
                      <Pressable
                        key={`${item.type}-${item.id}`}
                        style={[
                          styles.calendarEvent,
                          {
                            top,
                            height,
                            backgroundColor: itemColor + '30',
                            borderLeftColor: itemColor,
                          }
                        ]}
                        onPress={() => {
                          if (item.type === 'task') {
                            router.push(`/tasks/${item.id}` as any);
                          }
                        }}
                      >
                        <View style={styles.eventHeader}>
                          <Text
                            style={[styles.eventTitle, { color: colors.text, flex: 1 }]}
                            numberOfLines={2}
                          >
                            {item.title}
                          </Text>
                          {item.frequencyType && item.frequencyType !== 'once' && (
                            <FontAwesome name="refresh" size={10} color={colors.primary} />
                          )}
                        </View>
                        <Text style={[styles.eventTime, { color: colors.secondaryText }]}>
                          {item.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </Pressable>
                    );
                  })}

                  {/* Current time indicator */}
                  {isToday(day) && (
                    <View
                      style={[
                        styles.currentTimeIndicator,
                        {
                          top: (new Date().getHours() + new Date().getMinutes() / 60) * HOUR_HEIGHT,
                          backgroundColor: colors.error,
                        }
                      ]}
                    >
                      <View style={[styles.currentTimeDot, { backgroundColor: colors.error }]} />
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    );
  };

  // Month grid view
  const renderMonthView = () => {
    const days = getDaysToShow();
    const weeks: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    return (
      <View style={styles.monthContainer}>
        {/* Weekday headers */}
        <View style={styles.weekdayHeader}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <View key={day} style={styles.weekdayCell}>
              <Text style={[styles.weekdayText, { color: colors.secondaryText }]}>{day}</Text>
            </View>
          ))}
        </View>

        {/* Weeks */}
        <ScrollView style={styles.weeksContainer}>
          {weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.weekRow}>
              {week.map((day, dayIndex) => {
                const dayItems = getItemsForDay(day);
                const isInMonth = isCurrentMonth(day);
                const today = isToday(day);

                return (
                  <Pressable
                    key={dayIndex}
                    style={[
                      styles.monthDayCell,
                      { borderColor: colors.border },
                      today && { backgroundColor: colors.primary + '10' }
                    ]}
                    onPress={() => {
                      setCurrentDate(day);
                      setViewMode('day');
                    }}
                  >
                    <Text style={[
                      styles.monthDayNumber,
                      { color: isInMonth ? (today ? colors.primary : colors.text) : colors.secondaryText },
                      today && styles.todayNumber
                    ]}>
                      {day.getDate()}
                    </Text>

                    {/* Event dots/previews */}
                    <View style={styles.monthDayEvents}>
                      {dayItems.slice(0, 3).map((item, i) => (
                        <View
                          key={i}
                          style={[
                            styles.eventDot,
                            { backgroundColor: getSectionColor(item.sectionId) }
                          ]}
                        />
                      ))}
                      {dayItems.length > 3 && (
                        <Text style={[styles.moreEvents, { color: colors.secondaryText }]}>
                          +{dayItems.length - 3}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* View Mode Selector */}
      <View style={[styles.viewModeRow, { backgroundColor: colors.cardBackground }]}>
        {VIEW_MODES.map(mode => (
          <Pressable
            key={mode.key}
            style={[
              styles.viewModeTab,
              viewMode === mode.key && { backgroundColor: colors.primary + '20' },
            ]}
            onPress={() => setViewMode(mode.key)}
          >
            <Text style={[
              styles.viewModeLabel,
              { color: viewMode === mode.key ? colors.primary : colors.secondaryText },
            ]}>
              {mode.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Date Navigation */}
      <View style={styles.dateNav}>
        <Pressable style={styles.navButton} onPress={() => navigateDate('prev')}>
          <FontAwesome name="chevron-left" size={16} color={colors.primary} />
        </Pressable>
        <Pressable onPress={goToToday} style={styles.dateHeaderContainer}>
          <Text style={[styles.dateHeader, { color: colors.text }]}>
            {formatDateHeader()}
          </Text>
          <Text style={[styles.todayHint, { color: colors.primary }]}>Today</Text>
        </Pressable>
        <Pressable style={styles.navButton} onPress={() => navigateDate('next')}>
          <FontAwesome name="chevron-right" size={16} color={colors.primary} />
        </Pressable>
      </View>

      {/* Calendar View */}
      {viewMode === 'month' ? renderMonthView() : renderTimelineView()}

      {/* Unscheduled Tasks Banner */}
      {unscheduledTasks.length > 0 && (
        <Pressable
          style={[styles.unscheduledBanner, { backgroundColor: colors.warning + '20' }]}
          onPress={() => setShowUnscheduled(!showUnscheduled)}
        >
          <View style={styles.unscheduledHeader}>
            <FontAwesome name="exclamation-circle" size={16} color={colors.warning} />
            <Text style={[styles.unscheduledText, { color: colors.text }]}>
              {unscheduledTasks.length} unscheduled task{unscheduledTasks.length !== 1 ? 's' : ''}
            </Text>
            <FontAwesome
              name={showUnscheduled ? 'chevron-up' : 'chevron-down'}
              size={12}
              color={colors.secondaryText}
            />
          </View>
          {showUnscheduled && (
            <View style={styles.unscheduledList}>
              {unscheduledTasks.slice(0, 5).map(task => (
                <Pressable
                  key={task.id}
                  style={[styles.unscheduledItem, { borderLeftColor: getSectionColor(task.sectionId) }]}
                  onPress={() => router.push(`/tasks/${task.id}` as any)}
                >
                  <Text style={[styles.unscheduledItemTitle, { color: colors.text }]} numberOfLines={1}>
                    {task.title}
                  </Text>
                  <Text style={[styles.unscheduledItemMeta, { color: colors.secondaryText }]}>
                    {task.durationMinutes}min
                    {task.dueDate && ` • Due ${new Date(task.dueDate).toLocaleDateString()}`}
                  </Text>
                </Pressable>
              ))}
              {unscheduledTasks.length > 5 && (
                <Text style={[styles.unscheduledMore, { color: colors.secondaryText }]}>
                  +{unscheduledTasks.length - 5} more
                </Text>
              )}
            </View>
          )}
        </Pressable>
      )}

      {/* Optimize FAB */}
      <Pressable
        style={[
          styles.fab,
          { backgroundColor: colors.primary },
          isOptimizing && { opacity: 0.7 },
        ]}
        onPress={handleOptimize}
        disabled={isOptimizing}
      >
        {isOptimizing ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <FontAwesome name="magic" size={24} color="#fff" />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  viewModeRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  viewModeTab: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  viewModeLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  navButton: {
    padding: spacing.sm,
  },
  dateHeaderContainer: {
    alignItems: 'center',
  },
  dateHeader: {
    ...typography.body,
    fontWeight: '600',
  },
  todayHint: {
    ...typography.caption,
    fontSize: 10,
  },

  // Timeline styles
  timelineContainer: {
    flex: 1,
  },
  timelineContent: {
    flexDirection: 'row',
  },
  timeLabels: {
    width: 50,
    paddingTop: 50, // Account for day header
  },
  hourLabel: {
    justifyContent: 'flex-start',
    paddingRight: spacing.xs,
  },
  hourText: {
    ...typography.caption,
    fontSize: 10,
    textAlign: 'right',
  },
  daysContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  dayColumn: {
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(0,0,0,0.1)',
  },
  dayHeader: {
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  dayName: {
    ...typography.caption,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  dayNumber: {
    ...typography.body,
    fontWeight: '600',
  },
  hourGrid: {
    position: 'relative',
  },
  hourCell: {
    borderBottomWidth: 1,
  },
  calendarEvent: {
    position: 'absolute',
    left: 2,
    right: 2,
    borderLeftWidth: 3,
    borderRadius: borderRadius.sm,
    padding: spacing.xs,
    overflow: 'hidden',
    zIndex: 2,
  },
  eventHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  eventTitle: {
    ...typography.caption,
    fontWeight: '500',
    fontSize: 11,
  },
  eventTime: {
    ...typography.caption,
    fontSize: 9,
  },
  currentTimeIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    zIndex: 10,
  },
  currentTimeDot: {
    position: 'absolute',
    left: -4,
    top: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  // Month styles
  monthContainer: {
    flex: 1,
  },
  weekdayHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  weekdayText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
  },
  weeksContainer: {
    flex: 1,
  },
  weekRow: {
    flexDirection: 'row',
    minHeight: 80,
  },
  monthDayCell: {
    flex: 1,
    borderWidth: 0.5,
    padding: spacing.xs,
    minHeight: 80,
  },
  monthDayNumber: {
    ...typography.caption,
    fontWeight: '500',
  },
  todayNumber: {
    fontWeight: '700',
  },
  monthDayEvents: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.xs,
    gap: 2,
  },
  eventDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  moreEvents: {
    ...typography.caption,
    fontSize: 9,
  },

  // FAB styles
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },

  // Unscheduled tasks styles
  unscheduledBanner: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: 70, // Space for FAB
  },
  unscheduledHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  unscheduledText: {
    ...typography.body,
    fontWeight: '500',
    flex: 1,
  },
  unscheduledList: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  unscheduledItem: {
    paddingVertical: spacing.xs,
    paddingLeft: spacing.sm,
    borderLeftWidth: 3,
  },
  unscheduledItemTitle: {
    ...typography.body,
    fontSize: 14,
  },
  unscheduledItemMeta: {
    ...typography.caption,
    fontSize: 11,
    marginTop: 2,
  },
  unscheduledMore: {
    ...typography.caption,
    textAlign: 'center',
    paddingTop: spacing.xs,
  },
});
