import { BarChart3, Database, House, User } from 'lucide-react-native';
import type { TabItem } from '@trustlayer/ui-native';

export { CreditHomeScreen, AskField } from './HomeScreen';
export * from './DataScreens';
export * from './Documents';
export * from './Analysis';
export * from './Result';
export * from './Understand';
export * from './Records';
export { useProfileView } from './hooks';

/** Credit space tabs, as in the designs: Home, Analysis, Data, Profile. */
export const creditTabs: TabItem[] = [
  { name: 'index', label: 'Home', Icon: House },
  { name: 'analysis', label: 'Analysis', Icon: BarChart3 },
  { name: 'data', label: 'Data', Icon: Database },
  { name: 'profile', label: 'Profile', Icon: User },
];
