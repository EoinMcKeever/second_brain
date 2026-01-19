import React from 'react';
import { StyleSheet, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import { SwipeableTabView } from '@/components/SwipeableTabView';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';

interface MenuItemProps {
  icon: React.ComponentProps<typeof FontAwesome>['name'];
  title: string;
  description: string;
  onPress: () => void;
  iconColor?: string;
}

function MenuItem({ icon, title, description, onPress, iconColor }: MenuItemProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <Pressable
      style={({ pressed }) => [
        styles.menuItem,
        { backgroundColor: colors.cardBackground },
        pressed && { opacity: 0.7 },
      ]}
      onPress={onPress}
    >
      <View style={[styles.iconContainer, { backgroundColor: (iconColor || colors.primary) + '20' }]}>
        <FontAwesome name={icon} size={24} color={iconColor || colors.primary} />
      </View>
      <View style={styles.menuItemContent}>
        <Text style={[styles.menuItemTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.menuItemDescription, { color: colors.secondaryText }]}>
          {description}
        </Text>
      </View>
      <FontAwesome name="chevron-right" size={16} color={colors.secondaryText} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const menuItems: MenuItemProps[] = [
    {
      icon: 'check-circle',
      title: 'Completed',
      description: 'View archived tasks and goals',
      onPress: () => router.push('/(screens)/completed' as any),
      iconColor: colors.success,
    },
    {
      icon: 'clone',
      title: 'Flashcards',
      description: 'Study with spaced repetition',
      onPress: () => router.push('/(screens)/flashcards' as any),
      iconColor: colors.goalAccent,
    },
    {
      icon: 'newspaper-o',
      title: 'News & Topics',
      description: 'Manage your topic preferences',
      onPress: () => router.push('/(screens)/news' as any),
      iconColor: colors.ideaAccent,
    },
    {
      icon: 'cog',
      title: 'Settings',
      description: 'App preferences and options',
      onPress: () => router.push('/(screens)/settings' as any),
      iconColor: colors.secondaryText,
    },
  ];

  return (
    <SwipeableTabView currentTab="more">
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            FEATURES
          </Text>
          {menuItems.slice(0, 3).map((item, index) => (
            <MenuItem key={index} {...item} />
          ))}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            APP
          </Text>
          {menuItems.slice(3).map((item, index) => (
            <MenuItem key={index} {...item} />
          ))}
        </View>
      </ScrollView>
    </SwipeableTabView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  menuItemContent: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  menuItemTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  menuItemDescription: {
    ...typography.caption,
    marginTop: 2,
  },
});
