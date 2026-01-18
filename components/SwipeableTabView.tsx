import React from 'react';
import { StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';

interface SwipeableTabViewProps {
  children: React.ReactNode;
  currentTab: 'inbox' | 'notes' | 'calendar' | 'more';
}

const TAB_ROUTES: Record<string, string> = {
  inbox: '/(tabs)/',
  notes: '/(tabs)/notes',
  calendar: '/(tabs)/calendar',
  more: '/(tabs)/more',
};

export function SwipeableTabView({ children, currentTab }: SwipeableTabViewProps) {
  const tabOrder = ['inbox', 'notes', 'calendar', 'more'];
  const currentIndex = tabOrder.indexOf(currentTab);

  const swipeGesture = Gesture.Pan()
    .onEnd((event) => {
      const SWIPE_THRESHOLD = 50;
      const velocityThreshold = 500;

      // Swipe left (next tab)
      if (event.translationX < -SWIPE_THRESHOLD || event.velocityX < -velocityThreshold) {
        if (currentIndex < tabOrder.length - 1) {
          const nextTab = tabOrder[currentIndex + 1];
          router.replace(TAB_ROUTES[nextTab] as any);
        }
      }
      // Swipe right (previous tab)
      else if (event.translationX > SWIPE_THRESHOLD || event.velocityX > velocityThreshold) {
        if (currentIndex > 0) {
          const prevTab = tabOrder[currentIndex - 1];
          router.replace(TAB_ROUTES[prevTab] as any);
        }
      }
    })
    .runOnJS(true);

  return (
    <GestureDetector gesture={swipeGesture}>
      <Animated.View style={styles.container}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
