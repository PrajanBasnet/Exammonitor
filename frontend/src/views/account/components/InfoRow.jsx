import React from 'react';
import { Box, Typography } from '@mui/material';
import PropTypes from 'prop-types';

// Small read-only label + value row used across the account cards.
const InfoRow = ({ label, value }) => (
  <Box>
    <Typography variant="subtitle2" color="text.secondary" fontWeight={600} gutterBottom>
      {label}
    </Typography>
    <Typography variant="body1" color="text.primary">
      {value || '—'}
    </Typography>
  </Box>
);

InfoRow.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};

export default InfoRow;
