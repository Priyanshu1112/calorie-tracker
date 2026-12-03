import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { usePendingAdjustment } from '../hooks/useCheckIn';
import { useSession } from '../hooks/useSession';
import { useOnline } from '../hooks/useOnline';
import { BottomNav } from './BottomNav';
import { OfflineChip } from './OfflineChip';

const navItems = [
  { key: 'today', label: 'Today', icon: '◔' },
  { key: 'foods', label: 'Foods', icon: '🍽' },
  { key: 'weight', label: 'Weight', icon: '⚖' },
  { key: 'training', label: 'Train', icon: '🏋' },
  { key: 'checkin', label: 'Check-in', icon: '✓' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

export default function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const online = useOnline();
  const { session } = useSession();
  const pending = usePendingAdjustment(session?.user.id);
  const activeKey = pathname.split('/')[1] ?? '';
  return (
    <div className="min-h-screen bg-bg pb-20 text-text dark:bg-bg-dark dark:text-text-dark">
      {!online && (
        <div role="status" className="fixed right-3 top-2 z-40">
          <OfflineChip />
        </div>
      )}
      <Outlet />
      <BottomNav
        items={navItems.map((i) =>
          i.key === 'checkin' ? { ...i, badge: pending.data === true } : i,
        )}
        activeKey={activeKey}
        onSelect={(key) => navigate(`/${key}`)}
      />
    </div>
  );
}
