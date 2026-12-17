import { useCallback, useEffect, useRef, useState } from 'react';
import { msUntilNextMidnight } from './lib/dates';
import { useStoreApi } from './lib/useStore';
import { TabBar, type Tab } from './components/TabBar';
import { Today } from './screens/Today';
import { Counting } from './screens/Counting';
import { Record } from './screens/Record';
import { Reflect } from './screens/Reflect';
import { WirdForm } from './screens/WirdForm';
import { EditList } from './screens/EditList';

type Route = { kind: 'count'; id: string } | { kind: 'edit' } | { kind: 'form'; id?: string };

/** Pushed screens use real history entries, so the Android back button and browser back work. */
function useStack() {
  const [stack, setStack] = useState<Route[]>([]);

  useEffect(() => {
    if (!history.state || typeof history.state.dima !== 'number') history.replaceState({ dima: 0 }, '');
    else if (history.state.dima > 0) history.replaceState({ dima: 0 }, ''); // a reload never restores a pushed screen
    const onPop = (e: PopStateEvent) => {
      const depth = typeof e.state?.dima === 'number' ? e.state.dima : 0;
      setStack((s) => s.slice(0, depth));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const depth = useRef(0);
  depth.current = stack.length;
  const lastPush = useRef(-Infinity);
  const push = useCallback((r: Route) => {
    const now = performance.now();
    if (now - lastPush.current < 400) return; // a double tap must not open the screen twice
    lastPush.current = now;
    history.pushState({ dima: depth.current + 1 }, '');
    depth.current += 1;
    setStack((s) => [...s, r]);
  }, []);
  const back = useCallback(() => history.back(), []);
  return { stack, push, back };
}

/** Rollover at local midnight, and whenever the app comes back to the foreground. */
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
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, [store]);
}

export function App() {
  const [tab, setTab] = useState<Tab>('today');
  const { stack, push, back } = useStack();
  useDayRollover();

  const top = stack[stack.length - 1];
  const counting = top?.kind === 'count';

  return (
    <>
      <div className="screen-host" style={{ display: 'contents' }} aria-hidden={stack.length > 0 ? true : undefined}>
        {tab === 'today' && (
          <Today
            onCount={(id) => push({ kind: 'count', id })}
            onAdd={() => push({ kind: 'form' })}
            onEdit={() => push({ kind: 'edit' })}
          />
        )}
        {tab === 'record' && <Record />}
        {tab === 'reflect' && <Reflect />}
        {!counting && <TabBar tab={tab} onChange={setTab} />}
      </div>
      {stack.map((r, i) => {
        const hidden = i < stack.length - 1;
        const key = `${i}-${r.kind}`;
        const wrap = (node: JSX.Element) => (
          <div key={key} style={hidden ? { display: 'none' } : undefined}>
            {node}
          </div>
        );
        if (r.kind === 'count') return wrap(<Counting wirdId={r.id} onBack={back} />);
        if (r.kind === 'edit')
          return wrap(
            <EditList onBack={back} onOpen={(id) => push({ kind: 'form', id })} onAdd={() => push({ kind: 'form' })} />,
          );
        return wrap(<WirdForm wirdId={r.id} onClose={back} />);
      })}
    </>
  );
}
