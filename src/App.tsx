import { useCallback, useEffect, useRef, useState } from 'react';
import { msUntilNextMidnight } from './lib/dates';
import { setHapticsEnabled } from './lib/haptics';
import { useAppState, useStoreApi } from './lib/useStore';
import { TabBar, type Tab } from './components/TabBar';
import { Today } from './screens/Today';
import { Counting } from './screens/Counting';
import { Record } from './screens/Record';
import { WirdForm } from './screens/WirdForm';
import { EditList } from './screens/EditList';
import { Options } from './screens/Options';

type Route = { kind: 'count'; id: string } | { kind: 'edit' } | { kind: 'form'; id?: string } | { kind: 'options' };

/**
 * Navigation on real history entries, so the Android back button and browser back work everywhere:
 * the السجل tab is one entry above اليوم, and every pushed screen is one more.
 */
function useNav() {
  const [stack, setStack] = useState<Route[]>([]);
  const [tab, setTabState] = useState<Tab>('today');

  useEffect(() => {
    // A reload always starts on اليوم with nothing pushed.
    history.replaceState({ dima: 0, tab: 'today' }, '');
    const onPop = (e: PopStateEvent) => {
      const depth = typeof e.state?.dima === 'number' ? e.state.dima : 0;
      setTabState(e.state?.tab === 'record' ? 'record' : 'today');
      setStack((s) => s.slice(0, Math.max(0, depth - (e.state?.tab === 'record' ? 1 : 0))));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const lastPush = useRef(-Infinity);
  const push = useCallback((r: Route) => {
    const now = performance.now();
    if (now - lastPush.current < 400) return; // a double tap must not open a screen twice
    lastPush.current = now;
    const st = history.state ?? { dima: 0, tab: 'today' };
    history.pushState({ dima: (st.dima ?? 0) + 1, tab: st.tab }, '');
    setStack((s) => [...s, r]);
  }, []);

  /** Swap the top screen (Counting → the next wird) without growing history. */
  const replace = useCallback((r: Route) => {
    setStack((s) => [...s.slice(0, -1), r]);
  }, []);

  const back = useCallback(() => history.back(), []);

  const tabRef = useRef<Tab>('today');
  tabRef.current = tab;
  const setTab = useCallback((t: Tab) => {
    if (tabRef.current === t) return;
    if (t === 'record') {
      history.pushState({ dima: 1, tab: 'record' }, '');
      setTabState('record');
    } else {
      history.back(); // popstate brings اليوم back
    }
  }, []);

  return { stack, tab, setTab, push, replace, back };
}

/** Rollover at the day boundary, and whenever the app comes back to the foreground. */
function useDayRollover() {
  const store = useStoreApi();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        store.rollover();
        arm();
      }, msUntilNextMidnight());
    };
    const check = () => {
      if (document.visibilityState === 'visible') {
        store.rollover();
        arm();
      }
    };
    arm();
    const interval = setInterval(() => store.rollover(), 60_000); // timers can be throttled; this is the safety net
    const unsub = store.subscribe(arm); // the day-start setting may have moved the boundary
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      unsub();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, [store]);
}

function SaveNotice() {
  const store = useStoreApi();
  const { saveError } = useAppState();
  if (!saveError) return null;
  return (
    <div className="notice" role="alert">
      <p>تعذّر حفظ آخر تغيير على هذا الجهاز. قد تكون مساحة التخزين ممتلئة.</p>
      <button className="text-btn" onClick={() => store.retrySave()}>
        إعادة المحاولة
      </button>
    </div>
  );
}

function LoadError() {
  return (
    <div className="screen">
      <div className="center-state" role="alert">
        <h1>تعذّر فتح التخزين على هذا الجهاز</h1>
        <p>يحفظ ديمة بياناتك على جهازك فقط. قد يمنع ذلك وضعُ التصفح الخاص أو إعدادات المتصفح. أغلق الوضع الخاص ثم أعد المحاولة.</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}

export function App() {
  const { stack, tab, setTab, push, replace, back } = useNav();
  const { loadError, prefs } = useAppState();
  useDayRollover();

  useEffect(() => setHapticsEnabled(prefs.haptics), [prefs.haptics]);

  // The tab screens underneath a pushed screen are unreachable for touch, keyboard and screen readers.
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    hostRef.current?.toggleAttribute('inert', stack.length > 0);
  }, [stack.length]);

  if (loadError) return <LoadError />;

  return (
    <>
      <div className="screen-host" ref={hostRef}>
        {tab === 'today' && (
          <Today
            onCount={(id) => push({ kind: 'count', id })}
            onAdd={() => push({ kind: 'form' })}
            onEdit={() => push({ kind: 'edit' })}
            onOptions={() => push({ kind: 'options' })}
          />
        )}
        {tab === 'record' && <Record />}
        <TabBar tab={tab} onChange={setTab} />
      </div>
      {stack.map((r, i) => {
        const hidden = i < stack.length - 1;
        const key = r.kind === 'count' ? `${i}-count-${r.id}` : `${i}-${r.kind}`;
        const wrap = (node: JSX.Element) => (
          <div key={key} style={hidden ? { display: 'none' } : undefined}>
            {node}
          </div>
        );
        if (r.kind === 'count') return wrap(<Counting wirdId={r.id} onBack={back} onNext={(id) => replace({ kind: 'count', id })} />);
        if (r.kind === 'edit')
          return wrap(<EditList onBack={back} onOpen={(id) => push({ kind: 'form', id })} onAdd={() => push({ kind: 'form' })} />);
        if (r.kind === 'options') return wrap(<Options onBack={back} />);
        return wrap(<WirdForm wirdId={r.id} onClose={back} />);
      })}
      <SaveNotice />
    </>
  );
}
