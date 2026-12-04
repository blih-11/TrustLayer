import { BarChart3, Database, House, User } from 'lucide-react-native';
import type { TabItem } from '@trustlayer/ui-native';

export { CreditHomeScreen } from './HomeScreen';

/** Credit space tabs (design decision: Home, Assess, Data, Profile). */
export const creditTabs: TabItem[] = [
  { name: 'index', label: 'Home', Icon: House },
  { name: 'assess', label: 'Assess', Icon: BarChart3 },
  { name: 'data', label: 'Data', Icon: Database },
  { name: 'profile', label: 'Profile', Icon: User },
];
