import { useState } from 'react'
import './App.css'
import { api } from './api.js'

const zone = Intl.supportedValuesOf('timeZone')
const zadanaZona = Intl.DateTimeFormat().resolvedOptions().timeZone

function Registracija() {
  const [forma, setForma] = useState({
    ime: '',
    prezime: '',
    email: '',
    vremenska_zona: zadanaZona,
    lozinka: '',
  })
  const [greska, setGreska] = useState('')
  const [poruka, setPoruka] = useState('')

  function promijeni(e) {
    setForma({ ...forma, [e.target.name]: e.target.value })
  }

  async function posalji(event) {
    event.preventDefault()
    setGreska('')
    setPoruka('')

    const { ok, podaci } = await api('/api/korisnici', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forma),
    })
    if (!ok) return setGreska(podaci.greska)

    setPoruka('Račun je napravljen.')
    setForma({ ...forma, lozinka: '' })
  }

  return (
    <main className="stranica">
      <h1>Registracija</h1>
      <p className="meta">Napravi račun da možeš upravljati svojim anketama.</p>

      <form className="kartica obrazac" onSubmit={posalji}>
        <label htmlFor="reg-ime">Ime</label>
        <input id="reg-ime" className="unos" name="ime" value={forma.ime} onChange={promijeni} required />

        <label htmlFor="reg-prezime">Prezime</label>
        <input id="reg-prezime" className="unos" name="prezime" value={forma.prezime} onChange={promijeni} required />

        <label htmlFor="reg-email">Email</label>
        <input id="reg-email" className="unos" name="email" type="email" value={forma.email} onChange={promijeni} required />

        <label htmlFor="reg-zona">Vremenska zona</label>
        <select id="reg-zona" className="unos" name="vremenska_zona" value={forma.vremenska_zona} onChange={promijeni}>
          {zone.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>

        <label htmlFor="reg-lozinka">Lozinka (min. 4 znakova)</label>
        <input
          id="reg-lozinka"
          className="unos"
          name="lozinka"
          type="password"
          minLength={4}
          value={forma.lozinka}
          onChange={promijeni}
          required
        />

        {greska && <p className="poruka-greske" role="alert">{greska}</p>}
        {poruka && (
          <p className="poruka-uspjeha" role="status">
            {poruka} <a href="/prijava">Prijavi se</a>
          </p>
        )}

        <div className="obrazac-akcije">
          <button className="gumb" type="submit">Napravi račun</button>
        </div>
      </form>
    </main>
  )
}

export default Registracija