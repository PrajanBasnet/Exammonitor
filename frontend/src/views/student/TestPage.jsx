import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, Grid, CircularProgress, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import BlankCard from 'src/components/shared/BlankCard';
import MultipleChoiceQuestion from './Components/MultipleChoiceQuestion';
import NumberOfQuestions from './Components/NumberOfQuestions';
import WebCam from './Components/WebCam';
import { useGetExamsQuery, useGetQuestionsQuery } from '../../slices/examApiSlice';
import { useGetProfileQuery } from 'src/slices/usersApiSlice';
import {
  useSaveCheatingLogMutation,
  useSaveTabSwitchEventMutation,
} from 'src/slices/cheatingLogApiSlice';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useCheatingLog } from 'src/context/CheatingLogContext';
import useTabSwitchDetection from 'src/hooks/useTabSwitchDetection';
import axiosInstance from '../../axios';
import swal from 'sweetalert';

// Configurable limit: the exam is auto-submitted after this many tab/window switches.
const TAB_SWITCH_LIMIT = 3;

const TestPage = () => {
  const { examId, testId } = useParams();
  const [examDurationInSeconds, setExamDurationInSeconds] = useState(0);
  const { data: userExamdata, isLoading: isExamsLoading } = useGetExamsQuery();
  // Enrolled face descriptor used to verify the person sitting the exam.
  const { data: profileData } = useGetProfileQuery();
  const { userInfo } = useSelector((state) => state.auth);
  const { cheatingLog, updateCheatingLog, resetCheatingLog } = useCheatingLog();
  const [saveCheatingLogMutation] = useSaveCheatingLogMutation();
  const [saveTabSwitchEventMutation] = useSaveTabSwitchEventMutation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);
  // Guards the MCQ result POST so it is only ever sent once per attempt.
  const answersSubmittedRef = useRef(false);
  const didResetLogRef = useRef(false);

  const [questions, setQuestions] = useState([]);
  const { data, isLoading } = useGetQuestionsQuery(examId);

  const storageKey = `proctor_answers_${testId}`;

  // Restore an in-progress attempt after a page refresh.
  const loadPersistedAttempt = () => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const persistedAttempt = useRef(loadPersistedAttempt()).current;

  const [answers, setAnswers] = useState(() => new Map(persistedAttempt?.answers || []));
  const [currentQuestion, setCurrentQuestion] = useState(
    () => persistedAttempt?.currentQuestion || 0,
  );

  // Persist answers/position so a refresh mid-exam does not lose progress.
  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ answers: Array.from(answers.entries()), currentQuestion }),
      );
    } catch {
      /* sessionStorage unavailable - progress will not survive a refresh */
    }
  }, [storageKey, answers, currentQuestion]);

  const clearPersistedAttempt = () => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (userExamdata) {
      const exam = userExamdata.find((exam) => exam.examId === examId);
      if (exam) {
        // exam.duration is stored in minutes and consumed as minutes.
        setExamDurationInSeconds(exam.duration);
      }
    }
  }, [userExamdata, examId]);

  useEffect(() => {
    if (data) {
      setQuestions(data);
    }
  }, [data]);

  // Start this attempt's proctoring log from zero on first mount so violation
  // counts from a previous exam do not leak into the new attempt.
  useEffect(() => {
    if (!didResetLogRef.current) {
      didResetLogRef.current = true;
      resetCheatingLog(examId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = useNavigate();

  const answeredSet = useMemo(() => new Set(answers.keys()), [answers]);

  const submitMcqAnswers = async () => {
    if (answersSubmittedRef.current) return true;
    // Set the guard before awaiting so duplicate in-flight requests are prevented.
    answersSubmittedRef.current = true;
    try {
      const answersObject = Object.fromEntries(answers);
      await axiosInstance.post(
        '/api/users/results',
        { examId, answers: answersObject },
        { withCredentials: true },
      );
      return true;
    } catch (error) {
      answersSubmittedRef.current = false; // allow a retry on failure
      console.error('Error saving answers:', error);
      toast.error(
        error?.response?.data?.message || 'Failed to save your answers. Please try again.',
      );
      return false;
    }
  };

  // Finish the MCQ phase: persist answers exactly once, then move to the
  // coding phase. Used by the Finish button, timer expiry and the last question.
  const handleFinishMcq = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const saved = await submitMcqAnswers();
      if (!saved) return;
      clearPersistedAttempt();
      navigate(`/exam/${examId}/codedetails`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Full exam submission triggered by the tab-switch auto-submit limit.
  const handleTestSubmission = async () => {
    if (isSubmitting) return;
    try {
      setIsSubmitting(true);

      // Make sure MCQ answers (if any) are persisted before finalizing.
      const saved = await submitMcqAnswers();
      if (!saved) return;

      const updatedLog = {
        ...cheatingLog,
        username: userInfo.name,
        email: userInfo.email,
        examId: examId,
        testId: testId,
        noFaceCount: parseInt(cheatingLog.noFaceCount) || 0,
        multipleFaceCount: parseInt(cheatingLog.multipleFaceCount) || 0,
        cellPhoneCount: parseInt(cheatingLog.cellPhoneCount) || 0,
        prohibitedObjectCount: parseInt(cheatingLog.prohibitedObjectCount) || 0,
        faceMismatchCount: parseInt(cheatingLog.faceMismatchCount) || 0,
        tabSwitchCount: parseInt(cheatingLog.tabSwitchCount) || 0,
        tabSwitchEvents: cheatingLog.tabSwitchEvents || [],
        tabSwitchLimit: TAB_SWITCH_LIMIT,
        autoSubmitted: autoSubmittedRef.current,
      };

      await saveCheatingLogMutation(updatedLog).unwrap();
      clearPersistedAttempt();
      toast.success('Test submitted successfully!');
      navigate('/Success');
    } catch (error) {
      console.error('Error saving cheating log:', error);
      toast.error(
        error?.data?.message || error?.message || 'Failed to save test logs. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAnswerSelect = (questionId, optionId) => {
    setAnswers((prev) => {
      const next = new Map(prev);
      next.set(questionId, optionId);
      return next;
    });
  };

  const handleNext = () => {
    setCurrentQuestion((prev) => Math.min(prev + 1, questions.length - 1));
  };

  const handleSelectQuestion = (index) => {
    setCurrentQuestion(index);
  };

  // Called on every recorded tab/window switch event.
  const handleTabSwitch = (event, count, events) => {
    // Keep the shared cheating log in sync so it is included at submission.
    updateCheatingLog({
      tabSwitchCount: count,
      tabSwitchEvents: events,
    });

    // Save each event incrementally to the backend.
    saveTabSwitchEventMutation({
      examId,
      testId,
      eventType: event.eventType,
      timestamp: event.timestamp,
    })
      .unwrap()
      .catch((error) => {
        console.error('Error saving tab switch event:', error);
      });

    // Warn the student on leaving events (not on return/focus).
    if (event.eventType !== 'window_focus' && count < TAB_SWITCH_LIMIT) {
      swal(
        'Tab / Window Switch Detected',
        `Do not switch tabs or windows during the exam.\n\nYou have switched ${count} time(s).\nSwitching ${TAB_SWITCH_LIMIT} times will automatically submit your exam.`,
        'warning',
      );
    }
  };

  // Called when tabSwitchCount reaches the configurable limit.
  const handleLimitExceeded = (count) => {
    autoSubmittedRef.current = true;
    swal({
      title: 'Exam Auto-Submitted',
      text: `You have switched tabs or windows ${count} times. The exam has been submitted automatically.`,
      icon: 'warning',
      buttons: true,
      dangerMode: true,
    }).then(() => {
      handleTestSubmission();
    });
  };

  // Start tab/window switch detection for this exam attempt.
  useTabSwitchDetection({
    examId,
    testId,
    limit: TAB_SWITCH_LIMIT,
    enabled: !isSubmitting,
    onTabSwitch: handleTabSwitch,
    onLimitExceeded: handleLimitExceeded,
  });

  if (isExamsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <PageContainer title="TestPage" description="This is TestPage">
      <Box pt="3rem">
        <Grid container spacing={3}>
          <Grid item xs={12} md={7} lg={7}>
            <BlankCard>
              <Box
                width="100%"
                minHeight="400px"
                boxShadow={3}
                display="flex"
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
              >
                {isLoading ? (
                  <CircularProgress />
                ) : data && data.length > 0 ? (
                  <MultipleChoiceQuestion
                    questions={data}
                    currentQuestion={currentQuestion}
                    answers={answers}
                    onSelect={handleAnswerSelect}
                    onNext={handleNext}
                    onComplete={handleFinishMcq}
                  />
                ) : (
                  <Typography>No questions available for this exam.</Typography>
                )}
              </Box>
            </BlankCard>
          </Grid>
          <Grid item xs={12} md={5} lg={5}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <BlankCard>
                  <Box
                    maxHeight="300px"
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'start',
                      justifyContent: 'center',
                      overflowY: 'auto',
                      height: '100%',
                    }}
                  >
                    <NumberOfQuestions
                      questionLength={questions.length}
                      questions={questions}
                      answeredSet={answeredSet}
                      currentQuestion={currentQuestion}
                      onSelectQuestion={handleSelectQuestion}
                      submitTest={handleFinishMcq}
                      examDurationInSeconds={examDurationInSeconds}
                    />
                  </Box>
                </BlankCard>
              </Grid>
              <Grid item xs={12}>
                <BlankCard>
                  <Box
                    width="300px"
                    maxHeight="180px"
                    boxShadow={3}
                    display="flex"
                    flexDirection="column"
                    alignItems="start"
                    justifyContent="center"
                  >
                    <WebCam
                      updateCheatingLog={updateCheatingLog}
                      enrolledDescriptor={profileData?.faceDescriptor}
                    />
                  </Box>
                </BlankCard>
              </Grid>
            </Grid>
          </Grid>
        </Grid>
      </Box>
    </PageContainer>
  );
};

export default TestPage;
