import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Card,
  CardContent,
  Grid,
  CircularProgress,
  Alert,
  Button,
  TextField,
  InputAdornment,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
} from '@mui/material';
import {
  Code,
  Visibility,
  VisibilityOff,
  Search,
  Download,
  Print,
  CheckCircle,
} from '@mui/icons-material';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from '../../../components/shared/DashboardCard';
import axiosInstance from '../../../axios';
import { toast } from 'react-toastify';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { docco } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const PASS_PERCENTAGE = 40;

const formatDate = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
};

const getPassFail = (percentage) => {
  const p = Number(percentage) || 0;
  return p >= PASS_PERCENTAGE ? { status: 'Pass', color: 'success' } : { status: 'Fail', color: 'error' };
};

const PDF_COLOR = [37, 99, 235];

const TeacherResultDashboard = () => {
  const [results, setResults] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExam, setSelectedExam] = useState('all');
  const [selectedResult, setSelectedResult] = useState(null);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [examsRes, resultsRes] = await Promise.all([
          axiosInstance.get('/api/users/exam', { withCredentials: true }),
          axiosInstance.get('/api/users/results/all', { withCredentials: true }),
        ]);
        setExams(examsRes.data);
        setResults(resultsRes.data.data || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to fetch data');
        toast.error('Failed to fetch data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredResults = results.filter((result) => {
    const matchesSearch =
      (result.userId?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (result.userId?.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesExam = selectedExam === 'all' || result.examId === selectedExam;
    return matchesSearch && matchesExam;
  });

  const handleToggleVisibility = async (resultId) => {
    try {
      await axiosInstance.put(
        `/api/users/results/${resultId}/toggle-visibility`,
        {},
        { withCredentials: true },
      );
      setResults((prev) =>
        prev.map((r) => (r._id === resultId ? { ...r, showToStudent: !r.showToStudent } : r)),
      );
      toast.success('Visibility updated successfully');
    } catch (err) {
      toast.error('Failed to update visibility');
    }
  };

  const handleViewCode = (result) => {
    setSelectedResult(result);
    setCodeDialogOpen(true);
  };

  // ---------- PDF generation ----------
  const generateResultPdf = (result) => {
    const doc = new jsPDF();
    const studentName = result.userId?.name || 'Unknown';
    const email = result.userId?.email || '—';
    const examName = result.examName || 'Unknown Exam';
    const totalMarks = result.totalPossibleMarks || 0;
    const obtainedMarks = result.obtainedMarks ?? result.totalMarks ?? 0;
    const percentage = Number(result.percentage || 0).toFixed(1);
    const passFail = getPassFail(result.percentage);

    // Header
    doc.setFillColor(...PDF_COLOR);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('ProctoAI-MERN', 14, 12);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text('Exam Result Report', 14, 20);
    doc.text(formatDate(new Date().toISOString()).split(',')[0], 196, 12, { align: 'right' });

    // Student / exam info
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Student:', 14, 42);
    doc.text('Email:', 14, 48);
    doc.text('Exam:', 14, 54);
    doc.setFont('helvetica', 'normal');
    doc.text(studentName, 40, 42);
    doc.text(email, 40, 48);
    doc.text(examName, 40, 54);

    // Metrics table
    autoTable(doc, {
      startY: 66,
      head: [['Metric', 'Details']],
      body: [
        ['Total Marks', `${totalMarks}`],
        ['Obtained Marks', `${obtainedMarks}`],
        ['Percentage', `${percentage}%`],
        ['Result', `${passFail.status}`],
        ['Submission Time', formatDate(result.createdAt)],
      ],
      theme: 'grid',
      headStyles: { fillColor: PDF_COLOR },
      styles: { fontSize: 11 },
      columnStyles: { 0: { fontStyle: 'bold' } },
    });

    // Signature footer
    const finalY = doc.lastAutoTable.finalY + 24;
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('This is a system-generated report from ProctoAI-MERN.', 14, finalY);
    doc.line(14, finalY + 8, 70, finalY + 8);
    doc.text('Authorized Signature', 14, finalY + 13);
    doc.text(`Generated on: ${formatDate(new Date().toISOString())}`, 14, finalY + 22);

    doc.save(`Result_${studentName.replace(/\s+/g, '_')}_${examName.replace(/\s+/g, '_')}.pdf`);
  };

  const generateAllResultsPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFillColor(...PDF_COLOR);
    doc.rect(0, 0, 297, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('ProctoAI-MERN - All Exam Results', 14, 10);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Exported on: ${formatDate(new Date().toISOString())}`, 283, 10, { align: 'right' });

    autoTable(doc, {
      startY: 30,
      head: [
        [
          'Student Name',
          'Email',
          'Exam Name',
          'Total Marks',
          'Obtained Marks',
          'Percentage',
          'Result',
          'Submission Time',
        ],
      ],
      body: filteredResults.map((result) => [
        result.userId?.name || '—',
        result.userId?.email || '—',
        result.examName || result.examId || '—',
        `${result.totalPossibleMarks || 0}`,
        `${result.obtainedMarks ?? result.totalMarks ?? 0}`,
        `${Number(result.percentage || 0).toFixed(1)}%`,
        getPassFail(result.percentage).status,
        formatDate(result.createdAt),
      ]),
      theme: 'striped',
      headStyles: { fillColor: PDF_COLOR },
      styles: { fontSize: 9 },
    });

    doc.save(`All_Results_${Date.now()}.pdf`);
  };

  // ---------- Print ----------
  const printResult = (result) => {
    const studentName = result.userId?.name || 'Unknown';
    const passFail = getPassFail(result.percentage);
    const printableHtml = `
      <html>
        <head><title>Result - ${studentName}</title></head>
        <body style="font-family: Arial, sans-serif; padding: 24px; color: #1e293b;">
          <div style="border-bottom: 4px solid #2563eb; padding-bottom: 12px; margin-bottom: 24px;">
            <h1 style="margin: 0; color: #2563eb;">ProctoAI-MERN</h1>
            <h3 style="margin: 4px 0 0; font-weight: normal;">Exam Result Report</h3>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0;"><strong>Student:</strong> ${studentName}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0;"><strong>Email:</strong> ${result.userId?.email || '—'}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0;"><strong>Exam:</strong> ${result.examName || 'Unknown Exam'}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0;"><strong>Submission Time:</strong> ${formatDate(result.createdAt)}</td>
            </tr>
          </table>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 24px;">
            <thead>
              <tr>
                <th style="border: 1px solid #cbd5e1; padding: 8px; background: #2563eb; color: #fff; text-align: left;">Metric</th>
                <th style="border: 1px solid #cbd5e1; padding: 8px; background: #2563eb; color: #fff; text-align: left;">Details</th>
              </tr>
            </thead>
            <tbody>
              <tr><td style="border: 1px solid #cbd5e1; padding: 8px;"><strong>Total Marks</strong></td><td style="border: 1px solid #cbd5e1; padding: 8px;">${result.totalPossibleMarks || 0}</td></tr>
              <tr><td style="border: 1px solid #cbd5e1; padding: 8px;"><strong>Obtained Marks</strong></td><td style="border: 1px solid #cbd5e1; padding: 8px;">${result.obtainedMarks ?? result.totalMarks ?? 0}</td></tr>
              <tr><td style="border: 1px solid #cbd5e1; padding: 8px;"><strong>Percentage</strong></td><td style="border: 1px solid #cbd5e1; padding: 8px;">${Number(result.percentage || 0).toFixed(1)}%</td></tr>
              <tr><td style="border: 1px solid #cbd5e1; padding: 8px;"><strong>Result</strong></td><td style="border: 1px solid #cbd5e1; padding: 8px;">${passFail.status}</td></tr>
            </tbody>
          </table>
          <div style="margin-top: 48px; font-size: 12px; color: #64748b;">
            This is a system-generated report from ProctoAI-MERN.
          </div>
        </body>
      </html>`;

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      toast.error('Please allow pop-ups to print results.');
      return;
    }
    printWindow.document.write(printableHtml);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  const passedCount = filteredResults.filter(
    (r) => getPassFail(r.percentage).status === 'Pass',
  ).length;
  const failedCount = filteredResults.length - passedCount;
  const avgPercentage =
    filteredResults.length > 0
      ? (
          filteredResults.reduce((acc, r) => acc + Number(r.percentage || 0), 0) /
          filteredResults.length
        ).toFixed(1)
      : '0.0';

  return (
    <PageContainer title="Results Dashboard" description="View, download and print exam results">
      <Grid container spacing={3}>
        {/* Summary Cards */}
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Total Students
              </Typography>
              <Typography variant="h3">{filteredResults.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Passed
              </Typography>
              <Typography variant="h3" color="success.main">
                {passedCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Failed
              </Typography>
              <Typography variant="h3" color="error.main">
                {failedCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Average Percentage
              </Typography>
              <Typography variant="h3" color="primary.main">
                {avgPercentage}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Results Table */}
        <Grid item xs={12}>
          <DashboardCard title="Exam Results">
            <Box mb={3} display="flex" justifyContent="space-between" flexWrap="wrap" gap={2}>
              <Box display="flex" gap={2} flexWrap="wrap">
                <FormControl sx={{ minWidth: 200 }}>
                  <InputLabel>Select Exam</InputLabel>
                  <Select
                    value={selectedExam}
                    onChange={(e) => setSelectedExam(e.target.value)}
                    label="Select Exam"
                  >
                    <MenuItem value="all">All Exams</MenuItem>
                    {exams.map((exam) => (
                      <MenuItem key={exam.examId} value={exam.examId}>
                        {exam.examName}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  label="Search Students"
                  variant="outlined"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ minWidth: 220 }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search />
                      </InputAdornment>
                    ),
                  }}
                />
              </Box>
              <Button
                variant="contained"
                startIcon={<Download />}
                onClick={generateAllResultsPdf}
                disabled={filteredResults.length === 0}
              >
                Download All PDF
              </Button>
            </Box>

            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Student Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Exam Name</TableCell>
                    <TableCell>Total Marks</TableCell>
                    <TableCell>Obtained Marks</TableCell>
                    <TableCell>Percentage</TableCell>
                    <TableCell>Pass/Fail</TableCell>
                    <TableCell>Submission Time</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredResults.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} align="center">
                        No results found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredResults.map((result) => {
                      const passFail = getPassFail(result.percentage);
                      return (
                        <TableRow key={result._id}>
                          <TableCell>{result.userId?.name || '—'}</TableCell>
                          <TableCell>{result.userId?.email || '—'}</TableCell>
                          <TableCell>{result.examName || result.examId || '—'}</TableCell>
                          <TableCell>{result.totalPossibleMarks || 0}</TableCell>
                          <TableCell>{result.obtainedMarks ?? result.totalMarks ?? 0}</TableCell>
                          <TableCell>
                            <Chip
                              label={`${Number(result.percentage || 0).toFixed(1)}%`}
                              color={Number(result.percentage || 0) >= PASS_PERCENTAGE ? 'success' : 'warning'}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            <Chip label={passFail.status} color={passFail.color} size="small" />
                          </TableCell>
                          <TableCell>{formatDate(result.createdAt)}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5}>
                              <Tooltip title="Download PDF">
                                <IconButton onClick={() => generateResultPdf(result)} color="primary">
                                  <Download />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Print">
                                <IconButton onClick={() => printResult(result)} color="secondary">
                                  <Print />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="View Code Submissions">
                                <IconButton
                                  onClick={() => handleViewCode(result)}
                                  disabled={!result.codingSubmissions?.length}
                                >
                                  <Code />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title={result.showToStudent ? 'Hide from student' : 'Publish to student'}>
                                <IconButton
                                  onClick={() => handleToggleVisibility(result._id)}
                                  color={result.showToStudent ? 'success' : 'default'}
                                >
                                  {result.showToStudent ? <Visibility /> : <VisibilityOff />}
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </DashboardCard>
        </Grid>
      </Grid>

      {/* Code View Dialog */}
      <Dialog
        open={codeDialogOpen}
        onClose={() => setCodeDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Student Code Submissions</DialogTitle>
        <DialogContent>
          {selectedResult?.codingSubmissions?.length ? (
            selectedResult.codingSubmissions.map((submission, index) => (
              <Box key={index} mb={3}>
                <Typography variant="h6" gutterBottom>
                  Question {index + 1}
                </Typography>
                <Typography variant="body2" color="textSecondary" gutterBottom>
                  Language: {submission.language}
                </Typography>
                <SyntaxHighlighter language={submission.language} style={docco}>
                  {submission.code}
                </SyntaxHighlighter>
                <Box mt={1}>
                  <Chip icon={<CheckCircle />} label="Success" color="success" />
                  {submission.executionTime && (
                    <Chip label={`Execution Time: ${submission.executionTime}ms`} sx={{ ml: 1 }} />
                  )}
                </Box>
              </Box>
            ))
          ) : (
            <Typography>No code submissions for this result.</Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCodeDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default TeacherResultDashboard;
