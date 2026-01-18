import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Alert, TextInput } from 'react-native';
import { Stack, router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useSchedulingRulesStore } from '@/stores/useSchedulingRulesStore';
import type { SchedulingRule, SchedulingRuleType } from '@/types/models';

const RULE_TYPE_INFO: Record<SchedulingRuleType, { label: string; icon: string; description: string }> = {
  sequence: { label: 'Sequence', icon: 'sort', description: 'Task A before/after Task B' },
  time_block: { label: 'Time Block', icon: 'clock-o', description: 'Reserve time for task types' },
  max_duration: { label: 'Max Duration', icon: 'hourglass-half', description: 'Limit consecutive work time' },
  min_gap: { label: 'Min Gap', icon: 'arrows-h', description: 'Space between similar tasks' },
  location_group: { label: 'Location', icon: 'map-marker', description: 'Group tasks by location' },
  energy_match: { label: 'Energy', icon: 'bolt', description: 'Match tasks to energy levels' },
  custom: { label: 'Custom', icon: 'code', description: 'Custom constraint expression' },
};

export default function SchedulingRulesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { rules, loadRules, toggleRuleActive, deleteRule } = useSchedulingRulesStore();

  const [showAddOptions, setShowAddOptions] = useState(false);

  useEffect(() => {
    loadRules();
  }, []);

  const handleToggleActive = async (id: string) => {
    try {
      await toggleRuleActive(id);
    } catch (error) {
      Alert.alert('Error', 'Failed to toggle rule');
    }
  };

  const handleDeleteRule = (rule: SchedulingRule) => {
    Alert.alert(
      'Delete Rule',
      `Are you sure you want to delete "${rule.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRule(rule.id);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete rule');
            }
          },
        },
      ]
    );
  };

  const activeRules = rules.filter(r => r.isActive);
  const inactiveRules = rules.filter(r => !r.isActive);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Scheduling Rules',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={() => setShowAddOptions(!showAddOptions)}
              style={{ marginRight: spacing.sm }}
            >
              <FontAwesome
                name={showAddOptions ? 'times' : 'plus'}
                size={20}
                color={colors.primary}
              />
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Add Rule Options */}
        {showAddOptions && (
          <View style={[styles.addOptions, { backgroundColor: colors.cardBackground }]}>
            <Text style={[styles.addTitle, { color: colors.text }]}>Add New Rule</Text>
            <View style={styles.ruleTypeGrid}>
              {(Object.entries(RULE_TYPE_INFO) as [SchedulingRuleType, typeof RULE_TYPE_INFO[SchedulingRuleType]][]).map(([type, info]) => (
                <Pressable
                  key={type}
                  style={[styles.ruleTypeCard, { backgroundColor: colors.background, borderColor: colors.border }]}
                  onPress={() => {
                    setShowAddOptions(false);
                    router.push(`/scheduling/new?type=${type}` as any);
                  }}
                >
                  <FontAwesome name={info.icon as any} size={24} color={colors.primary} />
                  <Text style={[styles.ruleTypeLabel, { color: colors.text }]}>{info.label}</Text>
                  <Text style={[styles.ruleTypeDesc, { color: colors.secondaryText }]} numberOfLines={2}>
                    {info.description}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* Info */}
        <View style={[styles.infoCard, { backgroundColor: colors.cardBackground }]}>
          <FontAwesome name="magic" size={16} color={colors.primary} />
          <Text style={[styles.infoText, { color: colors.secondaryText }]}>
            Rules define constraints for the calendar optimizer. Higher priority rules are enforced more strictly.
          </Text>
        </View>

        {/* Active Rules */}
        {activeRules.length > 0 && (
          <>
            <Text style={[styles.sectionHeader, { color: colors.text }]}>Active Rules</Text>
            {activeRules.map(rule => (
              <RuleCard
                key={rule.id}
                rule={rule}
                colors={colors}
                onToggle={() => handleToggleActive(rule.id)}
                onEdit={() => router.push(`/scheduling/${rule.id}` as any)}
                onDelete={() => handleDeleteRule(rule)}
              />
            ))}
          </>
        )}

        {/* Inactive Rules */}
        {inactiveRules.length > 0 && (
          <>
            <Text style={[styles.sectionHeader, { color: colors.secondaryText }]}>Inactive Rules</Text>
            {inactiveRules.map(rule => (
              <RuleCard
                key={rule.id}
                rule={rule}
                colors={colors}
                onToggle={() => handleToggleActive(rule.id)}
                onEdit={() => router.push(`/scheduling/${rule.id}` as any)}
                onDelete={() => handleDeleteRule(rule)}
              />
            ))}
          </>
        )}

        {/* Empty State */}
        {rules.length === 0 && (
          <View style={styles.emptyState}>
            <FontAwesome name="sliders" size={48} color={colors.secondaryText} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              No scheduling rules yet
            </Text>
            <Text style={[styles.emptySubtext, { color: colors.secondaryText }]}>
              Tap + to add rules for calendar optimization
            </Text>
          </View>
        )}
      </ScrollView>
    </>
  );
}

function RuleCard({
  rule,
  colors,
  onToggle,
  onEdit,
  onDelete,
}: {
  rule: SchedulingRule;
  colors: any;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const typeInfo = RULE_TYPE_INFO[rule.ruleType];

  return (
    <View style={[styles.ruleCard, { backgroundColor: colors.cardBackground, opacity: rule.isActive ? 1 : 0.6 }]}>
      <View style={styles.ruleHeader}>
        <View style={[styles.ruleIcon, { backgroundColor: colors.primary + '20' }]}>
          <FontAwesome name={typeInfo.icon as any} size={16} color={colors.primary} />
        </View>
        <View style={styles.ruleInfo}>
          <Text style={[styles.ruleName, { color: colors.text }]}>{rule.name}</Text>
          <View style={styles.ruleMeta}>
            <Text style={[styles.ruleType, { color: colors.secondaryText }]}>{typeInfo.label}</Text>
            <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(rule.priority) + '20' }]}>
              <Text style={[styles.priorityText, { color: getPriorityColor(rule.priority) }]}>
                P{rule.priority}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {rule.description && (
        <Text style={[styles.ruleDescription, { color: colors.secondaryText }]} numberOfLines={2}>
          {rule.description}
        </Text>
      )}

      <View style={styles.ruleActions}>
        <Pressable style={styles.actionButton} onPress={onToggle}>
          <FontAwesome
            name={rule.isActive ? 'toggle-on' : 'toggle-off'}
            size={24}
            color={rule.isActive ? colors.success : colors.secondaryText}
          />
        </Pressable>
        <Pressable style={styles.actionButton} onPress={onEdit}>
          <FontAwesome name="pencil" size={16} color={colors.primary} />
        </Pressable>
        <Pressable style={styles.actionButton} onPress={onDelete}>
          <FontAwesome name="trash-o" size={16} color={colors.error} />
        </Pressable>
      </View>
    </View>
  );
}

function getPriorityColor(priority: number): string {
  if (priority >= 8) return '#D97066';
  if (priority >= 6) return '#E8C468';
  if (priority >= 4) return '#6B8EC9';
  return '#86BCAA';
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl * 2,
  },
  addOptions: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  addTitle: {
    ...typography.body,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  ruleTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ruleTypeCard: {
    width: '48%',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  ruleTypeLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  ruleTypeDesc: {
    ...typography.caption,
    fontSize: 10,
    textAlign: 'center',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  infoText: {
    ...typography.caption,
    flex: 1,
  },
  sectionHeader: {
    ...typography.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  ruleCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  ruleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  ruleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ruleInfo: {
    flex: 1,
  },
  ruleName: {
    ...typography.body,
    fontWeight: '600',
  },
  ruleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  ruleType: {
    ...typography.caption,
  },
  priorityBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: borderRadius.sm,
  },
  priorityText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
  },
  ruleDescription: {
    ...typography.caption,
    marginTop: spacing.sm,
    marginLeft: 40 + spacing.md,
  },
  ruleActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionButton: {
    padding: spacing.sm,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyText: {
    ...typography.body,
    fontWeight: '600',
  },
  emptySubtext: {
    ...typography.caption,
  },
});
