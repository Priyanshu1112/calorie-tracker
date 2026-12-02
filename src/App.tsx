import Components from './pages/Dev/Components';

export default function App() {
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('dev') === 'components') {
    return <Components />;
  }
  return <h1 className="text-2xl">Physique Coach</h1>;
}
