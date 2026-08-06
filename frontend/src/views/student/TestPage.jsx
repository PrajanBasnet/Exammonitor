import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box, Grid, CircularProgress, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import BlankCard from 'src/components/shared/BlankCard';
import MultipleChoiceQuestion from './Components/MultipleChoiceQuestion';
import NumberOfQuestions from './Components/NumberOfQuestions';
import WebCam from './Components/WebCam';
import { useGetExamsQuery, useGetQuestionsQuery } from '../../slices/examApiSlice';
import {
  useSaveCheatingLogMutation,
  useSaveTabSwitchEventMutation,
} from 'src/slices/cheatingLogApiSlice';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { useCheatingLog } from 'src/context/CheatingLogContext';
import useTabSwitchDetection from 'src/hooks/useTabSwitchDetection';
import swal from 'sweetalert';

// Configurable limit: the exam is auto-submitted after this many tab/window switches.
const TAB_SWITCH_LIMIT = 3;

const TestPage = () => {
  const { examId, testId } = useParams();
  const [selectedExam, setSelectedExam] = useState(null);
  const [examDurationInSeconds, setExamDurationInSeconds] = useState(0);
  const { data: userExamdata, isLoading: isExamsLoading } = useGetExamsQuery();
  const { userInfo } = useSelector((state) => state.auth);
  const { cheatingLog, updateCheatingLog, resetCheatingLog } = useCheatingLog();
  const [saveCheatingLogMutation] = useSaveCheatingLogMutation();
  const [saveTabSwitchEventMutation] = useSaveTabSwitchEventMutation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMcqCompleted, setIsMcqCompleted] = useState(false);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (userExamdata) {
      const exam = userExamdata.find((exam) => exam.examId === examId);
      if (exam) {
        setSelectedExam(exam);
        // Convert duration from minutes to seconds
        setExamDurationInSeconds(exam.duration);
        console.log('Exam duration (minutes):', exam.duration);
      }
    }
  }, [userExamdata, examId]);

  const [questions, setQuestions] = useState([]);
  const { data, isLoading } = useGetQuestionsQuery(examId);
  const [score, setScore] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (data) {
      setQuestions(data);
    }
  }, [data]);

  const handleMcqCompletion = () => {
    setIsMcqCompleted(true);
    // Reset cheating log for coding exam
    resetCheatingLog(examId);
    navigate(`/exam/${examId}/codedetails`);
  };

  const handleTestSubmission = async () => {
    if (isSubmitting) return; // Prevent multiple submissions

    try {
      setIsSubmitting(true);

      // Make sure we have the latest user info in the log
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
        tabSwitchCount: parseInt(cheatingLog.tabSwitchCount) || 0,
        tabSwitchEvents: cheatingLog.tabSwitchEvents || [],
        tabSwitchLimit: TAB_SWITCH_LIMIT,
        autoSubmitted: autoSubmittedRef.current,
      };

      console.log('Submitting cheating log:', updatedLog);

      // Save the cheating log
      const result = await saveCheatingLogMutation(updatedLog).unwrap();
      console.log('Cheating log saved:', result);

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

  const saveUserTestScore = () => {
    setScore(score + 1);
  };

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
                    submitTest={isMcqCompleted ? handleTestSubmission : handleMcqCompletion}
                    questions={data}
                    saveUserTestScore={saveUserTestScore}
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
                      submitTest={isMcqCompleted ? handleTestSubmission : handleMcqCompletion}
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
                    <WebCam cheatingLog={cheatingLog} updateCheatingLog={updateCheatingLog} />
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
