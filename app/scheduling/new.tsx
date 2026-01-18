import React, { useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Alert, TextInput } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useSchedulingRulesStore } from '@/stores/useSchedulingRulesStore';
import { TimePicker } from '@/components/ui/TimePicker';
import type { SchedulingRuleType, TaskType, SchedulingRuleConfig } from '@/types/models';

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'non_negotiable', label: 'Non-negotiable' },
  { value: 'exercise', label: 'Exercise' },
  { value: 'deep_work', label: 'Deep Work' },
  { value: 'shallow_work', label: 'Shallow Work' },
  { value: 'hobby', label: 'Hobby' },
  { value: 'social', label: 'Social' },
  { value: 'rest', label: 'Rest' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'commute', label: 'Commute' },
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function NewRuleScreen() {
  const { type } = useLocalSearchParams<{ type: SchedulingRuleType }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { createRule } = useSchedulingRulesStore();

  // Common fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(5);

  // Sequence rule fields
  const [sourceTaskType, setSourceTaskType] = useState<TaskType>('exercise');
  const [targetTaskType, setTargetTaskType] = useState<TaskType>('deep_work');
  const [operator, setOperator] = useState<'before' | 'after'>('before');
  const [gapMinutes, setGapMinutes] = useState('15');

  // Time block fields
  const [blockTaskTypes, setBlockTaskTypes] = useState<TaskType[]>(['deep_work']);
  const [startTime, setStartTime] = useState<string | null>('09:00');
  const [endTime, setEndTime] = useState<string | null>('12:00');
  const [activeDays, setActiveDays] = useState<number[]>([1, 2, 3, 4, 5]);

  // Max duration fields
  const [maxMinutes, setMaxMinutes] = useState('90');
  const [breakMinutes, setBreakMinutes] = useState('15');

  // Min gap fields
  const [minGapMinutes, setMinGapMinutes] = useState('30');

  const ruleType = type || 'sequence';

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a rule name');
      return;
    }

    let config: SchedulingRuleConfig;

    switch (ruleType) {
      case 'sequence':
        config = {
          type: 'sequence',
          sourceTaskType,
          targetTaskType,
          operator,
          gapMinutes: parseInt(gapMinutes) || 0,
        };
        break;
      case 'time_block':
        if (!startTime || !endTime) {
          Alert.alert('Error', 'Please set start and end times');
          return;
        }
        config = {
          type: 'time_block',
          taskTypes: blockTaskTypes,
          startTime,
          endTime,
          days: activeDays,
        };
        break;
      case 'max_duration':
        config = {
          type: 'max_duration',
          taskType: sourceTaskType,
          maxMinutes: parseInt(maxMinutes) || 90,
          requireBreakMinutes: parseInt(breakMinutes) || 15,
        };
        break;
      case 'min_gap':
        config = {
          type: 'min_gap',
          taskType: sourceTaskType,
          gapMinutes: parseInt(minGapMinutes) || 30,
          betweenSameType: true,
        };
        break;
      default:
        Alert.alert('Error', 'Unsupported rule type');
        return;
    }

    try {
      await createRule({
        name: name.trim(),
        description: description.trim() || null,
        ruleType,
        isActive: true,
        priority,
        config,
        sortIndex: 0,
      });
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to create rule');
    }
  };

  const toggleDay = (day: number) => {
    if (activeDays.includes(day)) {
      if (activeDays.length > 1) {
        setActiveDays(activeDays.filter(d => d !== day));
      }
    } else {
      setActiveDays([...activeDays, day].sort());
    }
  };

  const toggleBlockTaskType = (taskType: TaskType) => {
    if (blockTaskTypes.includes(taskType)) {
      if (blockTaskTypes.length > 1) {
        setBlockTaskTypes(blockTaskTypes.filter(t => t !== taskType));
      }
    } else {
      setBlockTaskTypes([...blockTaskTypes, taskType]);
    }
  };

  const getRuleTypeTitle = () => {
    switch (ruleType) {
      case 'sequence': return 'Sequence Rule';
      case 'time_block': return 'Time Block Rule';
      case 'max_duration': return 'Max Duration Rule';
      case 'min_gap': return 'Min Gap Rule';
      case 'location_group': return 'Location Rule';
      case 'energy_match': return 'Energy Match Rule';
      default: return 'New Rule';
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: getRuleTypeTitle(),
          headerLeft: () => (
            <Pressable onPress={() => router.back()} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={handleSave} style={{ marginRight: spacing.sm }}>
              <Text style={[styles.saveButton, { color: colors.primary }]}>Save</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Name */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Rule Name</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={name}
          onChangeText={setName}
          placeholder="e.g., Morning Deep Work Block"
          placeholderTextColor={colors.placeholder}
        />

        {/* Description */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Description (optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={description}
          onChangeText={setDescription}
          placeholder="Describe what this rule does..."
          placeholderTextColor={colors.placeholder}
          multiline
        />

        {/* Priority */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Priority (1-10)</Text>
        <View style={styles.priorityRow}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(p => (
            <Pressable
              key={p}
              style={[
                styles.priorityButton,
                { backgroundColor: priority === p ? colors.primary + '20' : colors.cardBackground, borderColor: priority === p ? colors.primary : colors.border },
              ]}
              onPress={() => setPriority(p)}
            >
              <Text style={[styles.priorityText, { color: priority === p ? colors.primary : colors.secondaryText }]}>
                {p}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.hint, { color: colors.secondaryText }]}>
          Higher priority rules are enforced more strictly by the optimizer.
        </Text>

        {/* Sequence Rule Config */}
        {ruleType === 'sequence' && (
          <>
            <View style={[styles.sectionDivider, { borderTopColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Sequence Configuration</Text>
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>First Task Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.typeRow}>
                {TASK_TYPES.map(tt => (
                  <Pressable
                    key={tt.value}
                    style={[
                      styles.typeButton,
                      { backgroundColor: sourceTaskType === tt.value ? colors.primary + '20' : colors.cardBackground, borderColor: sourceTaskType === tt.value ? colors.primary : colors.border },
                    ]}
                    onPress={() => setSourceTaskType(tt.value)}
                  >
                    <Text style={[styles.typeButtonText, { color: sourceTaskType === tt.value ? colors.primary : colors.secondaryText }]}>
                      {tt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Relationship</Text>
            <View style={styles.operatorRow}>
              <Pressable
                style={[styles.operatorButton, { backgroundColor: operator === 'before' ? colors.primary + '20' : colors.cardBackground, borderColor: operator === 'before' ? colors.primary : colors.border }]}
                onPress={() => setOperator('before')}
              >
                <Text style={[styles.operatorText, { color: operator === 'before' ? colors.primary : colors.secondaryText }]}>
                  Must come BEFORE
                </Text>
              </Pressable>
              <Pressable
                style={[styles.operatorButton, { backgroundColor: operator === 'after' ? colors.primary + '20' : colors.cardBackground, borderColor: operator === 'after' ? colors.primary : colors.border }]}
                onPress={() => setOperator('after')}
              >
                <Text style={[styles.operatorText, { color: operator === 'after' ? colors.primary : colors.secondaryText }]}>
                  Must come AFTER
                </Text>
              </Pressable>
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Second Task Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.typeRow}>
                {TASK_TYPES.map(tt => (
                  <Pressable
                    key={tt.value}
                    style={[
                      styles.typeButton,
                      { backgroundColor: targetTaskType === tt.value ? colors.primary + '20' : colors.cardBackground, borderColor: targetTaskType === tt.value ? colors.primary : colors.border },
                    ]}
                    onPress={() => setTargetTaskType(tt.value)}
                  >
                    <Text style={[styles.typeButtonText, { color: targetTaskType === tt.value ? colors.primary : colors.secondaryText }]}>
                      {tt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Gap Between (minutes)</Text>
            <TextInput
              style={[styles.input, styles.numberInput, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
              value={gapMinutes}
              onChangeText={setGapMinutes}
              placeholder="15"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
            />
          </>
        )}

        {/* Time Block Rule Config */}
        {ruleType === 'time_block' && (
          <>
            <View style={[styles.sectionDivider, { borderTopColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Time Block Configuration</Text>
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Task Types for this Block</Text>
            <View style={styles.multiSelectRow}>
              {TASK_TYPES.map(tt => (
                <Pressable
                  key={tt.value}
                  style={[
                    styles.typeButton,
                    { backgroundColor: blockTaskTypes.includes(tt.value) ? colors.primary + '20' : colors.cardBackground, borderColor: blockTaskTypes.includes(tt.value) ? colors.primary : colors.border },
                  ]}
                  onPress={() => toggleBlockTaskType(tt.value)}
                >
                  <Text style={[styles.typeButtonText, { color: blockTaskTypes.includes(tt.value) ? colors.primary : colors.secondaryText }]}>
                    {tt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.timeRow}>
              <View style={styles.timeField}>
                <Text style={[styles.label, { color: colors.secondaryText }]}>Start Time</Text>
                <TimePicker value={startTime} onChange={setStartTime} placeholder="Select" />
              </View>
              <View style={styles.timeField}>
                <Text style={[styles.label, { color: colors.secondaryText }]}>End Time</Text>
                <TimePicker value={endTime} onChange={setEndTime} placeholder="Select" />
              </View>
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Active Days</Text>
            <View style={styles.daysRow}>
              {DAY_LABELS.map((label, index) => (
                <Pressable
                  key={index}
                  style={[
                    styles.dayButton,
                    { backgroundColor: colors.cardBackground, borderColor: colors.border },
                    activeDays.includes(index) && { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                  onPress={() => toggleDay(index)}
                >
                  <Text style={[styles.dayButtonText, { color: activeDays.includes(index) ? '#fff' : colors.secondaryText }]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {/* Max Duration Rule Config */}
        {ruleType === 'max_duration' && (
          <>
            <View style={[styles.sectionDivider, { borderTopColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Max Duration Configuration</Text>
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Task Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.typeRow}>
                {TASK_TYPES.map(tt => (
                  <Pressable
                    key={tt.value}
                    style={[
                      styles.typeButton,
                      { backgroundColor: sourceTaskType === tt.value ? colors.primary + '20' : colors.cardBackground, borderColor: sourceTaskType === tt.value ? colors.primary : colors.border },
                    ]}
                    onPress={() => setSourceTaskType(tt.value)}
                  >
                    <Text style={[styles.typeButtonText, { color: sourceTaskType === tt.value ? colors.primary : colors.secondaryText }]}>
                      {tt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Maximum Duration (minutes)</Text>
            <TextInput
              style={[styles.input, styles.numberInput, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
              value={maxMinutes}
              onChangeText={setMaxMinutes}
              placeholder="90"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
            />

            <Text style={[styles.label, { color: colors.secondaryText }]}>Required Break (minutes)</Text>
            <TextInput
              style={[styles.input, styles.numberInput, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
              value={breakMinutes}
              onChangeText={setBreakMinutes}
              placeholder="15"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
            />
          </>
        )}

        {/* Min Gap Rule Config */}
        {ruleType === 'min_gap' && (
          <>
            <View style={[styles.sectionDivider, { borderTopColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Min Gap Configuration</Text>
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Task Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.typeRow}>
                {TASK_TYPES.map(tt => (
                  <Pressable
                    key={tt.value}
                    style={[
                      styles.typeButton,
                      { backgroundColor: sourceTaskType === tt.value ? colors.primary + '20' : colors.cardBackground, borderColor: sourceTaskType === tt.value ? colors.primary : colors.border },
                    ]}
                    onPress={() => setSourceTaskType(tt.value)}
                  >
                    <Text style={[styles.typeButtonText, { color: sourceTaskType === tt.value ? colors.primary : colors.secondaryText }]}>
                      {tt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Text style={[styles.label, { color: colors.secondaryText }]}>Minimum Gap (minutes)</Text>
            <TextInput
              style={[styles.input, styles.numberInput, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
              value={minGapMinutes}
              onChangeText={setMinGapMinutes}
              placeholder="30"
              placeholderTextColor={colors.placeholder}
              keyboardType="number-pad"
            />
            <Text style={[styles.hint, { color: colors.secondaryText }]}>
              Minimum time between consecutive tasks of this type.
            </Text>
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  saveButton: {
    ...typography.body,
    fontWeight: '600',
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  hint: {
    ...typography.caption,
    fontSize: 11,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  input: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...typography.body,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  numberInput: {
    width: 100,
  },
  priorityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  priorityButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  priorityText: {
    ...typography.caption,
    fontWeight: '600',
  },
  sectionDivider: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
  },
  sectionTitle: {
    ...typography.body,
    fontWeight: '700',
  },
  typeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.md,
  },
  typeButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  typeButtonText: {
    ...typography.caption,
    fontWeight: '500',
  },
  multiSelectRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  operatorRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  operatorButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  operatorText: {
    ...typography.caption,
    fontWeight: '600',
  },
  timeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  timeField: {
    flex: 1,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayButtonText: {
    ...typography.caption,
    fontWeight: '600',
    fontSize: 11,
  },
});
