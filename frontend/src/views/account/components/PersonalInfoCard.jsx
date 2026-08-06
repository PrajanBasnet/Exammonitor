import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import PropTypes from 'prop-types';
import { IconCheck, IconPencil, IconX } from '@tabler/icons-react';
import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';
import InfoRow from './InfoRow';
import { formatDate, formatRole, getInitials } from '../utils';

// Displays personal details and allows editing the full name only.
const PersonalInfoCard = ({
  profile,
  editing,
  name,
  error,
  isSaving,
  onNameChange,
  onNameBlur,
  onStartEdit,
  onCancelEdit,
  onSave,
}) => {
  const { name: fullName, email, studentId, role, createdAt, profilePic } = profile;

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title="Personal Information"
        subheader="Your basic profile details"
        action={
          !editing && (
            <Button
              variant="outlined"
              color="primary"
              startIcon={<IconPencil width={18} />}
              onClick={onStartEdit}
            >
              Edit Profile
            </Button>
          )
        }
        sx={{ '& .MuiCardHeader-action': { alignSelf: 'center' } }}
      />
      <CardContent>
        {/* Profile picture + quick identity summary */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={3}
          alignItems="center"
          mb={3}
        >
          <Avatar
            src={profilePic || undefined}
            alt={fullName}
            sx={{
              width: 96,
              height: 96,
              fontSize: 34,
              bgcolor: 'primary.main',
            }}
          >
            {getInitials(fullName)}
          </Avatar>
          <Box textAlign={{ xs: 'center', sm: 'left' }}>
            <Typography variant="h5" fontWeight={600}>
              {fullName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {email}
            </Typography>
          </Box>
        </Stack>

        <Divider sx={{ mb: 3 }} />

        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            {editing ? (
              <Box>
                <Typography variant="subtitle2" color="text.secondary" fontWeight={600} mb="5px">
                  Full Name
                </Typography>
                <CustomTextField
                  id="name"
                  name="name"
                  placeholder="Enter your full name"
                  variant="outlined"
                  size="small"
                  value={name}
                  onChange={onNameChange}
                  onBlur={onNameBlur}
                  error={Boolean(error)}
                  helperText={error || ' '}
                  fullWidth
                />
              </Box>
            ) : (
              <InfoRow label="Full Name" value={fullName} />
            )}
          </Grid>

          {/* Read-only fields (email / studentId / role cannot be edited) */}
          <Grid item xs={12} sm={6}>
            <InfoRow label="Email Address" value={email} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Student ID" value={studentId} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Role" value={formatRole(role)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <InfoRow label="Account Created" value={formatDate(createdAt)} />
          </Grid>
        </Grid>

        {/* Edit mode action buttons */}
        {editing && (
          <Stack direction="row" spacing={2} justifyContent="flex-end" mt={4}>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<IconX width={18} />}
              onClick={onCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<IconCheck width={18} />}
              onClick={onSave}
              disabled={isSaving || Boolean(error) || !name.trim()}
            >
              {isSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
};

PersonalInfoCard.propTypes = {
  profile: PropTypes.object.isRequired,
  editing: PropTypes.bool.isRequired,
  name: PropTypes.string,
  error: PropTypes.string,
  isSaving: PropTypes.bool,
  onNameChange: PropTypes.func.isRequired,
  onNameBlur: PropTypes.func.isRequired,
  onStartEdit: PropTypes.func.isRequired,
  onCancelEdit: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};

export default PersonalInfoCard;
