// «ترتيب وتعديل» — the active wirds: open one to edit or delete it, or move it up / down.

import { activeWirds } from '../lib/model';
import { stripMarks, targetInWords } from '../lib/arabic';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack, ChevronDown, ChevronUp, PlusIcon } from '../components/Icons';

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
    <div className="layer push">
      <div className="screen">
        <div className="nav">
          <button className="nav-back" onClick={onBack}>
            <ChevronBack />
            اليوم
          </button>
        </div>
        <div className="scroll">
          <div className="page-head">
            <h1>ترتيب وتعديل</h1>
            <span className="sub">اضغط على الورد لتعديله أو حذفه.</span>
          </div>
          <ul className="e-list">
            {list.map((w, i) => (
              <li key={w.id} className="e-row">
                <button className="e-open" onClick={() => onOpen(w.id)} aria-label={`تعديل ${w.name}`}>
                  <span className="e-nm">{stripMarks(w.name)}</span>
                  <span className="e-mt">{targetInWords(w.unit, w.target, w.customUnit)}{w.meta ? `، ${w.meta}` : ''}</span>
                </button>
                <button className="icon-btn" aria-label={`نقل ${w.name} إلى أعلى`} disabled={i === 0} onClick={() => store.move(w.id, -1)}>
                  <ChevronUp />
                </button>
                <button className="icon-btn" aria-label={`نقل ${w.name} إلى أسفل`} disabled={i === list.length - 1} onClick={() => store.move(w.id, 1)}>
                  <ChevronDown />
                </button>
              </li>
            ))}
          </ul>
          <div className="t-actions">
            <button className="text-btn" onClick={onAdd} aria-label="ورد جديد">
              <PlusIcon />
              ورد جديد
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
