import { TabRecordIcon, TabReflectIcon, TabTodayIcon } from './Icons';

export type Tab = 'today' | 'record' | 'reflect';

const TABS: { id: Tab; label: string; Icon: () => JSX.Element }[] = [
  { id: 'today', label: 'اليوم', Icon: TabTodayIcon },
  { id: 'record', label: 'السجل', Icon: TabRecordIcon },
  { id: 'reflect', label: 'تأمّل', Icon: TabReflectIcon },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="التنقل">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} className="tab" aria-current={tab === id ? 'page' : undefined} onClick={() => onChange(id)}>
          <Icon />
          {label}
        </button>
      ))}
    </nav>
  );
}
