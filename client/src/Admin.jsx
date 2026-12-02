import { useState } from 'react';
import { ChevronRight, Plus, Star, Store, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { newStore, newUser, roleLabels, roles } from '../../shared/validation.js';
import { request } from './api.js';
import { useListing, useQuery } from './hooks.js';
import { ErrorMessage, Field, Filters, Form, Loading, Modal, PageHeading, RatingBadge, ResultsTable, RoleBadge,
  StatCard, UserFields, searchFields } from './ui.jsx';

const choices = roles.map((role) => ({ value: role, label: roleLabels[role] }));
const allRoles = { name: 'role', label: 'Role', options: [{ value: '', label: 'All roles' }, ...choices] };
const ownerRoles = { name: 'role', label: 'Owner role', options: [
  { value: '', label: 'All stores' }, { value: 'owner', label: 'Store owner' }, { value: 'unassigned', label: 'Unassigned' },
] };
const nameColumn = { key: 'name', label: 'Name', render: (row) => <strong className="row-name">{row.name}</strong> };
const emailColumn = { key: 'email', label: 'Email' };
const addressColumn = { key: 'address', label: 'Address' };

export function AdminDashboard() {
  const stats = useQuery('/admin/stats');

  return <>
    <PageHeading title="Overview" description="Track activity across the store ratings platform." />
    <ErrorMessage error={stats.error} retry={stats.reload} />
    {stats.loading && !stats.data && <Loading />}
    {stats.data && <section className="stats" aria-label="Platform totals">
      <StatCard icon={Users} label="Total users" value={stats.data.users} />
      <StatCard icon={Store} label="Total stores" value={stats.data.stores} tone="blue" />
      <StatCard icon={Star} label="Submitted ratings" value={stats.data.ratings} tone="amber" />
    </section>}
    <div className="manage-links">
      <Link to="/admin/stores"><Store size={21} /><strong>Manage stores</strong><ChevronRight size={19} /></Link>
      <Link to="/admin/users"><Users size={21} /><strong>Manage users</strong><ChevronRight size={19} /></Link>
    </div>
  </>;
}

export function AdminUsers() {
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState('');
  const list = useListing('/admin/users');
  const close = () => setDialog(null);

  const columns = [nameColumn, emailColumn, addressColumn,
    { key: 'role', label: 'Role', render: ({ role }) => <RoleBadge role={role} /> },
    { key: 'details', label: 'Details', sortable: false, render: (row) =>
      <button className="text-button" onClick={() => setDialog(row.id)} aria-label={'View ' + row.name}>View</button> },
  ];

  return <>
    <PageHeading title="Users" description="Browse accounts and manage access to the platform."
      action={<button className="button primary" onClick={() => setDialog('create')}><Plus size={18} />Add user</button>} />
    {message && <p className="notice success" role="status">{message}</p>}
    <section className="panel" aria-label="User directory">
      <Filters list={list} fields={[searchFields.name, searchFields.email, searchFields.address, allRoles]} />
      <ResultsTable label="Users" columns={columns} list={list} emptyTitle="No users found" emptyText="Try changing your filters." />
    </section>
    {dialog === 'create' && <Modal title="Add user" onClose={close}>
      <Form schema={newUser} submitLabel="Create user" onCancel={close} onSubmit={async (data) => {
        const user = await request('/admin/users', { method: 'POST', data });
        setMessage(user.name + ' was added.');
        list.reload();
        close();
      }}>
        {(errors) => <>
          <UserFields errors={errors} mode="admin" />
          <Field label="Role" name="role" options={choices} defaultValue="user" error={errors.role} />
        </>}
      </Form>
    </Modal>}
    {typeof dialog === 'number' && <UserDetails id={dialog} close={close} />}
  </>;
}

function UserDetails({ id, close }) {
  const details = useQuery('/admin/users/' + id);
  const user = details.data;
  return <Modal title="User details" onClose={close}>
    {details.loading && <Loading />}
    <ErrorMessage error={details.error} retry={details.reload} />
    {user && <dl className="details">
      <div><dt>Name</dt><dd>{user.name}</dd></div>
      <div><dt>Email</dt><dd>{user.email}</dd></div>
      <div><dt>Address</dt><dd>{user.address}</dd></div>
      <div><dt>Role</dt><dd><RoleBadge role={user.role} /></dd></div>
      {user.role === 'owner' && <>
        <div><dt>Store</dt><dd>{user.storeName || 'Unassigned'}</dd></div>
        <div><dt>Store rating</dt><dd><RatingBadge value={user.rating} /></dd></div>
      </>}
    </dl>}
  </Modal>;
}

export function AdminStores() {
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState('');
  const list = useListing('/admin/stores');

  const columns = [nameColumn, emailColumn, addressColumn,
    { key: 'rating', label: 'Rating', render: ({ rating }) => <RatingBadge value={rating} /> },
    { key: 'owner', label: 'Owner', sortable: false, render: (row) => row.ownerName ||
      <button className="text-button" onClick={() => setDialog(row)} aria-label={'Assign owner to ' + row.name}>Assign owner</button> },
  ];

  return <>
    <PageHeading title="Stores" description="Manage the store directory and assign owners."
      action={<button className="button primary" onClick={() => setDialog('create')}><Plus size={18} />Add store</button>} />
    {message && <p className="notice success" role="status">{message}</p>}
    <section className="panel" aria-label="Stores directory">
      <Filters list={list} fields={[searchFields.name, searchFields.email, searchFields.address, ownerRoles]} />
      <ResultsTable label="Stores" columns={columns} list={list} emptyTitle="No stores found"
        emptyText="Use Add store to create an entry, or change your filters." />
    </section>
    {dialog && <StoreForm store={dialog === 'create' ? null : dialog} close={() => setDialog(null)}
      onSaved={(message) => { setMessage(message); list.reload(); setDialog(null); }} />}
  </>;
}

const assignOwner = newStore.pick({ ownerId: true }).required();

function readStoreInput({ ownerId, ...store }) {
  return { ...store, ownerId: ownerId ? Number(ownerId) : undefined };
}

function StoreForm({ store, close, onSaved }) {
  const owners = useQuery('/admin/available-owners');
  const options = [
    { value: '', label: store ? 'Select an owner' : 'Leave unassigned' },
    ...(owners.data ?? []).map((owner) => ({ value: owner.id, label: owner.name + ' (' + owner.email + ')' })),
  ];

  return <Modal title={store ? 'Assign owner' : 'Add store'} description={store?.name} onClose={close}>
    <ErrorMessage error={owners.error} retry={owners.reload} />
    {owners.loading && <Loading>Loading owners…</Loading>}
    {owners.data && (store && !owners.data.length
      ? <p className="notice">Create a store owner under Users to assign this store.</p>
      : <Form schema={store ? assignOwner : newStore} submitLabel={store ? 'Assign owner' : 'Create store'}
        onCancel={close} readInput={readStoreInput} onSubmit={async (data) => {
          if (store) {
            await request('/admin/stores/' + store.id + '/owner', { method: 'PUT', data });
            onSaved('Owner assigned to ' + store.name + '.');
          } else {
            const created = await request('/admin/stores', { method: 'POST', data });
            onSaved(created.name + ' was added.');
          }
        }}>
        {(errors) => <>
          {!store && <>
            <Field name="name" label="Store name" hint="20–60 characters" error={errors.name} required />
            <Field name="email" label="Email address" type="email" maxLength={254} error={errors.email} required />
            <Field name="address" label="Address" hint="Up to 400 characters" error={errors.address} multiline required />
          </>}
          <Field name="ownerId" label={store ? 'Store owner' : 'Store owner (optional)'} options={options}
            error={errors.ownerId} required={Boolean(store)} />
        </>}
      </Form>)}
  </Modal>;
}
