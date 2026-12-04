import { CreditCard, FilePlus, House, User } from 'lucide-react-native';
import type { TabItem } from '@trustlayer/ui-native';

export { HealthHomeScreen } from './HomeScreen';

/** Healthcare space tabs (design decision: Home, Apply, Payments, Profile). */
export const healthTabs: TabItem[] = [
  { name: 'index', label: 'Home', Icon: House },
  { name: 'apply', label: 'Apply', Icon: FilePlus },
  { name: 'payments', label: 'Payments', Icon: CreditCard },
  { name: 'profile', label: 'Profile', Icon: User },
];
