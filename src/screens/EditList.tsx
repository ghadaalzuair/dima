// «تعديل» — list of active wirds: open one to edit or delete it, or move it up/down.
// Not in the approved handoff (open-items.md #2); built from approved parts. Pending approval.

import { activeWirds } from '../lib/model';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack, ChevronVertical, PlusIcon } from '../components/Icons';

interface Props {
  onBack: () => void;
  onOpen: (wirdId: string) => void;
  onAdd: () => void;
}

export function EditList({ onBack, onOpen, onAdd }: Props) {
  const store = useStoreApi();
  const { wirds } = useAppState();
  const list = activeWirds(wirds);

  return (
    <div className="layer push" style={{ background: 'var(--background)' }}>
      <div className="screen">
        <div className="nav" style={{ padding: '0 12px 0 8px' }}>
          <button className="nav-action" onClick={onBack} style={{ paddingRight: 8 }}>
            <ChevronBack />
            اليوم
          </button>
          <button className="icon-btn" aria-label="ورد جديد" onClick={onAdd}>
            <PlusIcon />
          </button>
        </div>
        <div className="scroll">
          <div className="title-block">
            <h1>تعديل</h1>
          </div>
          <div style={{ marginTop: 16 }}>
            {list.map((w, i) => (
              <div key={w.id} className="erow">
                <button className="open" onClick={() => onOpen(w.id)} aria-label={`تعديل ${w.name}`} style={{ paddingRight: 12 }}>
                  <span className="nm">{w.name}</span>
                  <span className="mt">{w.meta ?? ''}</span>
                </button>
                <button className="icon-btn" aria-label={`نقل ${w.name} إلى أعلى`} disabled={i === 0} onClick={() => store.move(w.id, -1)}>
                  <ChevronVertical dir="up" />
                </button>
                <button
                  className="icon-btn"
                  aria-label={`نقل ${w.name} إلى أسفل`}
                  disabled={i === list.length - 1}
                  onClick={() => store.move(w.id, 1)}
                >
                  <ChevronVertical dir="down" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
