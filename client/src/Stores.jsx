import { useState } from 'react';
import { ClipboardList, Pencil, Star } from 'lucide-react';
import { request } from './api.js';
import { useListing, useQuery } from './hooks.js';
import { Empty, ErrorMessage, Filters, Loading, Modal, PageHeading, RatingBadge, ResultsTable, StatCard, searchFields } from './ui.jsx';

export function StoreDirectory() {
  const list = useListing('/stores');
  const [store, setStore] = useState(null);
  const [message, setMessage] = useState('');
  const columns = [
    { key: 'name', label: 'Store name', render: (row) => <strong className="row-name">{row.name}</strong> },
    { key: 'address', label: 'Address' },
    { key: 'rating', label: 'Overall rating', render: (row) => <div className="rating-cell">
      <RatingBadge value={row.rating} />
      {row.ratingCount > 0 && <span className="muted">{row.ratingCount} {row.ratingCount === 1 ? 'rating' : 'ratings'}</span>}
    </div> },
    { key: 'myRating', label: 'Your rating', render: (row) => row.myRating == null
      ? <span className="muted">—</span> : <RatingBadge value={row.myRating} average={false} /> },
    { key: 'action', label: 'Rate', sortable: false, render: (row) =>
      <button className="button secondary small" onClick={() => setStore(row)}>
        {row.myRating == null ? <Star size={15} /> : <Pencil size={15} />}
        {row.myRating == null ? 'Rate store' : 'Edit rating'}
      </button> },
  ];

  return <>
    <PageHeading title="Browse stores" description="Find a store and share a rating from 1 to 5." />
    {message && <p className="notice success" role="status">{message}</p>}
    <section className="panel" aria-label="Store directory">
      <Filters list={list} fields={[searchFields.name, searchFields.address]} />
      <ResultsTable label="Stores" columns={columns} list={list} emptyTitle="No stores found"
        emptyText="Try a different name or address." />
    </section>
    {store && <RatingForm store={store} close={() => setStore(null)} onSaved={(score) => {
      setMessage('Your rating of ' + score + ' out of 5 was saved for ' + store.name + '.');
      list.reload();
      setStore(null);
    }} />}
  </>;
}

function RatingForm({ store, close, onSaved }) {
  const [score, setScore] = useState(store.myRating ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (!score) return;
    setError(null);
    setBusy(true);
    try {
      await request('/stores/' + store.id + '/rating', { method: 'PUT', data: { score } });
      onSaved(score);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title={store.myRating == null ? 'Rate store' : 'Edit rating'} description={store.name} onClose={close}>
    <form className="form" onSubmit={submit}>
      <ErrorMessage error={error} />
      <fieldset className="star-picker">
        <legend>Choose your rating</legend>
        <div>{[1, 2, 3, 4, 5].map((value) => <label key={value}>
          <input type="radio" name="score" value={value} checked={score === value} onChange={() => setScore(value)} required />
          <Star size={27} fill={value <= score ? 'currentColor' : 'none'} aria-hidden="true" />
          <span>{value}<span className="sr-only"> out of 5</span></span>
        </label>)}</div>
      </fieldset>
      <div className="form-actions">
        <button className="button secondary" type="button" onClick={close}>Cancel</button>
        <button className="button primary" type="submit" disabled={busy || !score}>{busy ? 'Saving…' : 'Save rating'}</button>
      </div>
    </form>
  </Modal>;
}

const ratingColumns = [
  { key: 'name', label: 'Name', render: (row) => <strong className="row-name">{row.name}</strong> },
  { key: 'email', label: 'Email' },
  { key: 'rating', label: 'Rating', render: (row) => <RatingBadge value={row.rating} average={false} /> },
  { key: 'updatedAt', label: 'Last updated', render: (row) =>
    <time dateTime={row.updatedAt}>{new Date(row.updatedAt).toLocaleDateString()}</time> },
];

export function OwnerDashboard() {
  const summary = useQuery('/owner/store');
  const store = summary.data?.store;
  return <>
    <PageHeading title={store?.name || 'My store'} description={store?.address || 'See the ratings customers submitted for your store.'} />
    <ErrorMessage error={summary.error} retry={summary.reload} />
    {summary.loading && <Loading />}
    {summary.data && !store && <section className="panel">
      <Empty title="No store assigned">Your dashboard will show ratings once an administrator assigns your store.</Empty>
    </section>}
    {store && <>
      <section className="stats owner-stats" aria-label="Store rating summary">
        <StatCard icon={Star} label="Average rating" value={store.rating == null ? 'Unrated' : store.rating.toFixed(2) + ' / 5'} tone="amber" />
        <StatCard icon={ClipboardList} label="Submitted ratings" value={store.ratingCount} />
      </section>
      <OwnerRatings />
    </>}
  </>;
}

function OwnerRatings() {
  const list = useListing('/owner/ratings');

  return <section className="panel" aria-labelledby="rating-heading">
    <h2 className="panel-heading" id="rating-heading">Customer ratings</h2>
    <ResultsTable label="Customer ratings" columns={ratingColumns} list={list} emptyTitle="No ratings yet"
      emptyText="Customers will appear here after they rate your store." />
  </section>;
}
