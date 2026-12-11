import './App.css'

function Zaglavlje() {
  const putanja = window.location.pathname

  function klasa(p) {
    return 'nav-link' + (putanja === p ? ' aktivan' : '')
  }

  return (
    <header className="zaglavlje">
      <div className="zaglavlje-sadrzaj">
        <a className="logo" href="/">
          My Doodle
        </a>
        <nav className="nav">
          <a className={klasa('/moje_ankete')} href="/moje_ankete">
            Moje ankete
          </a>
          <a className={klasa('/registracija')} href="/registracija">
            Registracija
          </a>
          <a className="gumb gumb-mali" href="/anketa">
            Kreiraj anketu
          </a>
        </nav>
      </div>
    </header>
  )
}

export default Zaglavlje
