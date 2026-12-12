import './App.css'
import { dohvatiKorisnika, odjava } from './auth.js'

function Zaglavlje() {
  const putanja = window.location.pathname
  const korisnik = dohvatiKorisnika()

  function klasa(p) {
    return 'nav-link' + (putanja === p ? ' aktivan' : '')
  }

  function odjaviSe() {
    odjava()
    window.location.href = '/'
  }

  return (
    <header className="zaglavlje">
      <div className="zaglavlje-sadrzaj">
        <a className="logo" href="/">
          My Doodle
        </a>
        <nav className="nav">
          {korisnik ? (
            <>
              <a className={klasa('/moje_ankete')} href="/moje_ankete">
                Moje ankete
              </a>
              <span className="korisnik-ime">{korisnik.ime}</span>
              <button type="button" className="nav-link nav-gumb" onClick={odjaviSe}>
                Odjava
              </button>
            </>
          ) : (
            <>
              <a className={klasa('/prijava')} href="/prijava">
                Prijava
              </a>
              <a className={klasa('/registracija')} href="/registracija">
                Registracija
              </a>
            </>
          )}
          <a className="gumb gumb-mali" href="/anketa">
            Kreiraj anketu
          </a>
        </nav>
      </div>
    </header>
  )
}

export default Zaglavlje