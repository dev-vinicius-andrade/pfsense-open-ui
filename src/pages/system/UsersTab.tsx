import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  IconButton,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Alert,
  Tab,
  Tabs,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { useResetMutationsOnOpen } from '@/components/shared/mutationError';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  fetchUsers,
  fetchUserGroups,
  createUser,
  updateUser,
  deleteUser,
  createUserGroup,
  updateUserGroup,
  deleteUserGroup,
  setUserGroups,
  systemQueryKeys,
  type User,
  type UserGroup,
} from '@/api/modules/system';
import { useAuthStore } from '@/auth/authStore';
import { UserForm, GroupForm } from './UserForms';
import { UserManagerSettings } from './UserManagerSettings';

// --- Main Users Tab Component ---

interface UsersTabProps {
  config?: Record<string, unknown>;
}

export function UsersTab({ config }: UsersTabProps) {
  const showGroups = (config?.showGroups as boolean) ?? true;
  const showPrivileges = (config?.showPrivileges as boolean) ?? true;
  const queryClient = useQueryClient();
  const signedInAs = useAuthStore((state) => state.user?.username);
  const [subTab, setSubTab] = useState<'users' | 'groups' | 'settings'>('users');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  // Group state
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<UserGroup | null>(null);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<UserGroup | null>(null);

  const usersQuery = useQuery({
    queryKey: systemQueryKeys.users,
    queryFn: fetchUsers,
  });

  const groupsQuery = useQuery({
    queryKey: systemQueryKeys.userGroups,
    queryFn: fetchUserGroups,
  });

  // Membership is stored on the groups, so both lists change with a user.
  const reloadUsersAndGroups = () => {
    void queryClient.invalidateQueries({ queryKey: systemQueryKeys.users });
    void queryClient.invalidateQueries({ queryKey: systemQueryKeys.userGroups });
  };

  const saveUserMutation = useMutation({
    mutationFn: async ({ username, input, groups }: { username?: string; input: Partial<User>; groups?: string[] }) => {
      if (username) await updateUser(username, input);
      else await createUser(input);
      if (groups) await setUserGroups(username ?? String(input.username), groups);
    },
    onSuccess: () => {
      setDialogOpen(false);
      setEditingUser(null);
    },
    // Also after a failure: the user may be saved and only a group refused.
    onSettled: reloadUsersAndGroups,
  });

  const deleteUserMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => setDeleteTarget(null),
    onSettled: reloadUsersAndGroups,
  });

  const createGroupMutation = useMutation({
    mutationFn: createUserGroup,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.userGroups });
      setGroupDialogOpen(false);
      setEditingGroup(null);
    },
  });

  const updateGroupMutation = useMutation({
    mutationFn: ({ name, input }: { name: string; input: Partial<UserGroup> }) =>
      updateUserGroup(name, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.userGroups });
      setGroupDialogOpen(false);
      setEditingGroup(null);
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: deleteUserGroup,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.userGroups });
      setDeleteGroupTarget(null);
    },
  });

  useResetMutationsOnOpen(dialogOpen, saveUserMutation);
  useResetMutationsOnOpen(groupDialogOpen, createGroupMutation, updateGroupMutation);

  const users = usersQuery.data?.data ?? [];
  const groups = groupsQuery.data?.data ?? [];

  const groupsOf = (username: string) =>
    groups.filter((g) => g.name !== 'all' && g.members.includes(username)).map((g) => g.name);

  const handleUserSubmit = (input: Partial<User>, memberOf?: string[]) => {
    saveUserMutation.mutate({ username: editingUser?.username, input, groups: memberOf });
  };

  return (
    <Box>
      <Tabs
        value={subTab}
        onChange={(_e, v) => setSubTab(v)}
        sx={{ mb: 2 }}
      >
        <Tab label="Users" value="users" />
        {showGroups && <Tab label="Groups" value="groups" />}
        <Tab label="Settings" value="settings" />
      </Tabs>

      {subTab === 'settings' && <UserManagerSettings />}

      {subTab === 'users' && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => { setEditingUser(null); setDialogOpen(true); }}
            >
              Add User
            </Button>
          </Box>

          {usersQuery.isLoading && (
            <Paper sx={{ p: 2 }}>
              {[...Array(5)].map((_, i) => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)}
            </Paper>
          )}

          {usersQuery.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              Failed to load users. Please try again.
            </Alert>
          )}

          {!usersQuery.isLoading && !usersQuery.isError && users.length === 0 && (
            <Paper><EmptyState message="No users found." /></Paper>
          )}

          {!usersQuery.isLoading && !usersQuery.isError && users.length > 0 && (
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Username</TableCell>
                    <TableCell>Full Name</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Groups</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.username}>
                      <TableCell>{user.username}</TableCell>
                      <TableCell>{user.full_name}</TableCell>
                      <TableCell>
                        <Chip
                          label={user.disabled ? 'Disabled' : 'Active'}
                          color={user.disabled ? 'default' : 'success'}
                          size="small"
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        {groupsOf(user.username).join(', ') || '-'}
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => { setEditingUser(user); setDialogOpen(true); }}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            disabled={user.scope === 'system' || user.username === signedInAs}
                            onClick={() => setDeleteTarget(user)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {showGroups && subTab === 'groups' && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => { setEditingGroup(null); setGroupDialogOpen(true); }}
            >
              Add Group
            </Button>
          </Box>

          {groupsQuery.isLoading && (
            <Paper sx={{ p: 2 }}>
              {[...Array(3)].map((_, i) => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)}
            </Paper>
          )}

          {groupsQuery.isError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              Failed to load groups. Please try again.
            </Alert>
          )}

          {!groupsQuery.isLoading && !groupsQuery.isError && groups.length === 0 && (
            <Paper><EmptyState message="No groups found." /></Paper>
          )}

          {!groupsQuery.isLoading && !groupsQuery.isError && groups.length > 0 && (
            <TableContainer component={Paper}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell>Members</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groups.map((group) => (
                    <TableRow key={group.name}>
                      <TableCell>{group.name}</TableCell>
                      <TableCell>{group.description || '-'}</TableCell>
                      <TableCell>
                        {group.members.length > 0 ? group.members.join(', ') : '-'}
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => { setEditingGroup(group); setGroupDialogOpen(true); }}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            disabled={group.scope === 'system'}
                            onClick={() => setDeleteGroupTarget(group)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {/* User Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingUser ? 'Edit User' : 'Create User'}</DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <MutationErrorAlert error={saveUserMutation.error} sx={{ mb: 2 }} />
          <UserForm
            key={editingUser?.username ?? ''}
            initialData={editingUser}
            initialGroups={editingUser ? groupsOf(editingUser.username) : []}
            groups={groups.map((g) => g.name).filter((name) => name !== 'all')}
            canDisable={editingUser?.username !== signedInAs}
            onSubmit={handleUserSubmit}
            onCancel={() => setDialogOpen(false)}
            isSubmitting={saveUserMutation.isPending}
            showPrivileges={showPrivileges}
            showGroups={showGroups && !groupsQuery.isLoading && !groupsQuery.isError}
          />
        </Box>
      </Dialog>

      {/* A refused delete, e.g. of a user something else still uses. */}
      <MutationErrorAlert error={deleteUserMutation.error ?? deleteGroupMutation.error} sx={{ mt: 2 }} />

      {/* Delete User Confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete User"
        message={`Are you sure you want to delete user "${deleteTarget?.username}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleteTarget) deleteUserMutation.mutate(deleteTarget.username); }}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Group Create/Edit Dialog */}
      <Dialog open={groupDialogOpen} onClose={() => setGroupDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingGroup ? 'Edit Group' : 'Create Group'}</DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <MutationErrorAlert error={createGroupMutation.error ?? updateGroupMutation.error} sx={{ mb: 2 }} />
          <GroupForm
            key={editingGroup?.name ?? ''}
            initialData={editingGroup}
            users={users.map((u) => u.username)}
            showPrivileges={showPrivileges}
            isSubmitting={createGroupMutation.isPending || updateGroupMutation.isPending}
            onCancel={() => setGroupDialogOpen(false)}
            onSubmit={(input) => {
              if (editingGroup) updateGroupMutation.mutate({ name: editingGroup.name, input });
              else createGroupMutation.mutate(input);
            }}
          />
        </Box>
      </Dialog>

      {/* Delete Group Confirmation */}
      <ConfirmDialog
        open={deleteGroupTarget !== null}
        title="Delete Group"
        message={`Are you sure you want to delete group "${deleteGroupTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleteGroupTarget) deleteGroupMutation.mutate(deleteGroupTarget.name); }}
        onCancel={() => setDeleteGroupTarget(null)}
      />
    </Box>
  );
}