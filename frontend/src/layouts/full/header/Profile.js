import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Avatar,
  Box,
  Menu,
  Button,
  IconButton,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Typography,
  Divider,
} from '@mui/material';

import { IconLock, IconUser, IconLogout } from '@tabler/icons-react';

import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { logout } from './../../../slices/authSlice';
import { useLogoutMutation } from './../../../slices/usersApiSlice';
import { getInitials } from '../../../views/account/utils';

const Profile = () => {
  const [anchorEl2, setAnchorEl2] = useState(null);
  const handleClick2 = (event) => {
    setAnchorEl2(event.currentTarget);
  };
  const handleClose2 = () => {
    setAnchorEl2(null);
  };

  const { userInfo } = useSelector((state) => state.auth);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [logoutApiCall] = useLogoutMutation();

  const logoutHandler = async () => {
    try {
      await logoutApiCall().unwrap();
      dispatch(logout());
      navigate('/auth/login');
    } catch (err) {
      // Even if the API call fails, clear local state so the user can log out.
      dispatch(logout());
      navigate('/auth/login');
    }
  };
  return (
    <Box>
      <IconButton
        size="large"
        aria-label="open account menu"
        color="inherit"
        aria-controls="profile-menu"
        aria-haspopup="true"
        sx={{
          ...(typeof anchorEl2 === 'object' && {
            color: 'primary.main',
          }),
        }}
        onClick={handleClick2}
      >
        <Avatar
          src={userInfo?.profilePic || undefined}
          alt={userInfo?.name}
          sx={{
            width: 35,
            height: 35,
            bgcolor: 'primary.main',
            fontSize: 15,
          }}
        >
          {getInitials(userInfo?.name)}
        </Avatar>
      </IconButton>
      {/* ------------------------------------------- */}
      {/* Profile Dropdown */}
      {/* ------------------------------------------- */}
      <Menu
        id="profile-menu"
        anchorEl={anchorEl2}
        keepMounted
        open={Boolean(anchorEl2)}
        onClose={handleClose2}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        sx={{
          '& .MuiMenu-paper': {
            width: '220px',
          },
        }}
      >
        <Box px={2} py={1.5}>
          <Typography variant="subtitle1" fontWeight={600} noWrap>
            {userInfo?.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {userInfo?.email}
          </Typography>
        </Box>
        <Divider />
        <MenuItem component={Link} to="/user/account" onClick={handleClose2}>
          <ListItemIcon>
            <IconUser width={20} />
          </ListItemIcon>
          <ListItemText>My Account</ListItemText>
        </MenuItem>
        <MenuItem component={Link} to="/user/change-password" onClick={handleClose2}>
          <ListItemIcon>
            <IconLock width={20} />
          </ListItemIcon>
          <ListItemText>Change Password</ListItemText>
        </MenuItem>
        <Box mt={1} py={1} px={2}>
          <Button
            variant="outlined"
            color="primary"
            onClick={logoutHandler}
            fullWidth
            startIcon={<IconLogout width={18} />}
          >
            Logout
          </Button>
        </Box>
      </Menu>
    </Box>
  );
};

export default Profile;
