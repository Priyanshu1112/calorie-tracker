import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useOnline } from '../hooks/useOnline';
import { BottomNav } from './BottomNav';
import { OfflineChip } from './OfflineChip';

const navItems = [
  { key: 'today', label: 'Today', icon: '◔' },
  { key: 'foods', label: 'Foods', icon: '🍽' },
  { key: 'weight', label: 'Weight', icon: '⚖' },
  { key: 'checkin', label: 'Check-in', icon: '✓' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

export default function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const online = useOnline();
  const activeKey = pathname.split('/')[1] ?? '';
  return (
    <div className="min-h-screen bg-bg pb-20 text-text dark:bg-bg-dark dark:text-text-dark">
      {!online && (
        <div role="status" className="fixed right-3 top-2 z-40">
          <OfflineChip />
        </div>
      )}
      <Outlet />
      <BottomNav items={navItems} activeKey={activeKey} onSelect={(key) => navigate(`/${key}`)} />
    </div>
  );
}
