import './App.css'
import Zaglavlje from './Zaglavlje.jsx'
import Pocetna from './Pocetna.jsx'
import Anketa from './Anketa.jsx'
import Glasanje from './Glasanje.jsx'
import Pregled from './Pregled.jsx'
import Moje_ankete from './Moje_ankete.jsx'
import Registracija from './Registracija.jsx'
import Prijava from './Prijava.jsx'

function odaberiStranicu() {
  const putanja = window.location.pathname
  const parametri = new URLSearchParams(window.location.search)

  const anketaUrl = putanja.match(/^\/ankete\/(\d+)\/?$/)
  if (anketaUrl) return <Glasanje anketaId={anketaUrl[1]} />

  if (putanja === '/anketa') return <Anketa />
  if (putanja === '/glasanje') return <Glasanje anketaId={parametri.get('id') || 1} />
  if (putanja === '/pregled') return <Pregled anketaId={parametri.get('id') || 1} />
  if (putanja === '/moje_ankete') return <Moje_ankete />
  if (putanja === '/registracija') return <Registracija />
  if (putanja === '/prijava') return <Prijava />

  return <Pocetna />
}

function App() {
  return (
    <>
      <Zaglavlje />
      {odaberiStranicu()}
    </>
  )
}

export default App