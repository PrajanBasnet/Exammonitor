import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Grid,
  Typography,
} from '@mui/material';
import PropTypes from 'prop-types';
import { IconCheck, IconClock, IconClipboardList, IconShieldCheck } from '@tabler/icons-react';
import InfoRow from './InfoRow';
import { formatDate } from '../utils';

// Small stat tile with an icon, label and value.
const StatTile = ({ icon, label, value, color }) => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 2,
      p: 2,
      borderRadius: 2,
      bgcolor: `${color}.light`,
      height: '100%',
    }}
  >
    <Box
      sx={{
        width: 44,
        height: 44,
        borderRadius: '12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: `${color}.main`,
        color: '#fff',
        flexShrink: 0,
      }}
    >
      {icon}
    </Box>
    <Box>
      <Typography variant="h4" fontWeight={700} lineHeight={1.2}>
        {value}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Box>
  </Box>
);

// Exam activity overview: attempts, completions, last login and status.
const ExamInfoCard = ({ profile }) => {
  const { status, lastLogin, stats } = profile;
  const totalAttempted = stats?.totalExamsAttempted ?? 0;
  const examsCompleted = stats?.examsCompleted ?? 0;
  const isActive = status === 'active';

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Exam Information" subheader="Your exam activity overview" />
      <CardContent>
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            <StatTile
              icon={<IconClipboardList width={22} />}
              label="Exams Attempted"
              value={totalAttempted}
              color="primary"
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <StatTile
              icon={<IconCheck width={22} />}
              label="Exams Completed"
              value={examsCompleted}
              color="success"
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Last Login" value={formatDate(lastLogin)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Box>
              <Typography variant="subtitle2" color="text.secondary" fontWeight={600} gutterBottom>
                Account Status
              </Typography>
              <Chip
                icon={<IconShieldCheck width={16} />}
                label={isActive ? 'Active' : 'Blocked'}
                color={isActive ? 'success' : 'error'}
                variant="outlined"
              />
            </Box>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
};

ExamInfoCard.propTypes = {
  profile: PropTypes.object.isRequired,
};

export default ExamInfoCard;
