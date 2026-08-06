import React from 'react';
import { Box, Card, CardContent, CardHeader, Grid, Skeleton, Stack } from '@mui/material';

// Skeleton placeholder shown while the profile is being fetched.
const AccountSkeleton = () => (
  <Box sx={{ mt: 2 }}>
    <Skeleton variant="text" width={240} height={40} sx={{ mb: 2 }} />
    <Grid container spacing={3}>
      <Grid item xs={12} lg={7}>
        <Card>
          <CardHeader
            title={<Skeleton width="45%" />}
            subheader={<Skeleton width="30%" />}
            action={<Skeleton variant="rounded" width={120} height={36} />}
          />
          <CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="center" mb={3}>
              <Skeleton variant="circular" width={96} height={96} />
              <Box sx={{ width: '100%', maxWidth: 260 }}>
                <Skeleton variant="text" width="80%" />
                <Skeleton variant="text" width="60%" />
              </Box>
            </Stack>
            <Grid container spacing={3}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Grid item xs={12} sm={6} key={i}>
                  <Skeleton variant="text" width="45%" />
                  <Skeleton variant="text" width="80%" />
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      </Grid>
      <Grid item xs={12} lg={5}>
        <Card>
          <CardHeader title={<Skeleton width="55%" />} subheader={<Skeleton width="35%" />} />
          <CardContent>
            <Grid container spacing={3}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Grid item xs={12} sm={6} key={i}>
                  <Skeleton variant="rounded" height={72} />
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  </Box>
);

export default AccountSkeleton;
