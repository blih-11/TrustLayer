import { creditTabs } from '@trustlayer/feature-credit';
import { SpaceGuard } from '../../components/SpaceGuard';
import { SpaceTabs } from '../../components/SpaceTabs';

export default function CreditLayout() {
  return (
    <SpaceGuard space="credit">
      <SpaceTabs tabs={creditTabs} />
    </SpaceGuard>
  );
}
