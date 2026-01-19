import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useColorScheme } from '@/components/useColorScheme';
import { useAppStore } from '@/stores/useAppStore';
import { remindersService } from '@/services/reminders/remindersService';
import { widgetSnapshotService } from '@/services/widget/widgetSnapshotService';

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  const { isInitialized, initError, initApp } = useAppStore();

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    async function initialize() {
      try {
        // Initialize app (database, auth, network, sync)
        await initApp();
        console.log('App initialized successfully');

        // Initialize reminders
        const hasPermission = await remindersService.requestPermissions();
        if (hasPermission) {
          await remindersService.resyncAllTasks();
        }

        // Write initial widget snapshot
        await widgetSnapshotService.writeSnapshot();
      } catch (err) {
        console.error('Failed to initialize app:', err);
      }
    }
    initialize();

    // Start widget background listener
    const cleanupWidgetListener = widgetSnapshotService.startBackgroundListener();

    return () => {
      cleanupWidgetListener();
    };
  }, [initApp]);

  useEffect(() => {
    if (loaded && isInitialized) {
      SplashScreen.hideAsync();
    }
  }, [loaded, isInitialized]);

  if (!loaded || !isInitialized) {
    return null;
  }

  if (initError) {
    console.error('App initialization error:', initError);
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="sections/[id]" options={{ headerShown: true, title: 'Section' }} />
          <Stack.Screen name="goals/[id]" options={{ headerShown: true, title: 'Goal' }} />
          <Stack.Screen name="tasks/[id]" options={{ headerShown: true, title: 'Task' }} />
          <Stack.Screen name="decks/[id]" options={{ headerShown: true, title: 'Deck' }} />
          <Stack.Screen name="decks/[id]/review" options={{ headerShown: true, title: 'Review' }} />
          <Stack.Screen name="notes/[id]" options={{ headerShown: true, title: 'Note' }} />
          <Stack.Screen name="(screens)/completed" options={{ headerShown: true, title: 'Completed' }} />
          <Stack.Screen name="(screens)/flashcards" options={{ headerShown: true, title: 'Flashcards' }} />
          <Stack.Screen name="(screens)/news" options={{ headerShown: true, title: 'News & Topics' }} />
          <Stack.Screen name="(screens)/settings" options={{ headerShown: true, title: 'Settings' }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
