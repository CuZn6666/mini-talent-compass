import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LoaderCircle,
  Compass,
  Menu,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { api } from './services/api';
import type { Workspace, EnrollmentSelection } from './types';
import Students from './pages/Students';
import Programs from './pages/Programs';
import Enrollments, { EnrollmentDialog } from './pages/Enrollments';
import Dashboard from './pages/Dashboard';
import Assistant from './pages/Assistant';

const navigation = [
  { path: 'dashboard', title: 'Dashboard', icon: LayoutDashboard, Page: Dashboard },
  { path: 'students', title: 'Students', icon: Users, Page: Students },
  { path: 'programs', title: 'Programs', icon: BookOpen, Page: Programs },
  { path: 'enrollments', title: 'Enrollments', icon: ClipboardList, Page: Enrollments },
  { path: 'assistant', title: 'Program Assistant', icon: Compass, Page: Assistant },
];

function App() {
  const [route, setRoute] = useState(location.hash.slice(1));
  const [menu, setMenu] = useState(false);
  const [data, setData] = useState<Workspace>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [initial, setInitial] = useState<EnrollmentSelection>();
  const { Page, path, title } =
    navigation.find((item) => item.path === route.split('/')[0]) ?? navigation[0];

  async function load(message?: string) {
    setLoading(true);
    setError('');
    try {
      setData(await api.load());
      if (message) setNotice(message);
    } catch (reason) {
      setError(
        (message ? message + ' Refresh failed. ' : '') +
          (reason instanceof Error ? reason.message : 'Could not load data.'),
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    function navigate() {
      setRoute(location.hash.slice(1));
      setInitial(undefined);
      setMenu(false);
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    document.title = title + ' | Mini Talent Compass';
  }, [title]);
  useEffect(() => {
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <>
      <aside className={menu ? 'sidebar open' : 'sidebar'}>
        <div className="brand-row">
          <a href="#dashboard" className="brand" onClick={() => setMenu(false)}>
            <img width="34" height="34" src="/compass.svg" alt="" />
            Talent Compass
          </a>
          <button
            className="menu-toggle"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
        <nav aria-label="Main">
          <div className="nav-label">Workspace</div>
          {navigation.map(({ path: target, title: label, icon: Icon }) => (
            <a
              key={target}
              href={'#' + target}
              onClick={() => setMenu(false)}
              aria-current={path === target ? 'page' : undefined}
            >
              <Icon size={19} />
              {label}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <svg viewBox="0 0 236 145" width="100%" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                d={`M-8 ${26 + i * 8} C62 ${-65 + i * 15} 139 ${182 - i * 6} 250 ${20 + i * 9}`}
              />
            ))}
          </svg>
          <div className="connection">
            <span className={error ? 'offline' : loading ? 'connecting' : ''} />
            {error ? 'Connection failed' : loading ? 'Loading data' : 'CAP connected'}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>
      </aside>
      <main>
        {error ? (
          <section className="panel empty" role="alert">
            <h2>Unable to load workspace</h2>
            <p>{error}</p>
            <button className="button" onClick={() => void load()}>
              Try again
            </button>
          </section>
        ) : data ? (
          <Page key={route} data={data} onChange={load} onEnroll={setInitial} />
        ) : (
          <div className="empty" role="status">
            <LoaderCircle className="spin" /> Loading workspace…
          </div>
        )}
      </main>
      {data && initial && (
        <EnrollmentDialog
          data={data}
          initial={initial}
          onClose={() => setInitial(undefined)}
          onChange={load}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}
    </>
  );
}

export default App;
