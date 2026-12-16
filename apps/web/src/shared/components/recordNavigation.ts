import { createContext, useContext, useLayoutEffect, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';

export const RecordBackContext = createContext<RefObject<(() => void) | null> | null>(null);

export function useRecordBack(fallback: string) {
  const navigate = useNavigate();
  return () => {
    // A bookmark or a newly opened tab has no earlier router entry.
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  };
}

export function useRecordBackHandler(handler: () => void) {
  const back = useContext(RecordBackContext);
  useLayoutEffect(() => {
    if (!back) return;
    back.current = handler;
    return () => {
      back.current = null;
    };
  }, [back, handler]);
}
