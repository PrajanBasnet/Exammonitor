// Shared helpers used by the My Account page.

// Format a date string/number into a readable "March 5, 2026" string.
export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
};

// Map internal role values to a display label.
export const formatRole = (role) => {
  if (!role) return '—';
  const roleMap = { student: 'Student', teacher: 'Teacher', admin: 'Admin' };
  return roleMap[role] || role.charAt(0).toUpperCase() + role.slice(1);
};

// Derive up to two initials from a full name for the default avatar.
export const getInitials = (name) => {
  if (!name) return 'U';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
};

// Normalize a name: trim edges and collapse repeated spaces.
export const normalizeName = (value) => (value || '').trim().replace(/\s+/g, ' ');

// Validate the editable name field. Returns an error string or ''.
export const validateName = (value) => {
  const name = normalizeName(value);
  if (!name) return 'Name is required';
  if (name.length < 3) return 'Name must be at least 3 characters';
  if (name.length > 50) return 'Name must be at most 50 characters';
  return '';
};
