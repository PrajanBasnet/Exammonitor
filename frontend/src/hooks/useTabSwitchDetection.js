import { useCallback, useEffect, useRef, useState } from 'react';

// Ignore repeated "leaving" events that belong to the same physical switch
// (e.g. switching a tab fires both `blur` and `visibilitychange` at once).
const DEBOUNCE_MS = 3000;

/**
 * Detects when the student leaves the exam tab/window.
 *
 * Event mapping:
 *  - `tab_hidden`   -> Page Visibility API: tab minimized / switched away
 *  - `window_blur`  -> window lost focus (another app opened, alt-tab, etc.)
 *  - `window_focus` -> student returned to the exam (informational, not counted)
 *
 * Returns { tabSwitchCount, tabSwitchEvents, reset }.
 */
const useTabSwitchDetection = ({
  examId,
  testId,
  limit = 3,
  enabled = true,
  onTabSwitch,
  onLimitExceeded,
}) => {
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [tabSwitchEvents, setTabSwitchEvents] = useState([]);

  const countRef = useRef(0);
  const eventsRef = useRef([]);
  const lastLeaveRef = useRef(0);
  const lastFocusRef = useRef(0);
  const hasLeftRef = useRef(false);
  const submittedRef = useRef(false);
  const enabledRef = useRef(enabled);
  const limitRef = useRef(limit);
  const examIdRef = useRef(examId);
  const testIdRef = useRef(testId);
  const onTabSwitchRef = useRef(onTabSwitch);
  const onLimitExceededRef = useRef(onLimitExceeded);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);
  useEffect(() => {
    limitRef.current = limit;
  }, [limit]);
  useEffect(() => {
    examIdRef.current = examId;
  }, [examId]);
  useEffect(() => {
    testIdRef.current = testId;
  }, [testId]);
  useEffect(() => {
    onTabSwitchRef.current = onTabSwitch;
  }, [onTabSwitch]);
  useEffect(() => {
    onLimitExceededRef.current = onLimitExceeded;
  }, [onLimitExceeded]);

  const recordEvent = useCallback((eventType) => {
    if (!enabledRef.current) return;

    const now = Date.now();
    const isLeaving = eventType !== 'window_focus';

    if (isLeaving) {
      // Debounce: ignore duplicate leaving events for the same switch.
      if (now - lastLeaveRef.current < DEBOUNCE_MS) return;
      lastLeaveRef.current = now;
      hasLeftRef.current = true;
      countRef.current += 1;
    } else {
      // Ignore the focus event fired when the page first loads, and
      // debounce rapid focus events.
      if (!hasLeftRef.current) return;
      if (now - lastFocusRef.current < DEBOUNCE_MS) return;
      lastFocusRef.current = now;
    }

    const event = {
      eventType,
      timestamp: new Date(now).toISOString(),
    };
    eventsRef.current = [...eventsRef.current, event];
    setTabSwitchEvents(eventsRef.current);
    setTabSwitchCount(countRef.current);

    onTabSwitchRef.current?.(event, countRef.current, eventsRef.current);

    if (isLeaving && !submittedRef.current && countRef.current >= limitRef.current) {
      submittedRef.current = true;
      onLimitExceededRef.current?.(countRef.current);
    }
  }, []);

  const reset = useCallback(() => {
    countRef.current = 0;
    eventsRef.current = [];
    lastLeaveRef.current = 0;
    lastFocusRef.current = 0;
    hasLeftRef.current = false;
    submittedRef.current = false;
    setTabSwitchCount(0);
    setTabSwitchEvents([]);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const handleVisibilityChange = () => {
      if (document.hidden) recordEvent('tab_hidden');
    };
    const handleBlur = () => recordEvent('window_blur');
    const handleFocus = () => recordEvent('window_focus');

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [enabled, recordEvent]);

  return { tabSwitchCount, tabSwitchEvents, reset };
};

export default useTabSwitchDetection;
