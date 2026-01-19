import { File, Paths } from 'expo-file-system';
import { AppState, AppStateStatus } from 'react-native';
import type { Section } from '@/types/models';
import { tasksRepo, sectionsRepo } from '@/services/database/repos';

/**
 * Widget task data structure
 * This is the format the iOS widget will read
 */
export interface WidgetTask {
  id: string;
  title: string;
  startTime: string | null;
  dueDate: string | null;
  sectionName: string;
  sectionColor: string;
  priority: number;
}

export interface WidgetSnapshot {
  tasks: WidgetTask[];
  updatedAt: string;
  totalDueToday: number;
  totalOverdue: number;
}

// Path for the widget data file
// In production with App Groups, this would be in the shared container
const getSnapshotFile = () => {
  // TODO: Replace with App Group shared container path when building native
  // For now, use document directory
  return new File(Paths.document, 'widget_snapshot.json');
};

export const widgetSnapshotService = {
  /**
   * Write the next tasks snapshot for the widget
   */
  async writeSnapshot(): Promise<void> {
    try {
      // Get next tasks and sections
      const [nextTasks, sections] = await Promise.all([
        tasksRepo.getNextTasks(6),
        sectionsRepo.getAll(),
      ]);

      // Create a map of section IDs to sections for quick lookup
      const sectionMap = new Map<string, Section>();
      sections.forEach(s => sectionMap.set(s.id, s));

      // Map tasks to widget format
      const widgetTasks: WidgetTask[] = nextTasks.map(task => {
        const section = sectionMap.get(task.sectionId);
        return {
          id: task.id,
          title: task.title,
          startTime: task.scheduledStart,
          dueDate: task.dueDate,
          sectionName: section?.name || 'Unknown',
          sectionColor: section?.color || '#6B8EC9',
          priority: task.priority,
        };
      });

      // Calculate stats
      const now = new Date();
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);

      const allTasks = await tasksRepo.getAll();
      const incompleteTasks = allTasks.filter(t => t.status !== 'done');

      const totalDueToday = incompleteTasks.filter(t => {
        const due = t.dueDate ? new Date(t.dueDate) : null;
        const scheduled = t.scheduledStart ? new Date(t.scheduledStart) : null;
        const taskTime = scheduled || due;
        return taskTime && taskTime <= todayEnd;
      }).length;

      const totalOverdue = incompleteTasks.filter(t => {
        const due = t.dueDate ? new Date(t.dueDate) : null;
        const scheduled = t.scheduledStart ? new Date(t.scheduledStart) : null;
        const taskTime = scheduled || due;
        return taskTime && taskTime < now;
      }).length;

      // Create snapshot
      const snapshot: WidgetSnapshot = {
        tasks: widgetTasks,
        updatedAt: now.toISOString(),
        totalDueToday,
        totalOverdue,
      };

      // Write to file using new File API
      const file = getSnapshotFile();
      await file.write(JSON.stringify(snapshot, null, 2));

      console.log(`Widget snapshot written: ${widgetTasks.length} tasks, ${totalDueToday} due today`);
    } catch (error) {
      console.error('Failed to write widget snapshot:', error);
    }
  },

  /**
   * Read the current snapshot (for debugging)
   */
  async readSnapshot(): Promise<WidgetSnapshot | null> {
    try {
      const file = getSnapshotFile();

      if (!file.exists) {
        return null;
      }

      const content = await file.text();
      return JSON.parse(content) as WidgetSnapshot;
    } catch (error) {
      console.error('Failed to read widget snapshot:', error);
      return null;
    }
  },

  /**
   * Delete the snapshot file
   */
  async clearSnapshot(): Promise<void> {
    try {
      const file = getSnapshotFile();

      if (file.exists) {
        await file.delete();
        console.log('Widget snapshot cleared');
      }
    } catch (error) {
      console.error('Failed to clear widget snapshot:', error);
    }
  },

  /**
   * Start listening for app state changes to update widget on background
   */
  startBackgroundListener(): () => void {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        // App is going to background, update widget snapshot
        await this.writeSnapshot();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    // Return cleanup function
    return () => {
      subscription.remove();
    };
  },

  /**
   * Get the file where the snapshot is stored
   */
  getSnapshotFile(): File {
    return getSnapshotFile();
  },
};

export default widgetSnapshotService;

/**
 * iOS Widget Implementation Notes:
 *
 * To use this with an actual iOS widget:
 *
 * 1. Run `npx expo prebuild` to generate native iOS project
 *
 * 2. In Xcode, add a Widget Extension target to your app
 *
 * 3. Configure App Groups for both the main app and widget:
 *    - Go to Signing & Capabilities for both targets
 *    - Add "App Groups" capability
 *    - Create a group like "group.com.yourcompany.secondbrain"
 *
 * 4. Update getSnapshotFile() to use the shared container:
 *    ```typescript
 *    const getSnapshotFile = () => {
 *      // Use App Group shared container
 *      const appGroup = Paths.appleSharedContainers['group.com.yourcompany.secondbrain'];
 *      return new File(appGroup, 'widget_snapshot.json');
 *    };
 *    ```
 *
 * 5. In the widget, read from the same shared container path
 *
 * 6. Widget code (Swift):
 *    ```swift
 *    struct NextTasksWidget: Widget {
 *      let kind: String = "NextTasksWidget"
 *
 *      var body: some WidgetConfiguration {
 *        StaticConfiguration(kind: kind, provider: Provider()) { entry in
 *          NextTasksWidgetEntryView(entry: entry)
 *        }
 *        .configurationDisplayName("Next Tasks")
 *        .description("See your upcoming tasks at a glance.")
 *        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
 *      }
 *    }
 *    ```
 *
 * 7. Build with `eas build --platform ios`
 */
