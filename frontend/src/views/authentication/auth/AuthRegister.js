import React from 'react';
import { Box, Typography, Button, Select, MenuItem } from '@mui/material';

import CustomTextField from '../../../components/forms/theme-elements/CustomTextField';
import { Stack } from '@mui/system';
import SelfieEnrollment from '../SelfieEnrollment';

const AuthRegister = ({ formik, title, subtitle, subtext, faceEnrollment, onEnrollmentChange }) => {
  const { values, errors, touched, handleBlur, handleChange, handleSubmit } = formik;
  return (
    <>
      {title ? (
        <Typography fontWeight="700" variant="h2" mb={1}>
          {title}
        </Typography>
      ) : null}

      {subtext}

      <Box component="form">
        <Stack mb={1}>
          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="name"
            mb="5px"
          >
            Name
          </Typography>
          <CustomTextField
            id="name"
            name="name"
            placeholder="Enter Your Name "
            variant="outlined"
            value={values.name}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.name && errors.name ? true : false}
            helperText={touched.name && errors.name ? errors.name : null}
            // onChange={onNameChange} // Call the callback function on change
            fullWidth
            required
            //   size="small"
          />

          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="email"
            mb="5px"
            mt="10px"
          >
            Email Address
          </Typography>
          <CustomTextField
            id="email"
            name="email"
            variant="outlined"
            placeholder="Enter Your Email"
            value={values.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.email && errors.email ? true : false}
            helperText={touched.email && errors.email ? errors.email : null}
            required
            fullWidth
            // onChange={onEmailChange} // Call the callback function on change
            //   size="small"
          />

          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="password"
            mb="5px"
            mt="10px"
          >
            Password
          </Typography>
          <CustomTextField
            id="password"
            name="password"
            type="password"
            variant="outlined"
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.password && errors.password ? true : false}
            helperText={touched.password && errors.password ? errors.password : null}
            required
            fullWidth
            // onChange={onPasswordChange} // Call the callback function on change
            //   size="small"
          />
          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="confirm_password"
            mb="5px"
            mt="10px"
          >
            Confirm Password
          </Typography>
          <CustomTextField
            id="confirm_password"
            name="confirm_password"
            type="password"
            autoComplete="false"
            variant="outlined"
            value={values.confirm_password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={touched.confirm_password && errors.confirm_password ? true : false}
            helperText={
              touched.confirm_password && errors.confirm_password ? errors.confirm_password : null
            }
            fullWidth
            required
            // onChange={onConfirmPasswordChange} // Call the callback function on change
            //   size="small"
          />
          <Typography
            variant="subtitle1"
            fontWeight={600}
            component="label"
            htmlFor="role"
            mb="5px"
            mt="10px"
          >
            Role
          </Typography>
          <Select
            id="role"
            name="role"
            required
            displayEmpty
            value={values.role}
            onChange={handleChange}
            onBlur={handleBlur}
            error={!!(touched.role && errors.role)}
          >
            <MenuItem value="student">Student</MenuItem>
            <MenuItem value="teacher">Teacher</MenuItem>
          </Select>
          {values.role === 'student' && (
            <>
              <Typography
                variant="subtitle1"
                fontWeight={600}
                component="label"
                htmlFor="studentId"
                mb="5px"
                mt="10px"
              >
                Student ID
              </Typography>
              <CustomTextField
                id="studentId"
                name="studentId"
                variant="outlined"
                placeholder="Enter Your Student ID"
                value={values.studentId}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.studentId && errors.studentId ? true : false}
                helperText={touched.studentId && errors.studentId ? errors.studentId : null}
                required
                fullWidth
              />
              <Typography variant="caption" color="textSecondary">
                Your account will be pending teacher approval before you can log in.
              </Typography>
              <SelfieEnrollment value={faceEnrollment} onChange={onEnrollmentChange} />
            </>
          )}
          {values.role === 'teacher' && (
            <>
              <Typography
                variant="subtitle1"
                fontWeight={600}
                component="label"
                htmlFor="teacherCode"
                mb="5px"
                mt="10px"
              >
                Teacher Signup Code
              </Typography>
              <CustomTextField
                id="teacherCode"
                name="teacherCode"
                type="password"
                variant="outlined"
                placeholder="Enter the teacher signup code"
                value={values.teacherCode}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.teacherCode && errors.teacherCode ? true : false}
                helperText={touched.teacherCode && errors.teacherCode ? errors.teacherCode : null}
                required
                fullWidth
              />
              <Typography variant="caption" color="textSecondary">
                Ask your administrator for the teacher signup code.
              </Typography>
            </>
          )}
        </Stack>
        <Button
          // size="small"
          color="primary"
          variant="contained"
          size="large"
          fullWidth
          // component={Link}
          // to="/auth/login"
          onClick={handleSubmit}
          // onClick={onSubmit} // Call the callback function on button click
        >
          Sign Up
        </Button>
      </Box>
      {subtitle}
    </>
  );
};
export default AuthRegister;
