import { Tabs } from 'expo-router';
import { FloatingTabBar, TabBarSpaceProvider, type TabItem } from '@trustlayer/ui-native';

/** Tab navigator for one space, drawn with the floating tab bar from the design. */
export function SpaceTabs({ tabs }: { tabs: TabItem[] }) {
  return (
    <TabBarSpaceProvider>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={({ state, navigateToTab }) => (
          <FloatingTabBar
            tabs={tabs}
            activeName={state.routes[state.index]?.name ?? 'index'}
            onPress={(name) => {
              const route = state.routes.find((r) => r.name === name);
              if (route) navigateToTab(route.key);
            }}
          />
        )}
      >
        {tabs.map((tab) => (
          <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />
        ))}
      </Tabs>
    </TabBarSpaceProvider>
  );
}
