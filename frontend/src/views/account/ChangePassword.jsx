import React from 'react';
import { Box, Button, Card, CardContent, CardHeader, Stack, Typography } from '@mui/material';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { IconKey, IconRefresh, IconShieldLock } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import CustomTextField from '../../components/forms/theme-elements/CustomTextField';
import { useUpdateUserMutation } from '../../slices/usersApiSlice';
import { setCredentials } from '../../slices/authSlice';

const passwordValidationSchema = yup.object({
  currentPassword: yup.string().required('Current password is required'),
  password: yup
    .string()
    .min(6, 'New password must be at least 6 characters')
    .required('New password is required'),
  confirmPassword: yup
    .string()
    .required('Please confirm your new password')
    .oneOf([yup.ref('password'), null], 'Passwords must match'),
});

const ChangePassword = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { userInfo } = useSelector((state) => state.auth);

  const [updateProfile, { isLoading }] = useUpdateUserMutation();

  const formik = useFormik({
    initialValues: {
      currentPassword: '',
      password: '',
      confirmPassword: '',
    },
    validationSchema: passwordValidationSchema,
    onSubmit: async (values) => {
      try {
        const res = await updateProfile({
          currentPassword: values.currentPassword,
          password: values.password,
        }).unwrap();
        // Keep the user logged in after a successful change.
        dispatch(setCredentials({ ...userInfo, ...res }));
        toast.success('Password changed successfully');
        formik.resetForm();
        navigate('/user/account');
      } catch (err) {
        toast.error(err?.data?.message || err.error || 'Failed to change password');
      }
    },
  });

  const { values, errors, touched, handleBlur, handleChange, handleSubmit } = formik;

  return (
    <PageContainer title="Change Password" description="Change your account password">
      <Box sx={{ mt: 2, maxWidth: 560 }}>
        <Typography variant="h3" fontWeight={700} mb={3}>
          Change Password
        </Typography>

        <Card>
          <CardHeader
            avatar={
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: 'primary.light',
                  color: 'primary.main',
                }}
              >
                <IconShieldLock width={24} />
              </Box>
            }
            title="Security"
            subheader="Choose a strong password you don't use on other sites"
          />
          <CardContent>
            <Stack spacing={3}>
              <Box>
                <Typography
                  variant="subtitle1"
                  fontWeight={600}
                  component="label"
                  htmlFor="currentPassword"
                  mb="5px"
                  display="block"
                >
                  Current Password
                </Typography>
                <CustomTextField
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  variant="outlined"
                  placeholder="Enter current password"
                  value={values.currentPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={touched.currentPassword && Boolean(errors.currentPassword)}
                  helperText={touched.currentPassword ? errors.currentPassword : ' '}
                  fullWidth
                />
              </Box>

              <Box>
                <Typography
                  variant="subtitle1"
                  fontWeight={600}
                  component="label"
                  htmlFor="password"
                  mb="5px"
                  display="block"
                >
                  New Password
                </Typography>
                <CustomTextField
                  id="password"
                  name="password"
                  type="password"
                  variant="outlined"
                  placeholder="Enter new password"
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={touched.password && Boolean(errors.password)}
                  helperText={touched.password ? errors.password : ' '}
                  fullWidth
                />
              </Box>

              <Box>
                <Typography
                  variant="subtitle1"
                  fontWeight={600}
                  component="label"
                  htmlFor="confirmPassword"
                  mb="5px"
                  display="block"
                >
                  Confirm New Password
                </Typography>
                <CustomTextField
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  variant="outlined"
                  placeholder="Re-enter new password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={touched.confirmPassword && Boolean(errors.confirmPassword)}
                  helperText={touched.confirmPassword ? errors.confirmPassword : ' '}
                  fullWidth
                />
              </Box>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="flex-end">
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<IconRefresh width={18} />}
                  onClick={() => formik.resetForm()}
                  disabled={isLoading}
                >
                  Reset
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<IconKey width={18} />}
                  onClick={handleSubmit}
                  disabled={isLoading}
                >
                  {isLoading ? 'Changing…' : 'Change Password'}
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </PageContainer>
  );
};

export default ChangePassword;
