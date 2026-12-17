// Add / edit wird — not in the approved handoff (open-items.md #2). Entry points (＋ and «تعديل»)
// are approved; this screen uses only approved tokens and component styles. Pending approval.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ar, UNITS, type Unit } from '../lib/arabic';
import type { DraftErrors, WirdDraft } from '../lib/model';
import { validateDraft } from '../lib/validate';
import { useAppState, useStoreApi } from '../lib/useStore';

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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!wirdId) nameRef.current?.focus();
  }, [wirdId]);

  useEffect(() => {
    if (wirdId && !existing) onClose();
  }, [wirdId, existing, onClose]);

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
    onClose();
  }

  function remove() {
    if (!existing) return;
    store.deleteWird(existing.id);
    onClose();
  }

  return (
    <div className="layer push" style={{ background: 'var(--background)' }}>
      <form className="screen" onSubmit={submit} noValidate>
        <div className="nav">
          <button type="button" className="nav-action" style={{ paddingRight: 8 }} onClick={onClose}>
            إلغاء
          </button>
          <button type="submit" className="primary" disabled={!canSave}>
            حفظ
          </button>
        </div>
        <div className="scroll">
          <div className="title-block">
            <h1>{existing ? 'تعديل الورد' : 'ورد جديد'}</h1>
          </div>
          <div className="form">
            <div className="field" data-invalid={!!errors.name}>
              <label htmlFor="f-name">الاسم</label>
              <input
                id="f-name"
                ref={nameRef}
                value={draft.name}
                placeholder="الاستغفار"
                autoComplete="off"
                enterKeyHint="next"
                onChange={(e) => set('name', e.target.value)}
              />
              {errors.name && <span className="err" role="alert">{errors.name}</span>}
            </div>

            <div className="field" data-invalid={!!errors.target}>
              <label htmlFor="f-target">العدد اليومي</label>
              <input
                id="f-target"
                className="num"
                inputMode="numeric"
                autoComplete="off"
                placeholder={ar(100)}
                value={draft.target}
                onChange={(e) => set('target', ar(e.target.value.replace(/[^\d٠-٩۰-۹]/g, '').slice(0, 6)))}
              />
              {errors.target && <span className="err" role="alert">{errors.target}</span>}
            </div>

            <div className="field">
              <span className="lbl" id="f-unit">الوحدة</span>
              <div className="units" role="radiogroup" aria-labelledby="f-unit">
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
                  value={draft.customUnit}
                  placeholder="ركعة"
                  autoComplete="off"
                  onChange={(e) => set('customUnit', e.target.value)}
                />
                {errors.customUnit && <span className="err" role="alert">{errors.customUnit}</span>}
              </div>
            )}

            <div className="field">
              <label htmlFor="f-meta">الوقت</label>
              <input
                id="f-meta"
                value={draft.meta}
                placeholder="اختياري"
                autoComplete="off"
                onChange={(e) => set('meta', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="f-text">نص الذكر</label>
              <textarea
                id="f-text"
                lang="ar"
                rows={2}
                value={draft.text}
                ref={(el) => grow(el)}
                onInput={(e) => grow(e.currentTarget)}
                placeholder="اختياري"
                onChange={(e) => set('text', e.target.value)}
              />
            </div>
          </div>

          {existing && (
            <div className="danger-zone">
              {!confirmDelete ? (
                <button type="button" className="text-btn" onClick={() => setConfirmDelete(true)}>
                  حذف الورد
                </button>
              ) : (
                <>
                  <div className="note">يحذف من اليوم وما بعده، ويبقى في السجل.</div>
                  <div className="acts">
                    <button type="button" className="text-btn" onClick={remove}>
                      تأكيد الحذف
                    </button>
                    <button type="button" className="text-btn muted" onClick={() => setConfirmDelete(false)}>
                      إلغاء
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
