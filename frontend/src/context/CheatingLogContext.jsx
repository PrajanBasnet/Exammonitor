import React, { createContext, useContext, useState, useEffect } from 'react';
import { useSelector } from 'react-redux';

const CheatingLogContext = createContext();

export const CheatingLogProvider = ({ children }) => {
  const { userInfo } = useSelector((state) => state.auth);
  const [cheatingLog, setCheatingLog] = useState({
    noFaceCount: 0,
    multipleFaceCount: 0,
    cellPhoneCount: 0,
    prohibitedObjectCount: 0,
    faceMismatchCount: 0,
    tabSwitchCount: 0,
    tabSwitchEvents: [],
    examId: '',
    username: userInfo?.name || '',
    email: userInfo?.email || '',
  });

  useEffect(() => {
    if (userInfo) {
      setCheatingLog((prev) => ({
        ...prev,
        username: userInfo.name,
        email: userInfo.email,
      }));
    }
  }, [userInfo]);

  const updateCheatingLog = (updater) => {
    setCheatingLog((prev) => {
      // Accept either a partial log object or a functional updater so that
      // callers (e.g. the webcam detector) can increment from the latest value
      // and never clobber concurrent updates from a stale closure.
      const newLog = typeof updater === 'function' ? updater(prev) : updater;

      // Ensure all count fields are numbers and have default values, and that
      // screenshots/tab events accumulate instead of being dropped.
      const updatedLog = {
        ...prev,
        ...newLog,
        noFaceCount: Number(newLog.noFaceCount ?? prev.noFaceCount ?? 0),
        multipleFaceCount: Number(newLog.multipleFaceCount ?? prev.multipleFaceCount ?? 0),
        cellPhoneCount: Number(newLog.cellPhoneCount ?? prev.cellPhoneCount ?? 0),
        prohibitedObjectCount: Number(
          newLog.prohibitedObjectCount ?? prev.prohibitedObjectCount ?? 0,
        ),
        faceMismatchCount: Number(newLog.faceMismatchCount ?? prev.faceMismatchCount ?? 0),
        tabSwitchCount: Number(newLog.tabSwitchCount ?? prev.tabSwitchCount ?? 0),
        tabSwitchEvents: newLog.tabSwitchEvents ?? prev.tabSwitchEvents ?? [],
        screenshots: newLog.screenshots ?? prev.screenshots ?? [],
      };
      console.log('Updated cheating log:', updatedLog); // Debug log
      return updatedLog;
    });
  };

  const resetCheatingLog = (examId) => {
    const resetLog = {
      noFaceCount: 0,
      multipleFaceCount: 0,
      cellPhoneCount: 0,
      prohibitedObjectCount: 0,
      faceMismatchCount: 0,
      tabSwitchCount: 0,
      tabSwitchEvents: [],
      screenshots: [],
      examId: examId,
      username: userInfo?.name || '',
      email: userInfo?.email || '',
    };
    console.log('Reset cheating log:', resetLog); // Debug log
    setCheatingLog(resetLog);
  };

  return (
    <CheatingLogContext.Provider value={{ cheatingLog, updateCheatingLog, resetCheatingLog }}>
      {children}
    </CheatingLogContext.Provider>
  );
};

export const useCheatingLog = () => {
  const context = useContext(CheatingLogContext);
  if (!context) {
    throw new Error('useCheatingLog must be used within a CheatingLogProvider');
  }
  return context;
};
