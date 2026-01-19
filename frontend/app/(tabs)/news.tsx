import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, TextInput, Modal, Switch } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useNewsTopicsStore } from '@/stores/useNewsTopicsStore';

export default function NewsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { topics, loadTopics, createTopic, toggleTopicEnabled, deleteTopic, seedDefaultTopics } = useNewsTopicsStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');

  useEffect(() => {
    loadTopics();
  }, []);

  useEffect(() => {
    // Seed default topics if none exist
    if (topics.length === 0) {
      seedDefaultTopics();
    }
  }, [topics.length]);

  const handleAddTopic = async () => {
    if (!newTopicName.trim()) return;

    try {
      await createTopic({
        topic: newTopicName.trim(),
        enabled: true,
      });
      setShowAddModal(false);
      setNewTopicName('');
    } catch (error) {
      console.error('Failed to add topic:', error);
    }
  };

  const handleToggle = async (topicId: string) => {
    await toggleTopicEnabled(topicId);
  };

  const handleDelete = async (topicId: string) => {
    await deleteTopic(topicId);
  };

  const enabledCount = topics.filter(t => t.enabled).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Summary */}
      <View style={[styles.summaryCard, { backgroundColor: colors.cardBackground }]}>
        <FontAwesome name="newspaper-o" size={24} color={colors.ideaAccent} />
        <View style={styles.summaryText}>
          <Text style={[styles.summaryCount, { color: colors.text }]}>{enabledCount}</Text>
          <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
            topics enabled
          </Text>
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          TOPIC PREFERENCES
        </Text>

        {topics.map(topic => (
          <View
            key={topic.id}
            style={[styles.topicCard, { backgroundColor: colors.cardBackground }]}
          >
            <Text style={[styles.topicName, { color: colors.text }]}>
              {topic.topic}
            </Text>
            <View style={styles.topicActions}>
              <Switch
                value={topic.enabled}
                onValueChange={() => handleToggle(topic.id)}
                trackColor={{ false: colors.border, true: colors.primary + '60' }}
                thumbColor={topic.enabled ? colors.primary : colors.secondaryText}
              />
              <Pressable
                style={styles.deleteButton}
                onPress={() => handleDelete(topic.id)}
                hitSlop={8}
              >
                <FontAwesome name="trash-o" size={18} color={colors.error} />
              </Pressable>
            </View>
          </View>
        ))}

        {topics.length === 0 && (
          <View style={styles.emptyState}>
            <FontAwesome name="rss" size={48} color={colors.secondaryText} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Add topics to customize your news feed
            </Text>
          </View>
        )}

        <Text style={[styles.infoText, { color: colors.secondaryText }]}>
          Note: News content will be fetched when backend integration is added.
          For now, manage your topic preferences here.
        </Text>
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => setShowAddModal(true)}
      >
        <FontAwesome name="plus" size={24} color="#fff" />
      </Pressable>

      {/* Add Topic Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowAddModal(false)}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Add Topic</Text>
              <Pressable onPress={() => setShowAddModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <TextInput
              style={[styles.input, {
                backgroundColor: colors.cardBackground,
                color: colors.text,
                borderColor: colors.border,
              }]}
              placeholder="Topic name (e.g., AI, Climate)"
              placeholderTextColor={colors.placeholder}
              value={newTopicName}
              onChangeText={setNewTopicName}
              autoFocus
            />

            <Pressable
              style={[styles.addButton, { backgroundColor: colors.primary }]}
              onPress={handleAddTopic}
            >
              <Text style={styles.addButtonText}>Add Topic</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    gap: spacing.md,
  },
  summaryText: {
    flex: 1,
  },
  summaryCount: {
    ...typography.h2,
  },
  summaryLabel: {
    ...typography.caption,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  sectionTitle: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  topicCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  topicName: {
    ...typography.body,
    flex: 1,
  },
  topicActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  deleteButton: {
    padding: spacing.xs,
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
    paddingHorizontal: spacing.xl,
  },
  infoText: {
    ...typography.caption,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: spacing.xl,
    paddingHorizontal: spacing.md,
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
    marginBottom: spacing.lg,
    ...typography.body,
  },
  addButton: {
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
});
