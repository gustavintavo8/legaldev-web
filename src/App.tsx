import { useEffect } from 'react';
import Demo from './components/Demo';
import Footer from './components/Footer';
import Hero from './components/Hero';
import HowItWorks from './components/HowItWorks';
import Mcp from './components/Mcp';
import Nav from './components/Nav';
import Report from './components/Report';
import Shelf from './components/Shelf';
import { useAnalysis } from './hooks/useAnalysis';
import { useHealth } from './hooks/useHealth';

export default function App() {
  const analysis = useAnalysis();
  const { health, confirmOnline } = useHealth();

  // A real report came back: the server is up, even if /health was still waiting.
  const answered = analysis.state.kind === 'success' && !analysis.state.ejemplo;
  useEffect(() => {
    if (answered) confirmOnline();
  }, [answered, confirmOnline]);

  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <Nav />
      <main id="contenido" tabIndex={-1}>
        <Hero onExample={analysis.loadExample} />
        <Demo analysis={analysis} health={health} />
        <Report state={analysis.state} onExample={analysis.loadExample} />
        <HowItWorks />
        <Shelf />
        <Mcp />
      </main>
      <Footer />
    </>
  );
}
