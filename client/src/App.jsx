import { useEffect, useState } from 'react';
import { CircleUserRound, KeyRound, LayoutDashboard, LogOut, Star, Store, Users } from 'lucide-react';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { changePassword, login, registration, roleLabels, signupRoles } from '../../shared/validation.js';
import { request } from './api.js';
import { AdminDashboard, AdminStores, AdminUsers } from './Admin.jsx';
import { OwnerDashboard, StoreDirectory } from './Stores.jsx';
import { Brand, ErrorMessage, Field, Form, Loading, PageHeading, UserFields } from './ui.jsx';

const signupOptions = signupRoles.map((value) => ({ value, label: roleLabels[value] }));

const home = { admin: '/admin', user: '/stores', owner: '/owner' };
const navigation = {
  admin: [
    { path: '/admin', label: 'Overview', icon: LayoutDashboard },
    { path: '/admin/stores', label: 'Stores', icon: Store },
    { path: '/admin/users', label: 'Users', icon: Users },
  ],
  user: [{ path: '/stores', label: 'Browse stores', icon: Store }],
  owner: [{ path: '/owner', label: 'My store', icon: Store }],
};

export function App() {
  const [session, setSession] = useState({ loading: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    request('/auth/me', { signal: controller.signal })
      .then(({ user }) => {
        if (!controller.signal.aborted) setSession({ user });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setSession(error.status === 401 ? {} : { error });
      });

    const expire = () => setSession({});
    window.addEventListener('ratings:session-expired', expire);
    return () => {
      controller.abort();
      window.removeEventListener('ratings:session-expired', expire);
    };
  }, [version]);

  if (session.loading) return <main className="standalone"><Brand /><Loading>Checking your session…</Loading></main>;
  if (session.error) return <main className="standalone"><Brand /><ErrorMessage error={session.error} retry={() => {
    setSession({ loading: true });
    setVersion((value) => value + 1);
  }} /></main>;

  if (!session.user) {
    const signedIn = (user) => setSession({ user });
    return <Routes>
      <Route path="/login" element={<AuthPage key="login" signedIn={signedIn} />} />
      <Route path="/signup" element={<AuthPage key="signup" register signedIn={signedIn} />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>;
  }

  return <Workspace user={session.user} signedOut={() => setSession({})} />;
}

function AuthPage({ register = false, signedIn }) {
  return <main className="auth">
    <aside className="auth-cover" aria-hidden="true">
      <Brand />
      <div className="auth-art">
        <div className="art-orbit orbit-wide" />
        <div className="art-orbit orbit-close" />
        <span className="art-star"><Star size={34} fill="currentColor" /></span>
        <div className="art-store"><Store size={106} strokeWidth={1.25} /></div>
        <div className="art-stars">{Array.from({ length: 5 }, (_, index) =>
          <Star key={index} size={19} fill={index < 4 ? 'currentColor' : 'none'} />)}</div>
      </div>
      <p>Find stores, share ratings, and see what customers think.</p>
    </aside>

    <section className="auth-main">
      <div className="auth-content">
        <div className="auth-mobile-brand"><Brand /></div>
        <h1>{register ? 'Create an account' : 'Sign in'}</h1>
        <p className="intro">{register ? 'Choose how you’ll use Store Ratings.' : 'Use your account to access your workspace.'}</p>
        <Form schema={register ? registration : login} submitLabel={register ? 'Create account' : 'Sign in'}
          onSubmit={async (data) => {
            const { user } = await request(register ? '/auth/register' : '/auth/login', { method: 'POST', data });
            signedIn(user);
          }}>
          {(errors) => <>
            {register && <Field name="accountType" label="Account type" options={signupOptions} defaultValue="user"
              error={errors.accountType} hint="An administrator assigns stores to owner accounts and creates administrator accounts." />}
            <UserFields errors={errors} mode={register ? 'signup' : 'login'} />
          </>}
        </Form>
        <p className="auth-switch">{register ? 'Already have an account? ' : 'New to Store Ratings? '}
          <Link to={register ? '/login' : '/signup'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </div>
    </section>
  </main>;
}

function Workspace({ user, signedOut }) {
  const [error, setError] = useState(null);
  const [leaving, setLeaving] = useState(false);

  async function logout() {
    setLeaving(true);
    setError(null);
    try {
      await request('/auth/logout', { method: 'POST' });
      signedOut();
    } catch (failure) {
      setError(failure);
    } finally {
      setLeaving(false);
    }
  }

  return <div className="workspace">
    <a className="skip-link" href="#main">Skip to content</a>
    <aside className="sidebar">
      <Link to={home[user.role]} className="brand-link"><Brand /></Link>
      <nav className="navigation" aria-label="Workspace">
        {navigation[user.role].map(({ path, label, icon: Icon }) =>
          <NavLink end to={path} key={path}><Icon size={19} />{label}</NavLink>)}
        <NavLink to="/account"><KeyRound size={19} />Password</NavLink>
      </nav>
      <div className="sidebar-footer">
        <div className="identity">
          <CircleUserRound size={23} />
          <div><strong title={user.name}>{user.name}</strong><span>{roleLabels[user.role]}</span></div>
        </div>
        <button className="logout" onClick={logout} disabled={leaving}>
          <LogOut size={18} />{leaving ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </aside>

    <main id="main" className="main-content">
      <ErrorMessage error={error} retry={logout} />
      <Routes>
        {user.role === 'admin' && <>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/stores" element={<AdminStores />} />
          <Route path="/admin/users" element={<AdminUsers />} />
        </>}
        {user.role === 'user' && <Route path="/stores" element={<StoreDirectory />} />}
        {user.role === 'owner' && <Route path="/owner" element={<OwnerDashboard />} />}
        <Route path="/account" element={<PasswordPage />} />
        <Route path="*" element={<Navigate to={home[user.role]} replace />} />
      </Routes>
    </main>
  </div>;
}

function PasswordPage() {
  const [saved, setSaved] = useState(0);
  return <>
    <PageHeading title="Change password" description="Choose a new password for your account." />
    <section className="panel panel-form" aria-label="Change password">
      {saved > 0 && <div className="notice success" role="status">Password changed.</div>}
      <Form key={saved} schema={changePassword} submitLabel="Update password"
        onSubmit={async (data) => {
          await request('/auth/password', { method: 'PUT', data });
          setSaved((previous) => previous + 1);
        }}>
        {(errors) => <>
          <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password"
            error={errors.currentPassword} required />
          <Field label="New password" name="newPassword" type="password" autoComplete="new-password"
            error={errors.newPassword} hint="8–16 characters with an uppercase letter and a special character." required />
        </>}
      </Form>
    </section>
  </>;
}
