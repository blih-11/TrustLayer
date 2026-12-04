import { healthTabs } from '@trustlayer/feature-health';
import { SpaceTabs } from '../../components/SpaceTabs';

export default function HealthLayout() {
  return <SpaceTabs tabs={healthTabs} />;
}
