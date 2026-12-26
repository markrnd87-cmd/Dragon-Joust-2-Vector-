import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {preloadJrpgSprites} from './game/vectorArt/jrpgSpriteEngine';

preloadJrpgSprites();

createRoot(document.getElementById('root')!).render(<App />);
