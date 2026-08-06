import React, { useCallback, useEffect, useState } from 'react';
import { Box, Grid, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import PageContainer from 'src/components/container/PageContainer';
import { useGetProfileQuery, useUpdateUserMutation } from '../../slices/usersApiSlice';
import { setCredentials } from '../../slices/authSlice';
import PersonalInfoCard from './components/PersonalInfoCard';
import ExamInfoCard from './components/ExamInfoCard';
import AccountSkeleton from './components/AccountSkeleton';
import { normalizeName, validateName } from './utils';

const MyAccount = () => {
  const dispatch = useDispatch();
  const { userInfo } = useSelector((state) => state.auth);

  const {
    data: profile,
    isLoading,
    isError,
  } = useGetProfileQuery();

  const [updateProfile, { isLoading: isSaving }] = useUpdateUserMutation();

  // Edit-mode state (only the full name is editable).
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  // Pre-fill the name field whenever the profile arrives or is refreshed.
  useEffect(() => {
    if (profile?.name) setName(profile.name);
  }, [profile?.name]);

  const startEditing = () => {
    setEditing(true);
    setName(profile?.name || '');
    setError('');
  };

  const cancelEditing = useCallback(() => {
    setEditing(false);
    setName(profile?.name || '');
    setError('');
  }, [profile?.name]);

  const handleNameChange = (e) => {
    const value = e.target.value;
    setName(value);
    // Re-validate live once an error has already been surfaced.
    if (error) setError(validateName(value));
  };

  const handleNameBlur = () => {
    setError(validateName(name));
  };

  const handleSave = async () => {
    const validationError = validateName(name);
    setError(validationError);
    if (validationError) return;

    try {
      const res = await updateProfile({ name: normalizeName(name) }).unwrap();
      // Keep the user logged in and the stored identity in sync.
      dispatch(setCredentials({ ...userInfo, ...res }));
      toast.success('Profile updated successfully');
      // The mutation invalidates the 'User' tag, so the displayed
      // profile data is automatically refreshed from the server.
      setEditing(false);
    } catch (err) {
      toast.error(err?.data?.message || err.error || 'Failed to update profile');
    }
  };

  if (isLoading) {
    return (
      <PageContainer title="My Account" description="My Account page">
        <AccountSkeleton />
      </PageContainer>
    );
  }

  if (isError || !profile) {
    return (
      <PageContainer title="My Account" description="My Account page">
        <Box sx={{ py: 6, textAlign: 'center' }}>
          <Typography variant="h6" color="text.secondary">
            Failed to load your profile. Please try again later.
          </Typography>
        </Box>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="My Account" description="My Account page">
      <Box sx={{ mt: 2 }}>
        <Typography variant="h3" fontWeight={700} mb={3}>
          My Account
        </Typography>

        <Grid container spacing={3}>
          <Grid item xs={12} lg={7}>
            <PersonalInfoCard
              profile={profile}
              editing={editing}
              name={name}
              error={error}
              isSaving={isSaving}
              onNameChange={handleNameChange}
              onNameBlur={handleNameBlur}
              onStartEdit={startEditing}
              onCancelEdit={cancelEditing}
              onSave={handleSave}
            />
          </Grid>
          <Grid item xs={12} lg={5}>
            <ExamInfoCard profile={profile} />
          </Grid>
        </Grid>
      </Box>
    </PageContainer>
  );
};

export default MyAccount;
