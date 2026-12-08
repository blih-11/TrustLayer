import { healthTabs } from '@trustlayer/feature-health';
import { SpaceGuard } from '../../components/SpaceGuard';
import { SpaceTabs } from '../../components/SpaceTabs';

export default function HealthLayout() {
  return (
    <SpaceGuard space="health">
      <SpaceTabs tabs={healthTabs} />
    </SpaceGuard>
  );
}
