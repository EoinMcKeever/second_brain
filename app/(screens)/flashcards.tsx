import React from 'react';
import { StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';

export default function FlashcardsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Flashcards',
          headerBackTitle: 'More',
        }}
      />

      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.content}>
          <FontAwesome name="clone" size={48} color={colors.goalAccent} />
          <Text style={[styles.title, { color: colors.text }]}>
            Flashcards
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
            Spaced repetition study cards coming soon
          </Text>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    marginTop: spacing.md,
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
  },
});
