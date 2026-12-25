import { css, cx } from '../../styled-system/css';
import { button } from '../../styled-system/recipes';

export type TabId = 'conditions' | 'forecast' | 'about' | 'custom';

interface TabItem {
  id: TabId;
  label: string;
  icon: string;
}

const tabs: TabItem[] = [
  { id: 'conditions', label: 'Conditions', icon: '🌊' },
  { id: 'forecast', label: 'Forecast', icon: '🌤️' },
  { id: 'about', label: 'About', icon: 'ℹ️' },
  { id: 'custom', label: 'Custom', icon: '⚙️' },
];

interface TabBarProps {
  readonly activeTab: TabId;
  readonly onTabChange: (tab: TabId) => void;
}

/** Mobile-style bottom tab bar for navigation */
export default function TabBar({ activeTab, onTabChange }: TabBarProps) {
  return (
    <nav
      aria-label="Main navigation"
      className={css({
        position: 'fixed',
        bottom: 0,
        insetInline: 0,
        bg: 'surface.200',
        borderTop: '1px solid',
        borderTopColor: 'border',
        pb: 'env(safe-area-inset-bottom)',
        zIndex: 10,
      })}
    >
      <div
        role="tablist"
        className={css({
          display: 'flex',
          maxWidth: '30rem',
          mx: 'auto',
          p: '1',
          gap: '1',
        })}
      >
        {tabs.map(({ id, label, icon }) => {
          const selected = id === activeTab;
          return (
            <button
              key={id}
              role="tab"
              aria-label={label}
              aria-selected={selected}
              onClick={() => onTabChange(id)}
              className={cx(
                selected ? button() : button({ variant: 'secondary' }),
                css({
                  flex: '1 1 auto',
                  flexDirection: 'column',
                  px: '1',
                  gap: '1',
                  fontSize: 'label',
                  lineHeight: 'label',
                  letterSpacing: 'normal',
                  borderColor: 'transparent',
                })
              )}
            >
              <span
                className={css({ fontSize: 'displaySm', lineHeight: 'body' })}
              >
                {icon}
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
