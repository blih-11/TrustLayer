import { AskScreen } from '@trustlayer/feature-account';
import { AuthGuard } from '../components/SpaceGuard';

export default function Ask() {
  return (
    <AuthGuard>
      <AskScreen />
    </AuthGuard>
  );
}
