import './app/globals.css';
import './landmark.css';

declare const __HAS_CITY_ASSETS__: boolean;
const root = document.getElementById('root')!;
const mode = new URLSearchParams(location.search).get('view');
if (mode === 'landmark' || (mode !== 'city' && !__HAS_CITY_ASSETS__)) {
  void import('./landmark').then(({ showLandmark }) => showLandmark(root));
} else {
  void Promise.all([import('react-dom/client'), import('./app/page')])
    .then(([{ createRoot }, { default: City }]) => createRoot(root).render(<City />));
}
