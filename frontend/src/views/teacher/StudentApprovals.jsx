import React from 'react';
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import Paper from '@mui/material/Paper';
import { toast } from 'react-toastify';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import {
  useGetPendingStudentsQuery,
  useApproveStudentMutation,
  useBlockStudentMutation,
} from 'src/slices/usersApiSlice';

const StudentApprovals = () => {
  const { data: students = [], isLoading, refetch } = useGetPendingStudentsQuery();
  const [approveStudent] = useApproveStudentMutation();
  const [blockStudent] = useBlockStudentMutation();

  const handleApprove = async (id) => {
    try {
      await approveStudent(id).unwrap();
      toast.success('Student approved.');
      refetch();
    } catch (error) {
      toast.error(error?.data?.message || 'Failed to approve student.');
    }
  };

  const handleBlock = async (id) => {
    try {
      await blockStudent(id).unwrap();
      toast.success('Student blocked.');
      refetch();
    } catch (error) {
      toast.error(error?.data?.message || 'Failed to block student.');
    }
  };

  return (
    <PageContainer title="Student Approvals" description="Approve pending student accounts">
      <DashboardCard title="Student Approvals">
        {isLoading ? (
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress />
          </Box>
        ) : students.length === 0 ? (
          <Typography>No students awaiting approval.</Typography>
        ) : (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Enrolled Face</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Student ID</TableCell>
                  <TableCell>Registered</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student._id}>
                    <TableCell>
                      {student.facePhotoUrl ? (
                        <Tooltip title="Enrolled selfie">
                          <Avatar
                            src={student.facePhotoUrl}
                            variant="rounded"
                            sx={{ width: 48, height: 48 }}
                          />
                        </Tooltip>
                      ) : (
                        <Typography variant="caption" color="textSecondary">
                          No face
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{student.name}</TableCell>
                    <TableCell>{student.email}</TableCell>
                    <TableCell>{student.studentId}</TableCell>
                    <TableCell>{new Date(student.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Box display="flex" gap={1}>
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          onClick={() => handleApprove(student._id)}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          onClick={() => handleBlock(student._id)}
                        >
                          Block
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DashboardCard>
    </PageContainer>
  );
};

export default StudentApprovals;
