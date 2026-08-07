import React, { useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  TextField,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  Grid,
  Card,
  CardMedia,
  CardContent,
  IconButton,
  Tooltip,
  Chip,
  InputAdornment,
  Stack,
  Divider,
  Alert,
} from '@mui/material';
import { useGetExamsQuery } from 'src/slices/examApiSlice';
import { useGetCheatingLogsQuery } from 'src/slices/cheatingLogApiSlice';
import CloseIcon from '@mui/icons-material/Close';
import ImageIcon from '@mui/icons-material/Image';
import WarningIcon from '@mui/icons-material/Warning';
import SearchIcon from '@mui/icons-material/Search';
import GroupsIcon from '@mui/icons-material/Groups';
import ReportIcon from '@mui/icons-material/Report';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import CollectionsIcon from '@mui/icons-material/Collections';

const violationFields = [
  { key: 'noFaceCount', label: 'No Face' },
  { key: 'multipleFaceCount', label: 'Multiple Face' },
  { key: 'cellPhoneCount', label: 'Cell Phone' },
  { key: 'prohibitedObjectCount', label: 'Prohibited Object' },
  { key: 'faceMismatchCount', label: 'Face Match' },
  { key: 'tabSwitchCount', label: 'Tab Switch' },
];

const getRiskLevel = (log) => {
  const total = violationFields.reduce((sum, f) => sum + (log[f.key] || 0), 0);
  if (total > 5) return { label: 'High', color: 'error' };
  if (total > 2) return { label: 'Moderate', color: 'warning' };
  return { label: 'Low', color: 'success' };
};

const getViolationColor = (count) => {
  if (count > 5) return 'error';
  if (count > 2) return 'warning';
  return 'success';
};

const getViolationIcon = (count) => {
  if (count > 5) return <WarningIcon color="error" />;
  if (count > 2) return <WarningIcon color="warning" />;
  return null;
};

