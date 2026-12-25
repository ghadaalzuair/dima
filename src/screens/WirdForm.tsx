// Add / edit a wird: a name (the dhikr itself, of any length), a daily number and its unit. Nothing else is asked.
// Wirds saved by earlier versions may hold a time or a separate dhikr text: those stay editable on that wird only.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ar, UNITS, type Unit } from '../lib/arabic';
import type { DraftErrors, WirdDraft } from '../lib/model';
import { validateDraft } from '../lib/validate';
import { useAppState, useStoreApi } from '../lib/useStore';
import { ChevronBack } from '../components/Icons';

interface Props {
  wirdId?: string;
  onClose: () => void;
}

/** The dhikr field grows with its text, so long recitations stay fully visible while typing. */
function grow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

const CONFIRM_ARM_MS = 350;

export function WirdForm({ wirdId, onClose }: Props) {
  const store = useStoreApi();
  const { wirds } = useAppState();
  const existing = wirdId ? wirds.find((w) => w.id === wirdId && !w.archivedOn) : undefined;
  const [draft, setDraft] = useState<WirdDraft>(() => ({
    name: existing?.name ?? '',
    target: existing ? ar(existing.target) : '',
    unit: existing?.unit ?? 'times',
    customUnit: existing?.customUnit ?? '',
    meta: existing?.meta ?? '',
    text: existing?.text ?? '',
  }));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const nameRef = useRef<HTMLTextAreaElement | null>(null);
  const closing = useRef(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const deleteBtnRef = useRef<HTMLButtonElement>(null);

  // The confirm replaces the button that had focus: bring it into view and focus the safe choice.
  useEffect(() => {
    if (confirmDelete === null) return;
    const box = confirmRef.current;
    box?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    box?.querySelector<HTMLButtonElement>('[data-safe]')?.focus({ preventScroll: true });
  }, [confirmDelete]);

  const close = () => {
    if (closing.current) return; // never pop the screen twice
    closing.current = true;
    onClose();
  };

  useEffect(() => {
    if (!wirdId) nameRef.current?.focus();
  }, [wirdId]);

  // Opened for a wird that no longer exists (deleted elsewhere): leave.
  useEffect(() => {
    if (wirdId && !existing) close();
  });

  const set = <K extends keyof WirdDraft>(k: K, v: WirdDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    if (errors[k as keyof DraftErrors]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const canSave = draft.name.trim() !== '' && draft.target.trim() !== '';

  function submit(ev?: FormEvent) {
    ev?.preventDefault();
    const res = validateDraft(draft);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    if (existing) store.updateWird(existing.id, res.value);
    else store.addWird(res.value);
    close();
  }

  function remove() {
    if (!existing || confirmDelete === null || performance.now() - confirmDelete < CONFIRM_ARM_MS) return;
    closing.current = true;
    store.deleteWird(existing.id);
    onClose();
  }

  return (
    <div className="layer rise">
      <form className="screen" onSubmit={submit} noValidate>
        <div className="nav">
          <button type="button" className="nav-back" onClick={close}>
            <ChevronBack />
            إلغاء
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!canSave}>
            حفظ
          </button>
        </div>
        <div className="scroll">
          <div className="page-head">
            <h1>{existing ? 'تعديل الورد' : 'ورد جديد'}</h1>
          </div>
          <div className="form">
            <div className="field" data-invalid={!!errors.name}>
              <label htmlFor="f-name">الاسم</label>
              <textarea
                id="f-name"
                className="input"
                rows={1}
                ref={(el) => { nameRef.current = el; grow(el); }}
                value={draft.name}
                placeholder="مثل: أستغفر الله وأتوب إليه"
                autoComplete="off"
                enterKeyHint="next"
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                  e.preventDefault(); // a name is one line of text, however long
                  document.getElementById('f-target')?.focus();
                }}
                onChange={(e) => set('name', e.target.value.replace(/\n+/g, ' '))}
              />
              {errors.name && <span className="err" role="alert">{errors.name}</span>}
            </div>

            <div className="field" data-invalid={!!errors.target}>
              <label htmlFor="f-target">العدد اليومي</label>
              <input
                id="f-target"
                className="input num"
                inputMode="numeric"
                autoComplete="off"
                placeholder="مثل: ١٠٠"
                value={draft.target}
                onChange={(e) => set('target', ar(e.target.value.replace(/[^\d٠-٩۰-۹]/g, '').slice(0, 6)))}
              />
              {errors.target && <span className="err" role="alert">{errors.target}</span>}
            </div>

            <div className="field">
              <span className="lbl" id="f-unit">الوحدة</span>
              <div className="seg" role="radiogroup" aria-labelledby="f-unit" style={{ ['--n' as string]: 3 }}>
                {UNITS.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    role="radio"
                    aria-checked={draft.unit === u.id}
                    onClick={() => set('unit', u.id as Unit)}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            {draft.unit === 'custom' && (
              <div className="field" data-invalid={!!errors.customUnit}>
                <label htmlFor="f-cu">اسم الوحدة</label>
                <input
                  id="f-cu"
                  className="input"
                  value={draft.customUnit}
                  placeholder="مثل: ركعة"
                  autoComplete="off"
                  onChange={(e) => set('customUnit', e.target.value)}
                />
                {errors.customUnit && <span className="err" role="alert">{errors.customUnit}</span>}
              </div>
            )}

            {existing?.meta && <div className="field">
              <label htmlFor="f-meta">الوقت <span className="opt">اختياري</span></label>
              <input
                id="f-meta"
                className="input"
                value={draft.meta}
                placeholder="مثل: بعد العصر"
                autoComplete="off"
                onChange={(e) => set('meta', e.target.value)}
              />
            </div>}

            {existing?.text && <div className="field">
              <label htmlFor="f-text">نص الذكر <span className="opt">اختياري</span></label>
              <textarea
                id="f-text"
                className="input text"
                lang="ar"
                rows={2}
                value={draft.text}
                ref={(el) => grow(el)}
                onInput={(e) => grow(e.currentTarget)}
                placeholder="يظهر أثناء العدّ بخطٍّ واضح"
                onChange={(e) => set('text', e.target.value)}
              />
            </div>}
          </div>

          {existing && (
            <div className="danger-zone">
              {confirmDelete === null ? (
                <button type="button" ref={deleteBtnRef} className="text-btn danger" onClick={() => setConfirmDelete(performance.now())}>
                  حذف الورد
                </button>
              ) : (
                <div className="confirm-box" role="alertdialog" aria-label="تأكيد الحذف" ref={confirmRef}>
                  <p>يُحذف من اليوم وما بعده، ويبقى ما سبق في السجل كما هو.</p>
                  <div className="acts">
                    <button type="button" className="btn btn-quiet" data-safe onClick={() => { setConfirmDelete(null); requestAnimationFrame(() => deleteBtnRef.current?.focus()); }}>
                      إبقاء
                    </button>
                    <button type="button" className="btn btn-danger" onClick={remove}>
                      تأكيد الحذف
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
