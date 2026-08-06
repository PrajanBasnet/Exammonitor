import React, { useState, useEffect, useRef } from 'react';
import Grid from '@mui/material/Grid';
import Avatar from '@mui/material/Avatar';
import { Box, Button, Stack, Typography } from '@mui/material';
import { toast } from 'react-toastify';

const NumberOfQuestions = ({
  questionLength,
  submitTest,
  examDurationInSeconds,
  currentQuestion = 0,
  questions = [],
  answeredSet = new Set(),
  onSelectQuestion,
}) => {
  const totalQuestions = questionLength;
  const questionNumbers = Array.from({ length: totalQuestions }, (_, index) => index + 1);

  const [timeLeft, setTimeLeft] = useState(examDurationInSeconds * 60);

  // Keep the latest submitTest in a ref so the long-lived countdown interval
  // never calls a stale closure (which would submit outdated answers).
  const submitTestRef = useRef(submitTest);
  useEffect(() => {
    submitTestRef.current = submitTest;
  }, [submitTest]);

  const timeUpHandledRef = useRef(false);

  // Create an array of rows, each containing up to 4 question numbers
  const rows = [];
  for (let i = 0; i < questionNumbers.length; i += 5) {
    rows.push(questionNumbers.slice(i, i + 5));
  }

  useEffect(() => {
    // Reset timer when exam duration changes
    setTimeLeft(examDurationInSeconds * 60);
    timeUpHandledRef.current = false;
  }, [examDurationInSeconds]);

  const handleTimeUp = () => {
    toast.warning('Time is up! Submitting your test...');
    submitTestRef.current();
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prevTime) => {
        if (prevTime <= 1 && !timeUpHandledRef.current) {
          timeUpHandledRef.current = true;
          clearInterval(timer);
          handleTimeUp();
          return 0;
        }
        return prevTime > 0 ? prevTime - 1 : 0;
      });
    }, 1000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuestionButtonClick = (index) => {
    onSelectQuestion?.(index);
  };

  // Format time for display (MM:SS)
  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <>
      <Box position="sticky" top="0" zIndex={1} bgcolor="white" paddingY="10px" width="100%" px={3}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="h6">
            Questions: {currentQuestion + 1}/{totalQuestions}
          </Typography>
          <Typography variant="h6">Time Left: {formatTime(timeLeft)}</Typography>
          <Button variant="contained" onClick={submitTest} color="error">
            Finish Test
          </Button>
        </Stack>
      </Box>

      <Box p={3} mt={5} maxHeight="270px">
        <Grid container spacing={1}>
          {rows.map((row, rowIndex) => (
            <Grid key={rowIndex} item xs={12}>
              <Stack direction="row" alignItems="center" justifyContent="start">
                {row.map((questionNumber) => {
                  const index = questionNumber - 1;
                  const isCurrent = index === currentQuestion;
                  const isAnswered = answeredSet.has(questions[index]?._id);

                  return (
                    <Avatar
                      key={questionNumber}
                      variant="rounded"
                      style={{
                        width: '40px',
                        height: '40px',
                        fontSize: '20px',
                        cursor: 'pointer',
                        margin: '3px',
                        background: isCurrent ? '#1976d2' : isAnswered ? '#2e7d32' : '#ccc',
                        color: isCurrent || isAnswered ? '#fff' : '#000',
                      }}
                      onClick={() => handleQuestionButtonClick(index)}
                    >
                      {questionNumber}
                    </Avatar>
                  );
                })}
              </Stack>
            </Grid>
          ))}
        </Grid>
      </Box>
    </>
  );
};

export default NumberOfQuestions;