function StatCard({ icon, label, value, color }) {
  return (
    <Paper
      elevation={0}
      variant="outlined"
      sx={{
        p: 2,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        borderRadius: 2,
        height: '100%',
      }}
    >
      <Box
        sx={{
          width: 48,
          height: 48,
          borderRadius: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: `${color}.light`,
          color: `${color}.main`,
        }}
      >
        {icon}
      </Box>
      <Box>
        <Typography variant="h4" fontWeight={700} lineHeight={1}>
          {value}
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

export default function CheatingTable() {
  const [filter, setFilter] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [cheatingLogs, setCheatingLogs] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);

  const { data: examsData, isLoading: examsLoading, error: examsError } = useGetExamsQuery();
  const {
    data: cheatingLogsData,
    isLoading: logsLoading,
    error: logsError,
  } = useGetCheatingLogsQuery(selectedExamId, {
    skip: !selectedExamId,
  });

  useEffect(() => {
    if (examsData && examsData.length > 0) {
      const firstExam = examsData[0];
      setSelectedExamId(firstExam.examId);
    }
  }, [examsData]);

  useEffect(() => {
    if (cheatingLogsData) {
      setCheatingLogs(Array.isArray(cheatingLogsData) ? cheatingLogsData : []);
    }
  }, [cheatingLogsData]);

  const selectedExam = examsData?.find((e) => e.examId === selectedExamId);

  const filteredUsers = cheatingLogs.filter(
    (log) =>
      log.username?.toLowerCase().includes(filter.toLowerCase()) ||
      log.email?.toLowerCase().includes(filter.toLowerCase()),
  );

  const summary = cheatingLogs.reduce(
    (acc, log) => {
      violationFields.forEach((f) => {
        acc[f.key] += log[f.key] || 0;
      });
      acc.screenshots += log.screenshots?.length || 0;
      return acc;
    },
    {
      noFaceCount: 0,
      multipleFaceCount: 0,
      cellPhoneCount: 0,
      prohibitedObjectCount: 0,
      faceMismatchCount: 0,
      tabSwitchCount: 0,
      screenshots: 0,
    },
  );

  const totalViolations = violationFields.reduce((sum, f) => sum + summary[f.key], 0);
  const highRiskCount = cheatingLogs.filter((log) => getRiskLevel(log).label === 'High').length;

  const handleViewScreenshots = (log) => {
    setSelectedLog(log);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setSelectedLog(null);
  };

  if (examsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  if (examsError) {
    return (
      <Box p={2}>
        <Typography color="error">
          Error loading exams: {examsError.data?.message || examsError.error || 'Unknown error'}
        </Typography>
      </Box>
    );
  }

  if (!examsData || examsData.length === 0) {
    return (
      <Box p={2}>
        <Typography>No exams available. Please create an exam first.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<GroupsIcon fontSize="large" />}
            label="Students Flagged"
            value={cheatingLogs.length}
            color="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<WarningIcon fontSize="large" />}
            label="Total Violations"
            value={totalViolations}
            color="error"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<ReportIcon fontSize="large" />}
            label="High-Risk Students"
            value={highRiskCount}
            color="error"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            icon={<CollectionsIcon fontSize="large" />}
            label="Screenshots Captured"
            value={summary.screenshots}
            color="info"
          />
        </Grid>
      </Grid>

      <Paper elevation={0} variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={5}>
            <FormControl fullWidth variant="outlined">
              <InputLabel id="exam-select-label">Select Exam</InputLabel>
              <Select
                labelId="exam-select-label"
                label="Select Exam"
                value={selectedExamId || ''}
                onChange={(e) => setSelectedExamId(e.target.value)}
              >
                {examsData.map((exam) => (
                  <MenuItem key={exam.examId} value={exam.examId}>
                    {exam.examName || 'Unnamed Exam'}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={7}>
            <TextField
              label="Filter by Name or Email"
              variant="outlined"
              fullWidth
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
        </Grid>
        <Stack direction="row" spacing={1} alignItems="center" mt={2} flexWrap="wrap" useFlexGap>
          <Chip
            size="small"
            label={`Exam: ${selectedExam?.examName || selectedExamId}`}
            color="primary"
            variant="outlined"
          />
          <Chip
            size="small"
            label={`${filteredUsers.length} of ${cheatingLogs.length} students shown`}
            color={filter ? 'secondary' : 'default'}
            variant="outlined"
          />
        </Stack>
      </Paper>

      {logsLoading ? (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
          <CircularProgress />
        </Box>
      ) : logsError ? (
        <Alert severity="error">
          Error loading logs: {logsError.data?.message || logsError.error || 'Unknown error'}
        </Alert>
      ) : filteredUsers.length === 0 ? (
        <Paper elevation={0} variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 2 }}>
          <EventBusyIcon color="disabled" sx={{ fontSize: 64, mb: 1 }} />
          <Typography variant="h6" color="textSecondary">
            No cheating logs found
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {cheatingLogs.length === 0
              ? 'No violations were recorded for this exam yet.'
              : 'No students match your search filter.'}
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} elevation={0} variant="outlined" sx={{ borderRadius: 2 }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'primary.main' }}>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Sno</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Name</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Email</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Risk Level</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>No Face</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Multiple Face</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Cell Phone</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Prohibited Object</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Face Match</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Tab Switch</TableCell>
                <TableCell sx={{ color: 'primary.contrastText', fontWeight: 700 }}>Screenshots</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredUsers.map((log, index) => {
                const risk = getRiskLevel(log);
                return (
                  <TableRow
                    key={index}
                    hover
                    sx={{
                      '&:nth-of-type(even)': { bgcolor: 'action.hover' },
                    }}
                  >
                    <TableCell>{index + 1}</TableCell>
                    <TableCell>{log.username}</TableCell>
                    <TableCell>{log.email}</TableCell>
                    <TableCell>
                      <Chip
                        label={risk.label}
                        color={risk.color}
                        size="small"
                        variant={risk.label === 'High' ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getViolationIcon(log.noFaceCount)}
                        label={log.noFaceCount || 0}
                        color={getViolationColor(log.noFaceCount)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getViolationIcon(log.multipleFaceCount)}
                        label={log.multipleFaceCount || 0}
                        color={getViolationColor(log.multipleFaceCount)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getViolationIcon(log.cellPhoneCount)}
                        label={log.cellPhoneCount || 0}
                        color={getViolationColor(log.cellPhoneCount)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getViolationIcon(log.prohibitedObjectCount)}
                        label={log.prohibitedObjectCount || 0}
                        color={getViolationColor(log.prohibitedObjectCount)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getViolationIcon(log.faceMismatchCount)}
                        label={log.faceMismatchCount || 0}
                        color={getViolationColor(log.faceMismatchCount)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        icon={getViolationIcon(log.tabSwitchCount)}
                        label={`${log.tabSwitchCount || 0}${log.autoSubmitted ? ' (Auto-Submitted)' : ''}`}
                        color={getViolationColor(log.tabSwitchCount)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Tooltip title="View Screenshots">
                        <IconButton
                          onClick={() => handleViewScreenshots(log)}
                          disabled={!log.screenshots?.length}
                        >
                          <ImageIcon color={log.screenshots?.length ? 'primary' : 'disabled'} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Divider sx={{ my: 2 }} />

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Screenshots - {selectedLog?.username}</Typography>
            <IconButton onClick={handleCloseDialog}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedLog?.screenshots?.length ? (
            <Grid container spacing={2}>
              {selectedLog.screenshots.map((screenshot, index) => (
                <Grid item xs={12} sm={6} md={4} key={index}>
                  <Card>
                    <CardMedia
                      component="img"
                      height="200"
                      image={screenshot.url}
                      alt={`Violation - ${screenshot.type}`}
                      sx={{ objectFit: 'cover' }}
                    />
                    <CardContent>
                      <Typography variant="subtitle2" color="text.secondary">
                        Type: {screenshot.type}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Detected: {new Date(screenshot.detectedAt).toLocaleString()}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            <Typography color="textSecondary">No screenshots available.</Typography>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
