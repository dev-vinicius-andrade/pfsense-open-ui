import { useState } from 'react';
import { Autocomplete, Box, Button, Checkbox, FormControlLabel, Stack, TextField } from '@mui/material';
import type { User, UserGroup } from '@/api/modules/system';
import { PRIVILEGES } from './privileges';

const PRIVILEGE_IDS = PRIVILEGES.map(([id]) => id);
const PRIVILEGE_NAMES = new Map(PRIVILEGES);
const privilegeLabel = (id: string) => PRIVILEGE_NAMES.get(id) ?? id;

function PrivilegePicker({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  return (
    <Autocomplete
      multiple
      // An id that is not listed (a package's, or `api-v2-...`) can be typed in; the firewall checks it.
      freeSolo
      disableCloseOnSelect
      size="small"
      options={PRIVILEGE_IDS}
      value={value}
      getOptionLabel={privilegeLabel}
      filterOptions={(options, { inputValue }) => {
        const wanted = inputValue.toLowerCase();
        return options.filter((id) => id.includes(wanted) || privilegeLabel(id).toLowerCase().includes(wanted));
      }}
      onChange={(_e, next) => onChange(next)}
      renderInput={(params) => (
        <TextField {...params} label="Privileges" helperText="Search by name or id, or type an id and press Enter" />
      )}
    />
  );
}

interface UserFormProps {
  initialData?: User | null;
  initialGroups: string[];
  groups: string[];
  /** pfSense does not let you disable the account you are signed in with. */
  canDisable: boolean;
  showPrivileges: boolean;
  showGroups: boolean;
  isSubmitting: boolean;
  /** `groups` is left out when the form does not show them, so membership stays as it is. */
  onSubmit: (data: Partial<User>, groups?: string[]) => void;
  onCancel: () => void;
}

export function UserForm({
  initialData, initialGroups, groups, canDisable, showPrivileges, showGroups, isSubmitting, onSubmit, onCancel,
}: UserFormProps) {
  const [username, setUsername] = useState(initialData?.username ?? '');
  const [fullName, setFullName] = useState(initialData?.full_name ?? '');
  const [password, setPassword] = useState('');
  const [disabled, setDisabled] = useState(initialData?.disabled ?? false);
  const [memberOf, setMemberOf] = useState(initialGroups);
  const [privileges, setPrivileges] = useState(initialData?.privileges ?? []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      {
        username,
        full_name: fullName,
        password: password || undefined,
        disabled: canDisable ? disabled : undefined,
        privileges: showPrivileges ? privileges : undefined,
      },
      showGroups ? memberOf : undefined,
    );
  };

  return (
    <Stack spacing={2} component="form" onSubmit={handleSubmit}>
      {canDisable && (
        <FormControlLabel
          label="Disabled (this user cannot sign in)"
          control={<Checkbox checked={disabled} onChange={(e) => setDisabled(e.target.checked)} />}
        />
      )}
      <TextField
        label="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        required
        fullWidth
        size="small"
        disabled={!!initialData}
      />
      <TextField label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} fullWidth size="small" />
      <TextField
        label={initialData ? 'New Password (leave blank to keep)' : 'Password'}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required={!initialData}
        fullWidth
        size="small"
      />
      {showGroups && (
        <Autocomplete
          multiple
          disableCloseOnSelect
          size="small"
          options={groups}
          value={memberOf}
          onChange={(_e, next) => setMemberOf(next)}
          renderInput={(params) => <TextField {...params} label="Member of" />}
        />
      )}
      {showPrivileges && <PrivilegePicker value={privileges} onChange={setPrivileges} />}
      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save User'}
        </Button>
      </Box>
    </Stack>
  );
}

interface GroupFormProps {
  initialData?: UserGroup | null;
  users: string[];
  showPrivileges: boolean;
  isSubmitting: boolean;
  onSubmit: (data: Partial<UserGroup>) => void;
  onCancel: () => void;
}

export function GroupForm({ initialData, users, showPrivileges, isSubmitting, onSubmit, onCancel }: GroupFormProps) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [members, setMembers] = useState(initialData?.members ?? []);
  const [privileges, setPrivileges] = useState(initialData?.privileges ?? []);
  // pfSense puts every user in `all` by itself.
  const everyone = initialData?.name === 'all';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      description,
      members: everyone ? undefined : members,
      privileges: showPrivileges ? privileges : undefined,
    });
  };

  return (
    <Stack spacing={2} component="form" onSubmit={handleSubmit}>
      <TextField
        label="Group Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        fullWidth
        size="small"
        disabled={!!initialData}
      />
      <TextField
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        fullWidth
        size="small"
        multiline
        rows={2}
      />
      {!everyone && (
        <Autocomplete
          multiple
          disableCloseOnSelect
          size="small"
          options={users}
          value={members}
          onChange={(_e, next) => setMembers(next)}
          renderInput={(params) => <TextField {...params} label="Members" />}
        />
      )}
      {showPrivileges && <PrivilegePicker value={privileges} onChange={setPrivileges} />}
      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {initialData ? 'Update Group' : 'Create Group'}
        </Button>
      </Box>
    </Stack>
  );
}
