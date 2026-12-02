import { useEffect, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, CircleAlert, LoaderCircle, Search, Star, Store, X } from 'lucide-react';
import { roleLabels } from '../../shared/validation.js';

export function Brand() {
  return <span className="brand"><span className="brand-icon"><Store size={23} /></span>Store Ratings</span>;
}

export function PageHeading({ title, description, action }) {
  return <header className="page-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
    {action}
  </header>;
}

export function Loading({ children = 'Loading…' }) {
  return <div className="loading" role="status"><LoaderCircle size={19} className="spin" />{children}</div>;
}

export function ErrorMessage({ error, retry }) {
  if (!error) return null;
  return <div className="notice error" role="alert">
    <CircleAlert size={18} /><span>{error.message}</span>
    {retry && <button className="text-button" onClick={retry}>Try again</button>}
  </div>;
}

export function Empty({ title, children }) {
  return <div className="empty">
    <span className="empty-icon"><Search size={22} /></span>
    <strong>{title}</strong>
    {children && <p>{children}</p>}
  </div>;
}

export function RoleBadge({ role }) {
  return <span className={'role-badge ' + role}>{roleLabels[role]}</span>;
}

export function RatingBadge({ value, average = true }) {
  if (value == null) return <span className="muted">Unrated</span>;
  return <span className="rating-badge">
    <Star size={15} fill="currentColor" /><strong>{average ? value.toFixed(2) : value + '/5'}</strong>
  </span>;
}

export function StatCard({ icon: Icon, label, value, tone = 'green' }) {
  return <article className="stat">
    <span className={'stat-icon ' + tone}><Icon size={22} /></span>
    <p>{label}</p><strong>{value ?? '—'}</strong>
  </article>;
}

export function Field({ label, name, error, hint, options, multiline, ...props }) {
  const id = useId();
  const control = {
    ...props, id, name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || hint ? id + '-detail' : undefined,
  };

  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {options ? <select {...control}>
      {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
    </select> : multiline ? <textarea {...control} rows={2} /> : <input {...control} />}
    {(error || hint) && <span id={id + '-detail'} className={error ? 'field-error' : 'field-hint'}>{error || hint}</span>}
  </div>;
}

export function Form({ schema, onSubmit, children, submitLabel, onCancel, readInput = (input) => input }) {
  const [error, setError] = useState(null);
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = schema.safeParse(readInput(input));

    setError(null);
    setFields({});
    if (!parsed.success) {
      const issues = {};
      for (const issue of parsed.error.issues) issues[issue.path[0]] ||= issue.message;
      setFields(issues);
      const first = Object.keys(issues)[0];
      event.currentTarget.elements.namedItem(first)?.focus();
      return;
    }

    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (failure) {
      setError(failure);
      setFields(failure.fields || {});
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} noValidate className="form">
    <ErrorMessage error={error} />
    {children(fields)}
    <div className="form-actions">
      {onCancel && <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>}
      <button className="button primary" type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </div>
  </form>;
}

export function UserFields({ errors, mode = 'signup' }) {
  return <>
    {mode !== 'login' && <Field label="Full name" name="name" autoComplete={mode === 'signup' ? 'name' : 'off'}
      error={errors.name} hint="20–60 characters" required />}
    <Field label="Email address" name="email" type="email" error={errors.email} maxLength={254}
      autoComplete={mode === 'admin' ? 'off' : 'username'} required />
    {mode !== 'login' && <Field label="Address" name="address" autoComplete={mode === 'signup' ? 'street-address' : 'off'}
      error={errors.address} hint="Up to 400 characters" multiline required />}
    <Field label="Password" name="password" type="password" error={errors.password}
      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
      hint={mode !== 'login' ? '8–16 characters with an uppercase letter and a special character.' : null} required />
  </>;
}

export function Modal({ title, description, onClose, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header className="dialog-heading">
      <div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div>
      <button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={22} /></button>
    </header>
    {children}
  </dialog>;
}

export function Filters({ list, fields }) {
  return <div className="filters" role="group" aria-label="Filter results">
    {fields.map(({ name, label, options, placeholder, maxLength }) => <Field key={name}
      label={label} name={name} options={options} type={options ? undefined : 'search'}
      placeholder={placeholder} maxLength={maxLength}
      value={list.filters[name] || ''} onChange={(event) => list.setFilter(name, event.target.value)} />)}
    {Object.values(list.filters).some(Boolean) && <button className="text-button clear" onClick={list.clear}>Clear filters</button>}
  </div>;
}

export function ResultsTable({ label, columns, list, emptyTitle, emptyText }) {
  const { data, loading, error, order, sortBy, reload } = list;

  return <>
    <ErrorMessage error={error} retry={reload} />
    {!data && loading && <Loading />}
    {!!data?.length && <>
      <div className="table-scroll" role="region" aria-label={label} tabIndex={0} aria-busy={loading}>
        <table aria-label={label}>
          <thead><tr>{columns.map(({ key, label, sortable = true }) => {
            const active = order.sort === key;
            const Icon = active ? order.direction === 'asc' ? ArrowUp : ArrowDown : ArrowUpDown;
            return <th key={key} scope="col" aria-sort={active ? order.direction === 'asc' ? 'ascending' : 'descending' : undefined}>
              {sortable ? <button onClick={() => sortBy(key)}>{label}<Icon size={14} /></button> : label}
            </th>;
          })}</tr></thead>
          <tbody>{data.map((row) => <tr key={row.id}>{columns.map(({ key, render }) =>
            <td key={key}>{render ? render(row) : row[key]}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="result-count" role="status">{data.length} {data.length === 1 ? 'result' : 'results'}</p>
    </>}
    {data?.length === 0 && !loading && <Empty title={emptyTitle}>{emptyText}</Empty>}
  </>;
}

export const searchFields = {
  name: { name: 'name', label: 'Name', placeholder: 'Search by name', maxLength: 100 },
  email: { name: 'email', label: 'Email', placeholder: 'Search by email', maxLength: 254 },
  address: { name: 'address', label: 'Address', placeholder: 'Search by address', maxLength: 400 },
};
