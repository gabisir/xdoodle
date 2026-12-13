import { useState } from 'react'
import './App.css'
import { spremiPrijavu } from './auth.js'
import { api } from './api.js'

function Prijava() {
  const [email, setEmail] = useState('')
  const [lozinka, setLozinka] = useState('')
  const [greska, setGreska] = useState('')

  async function posalji(event) {
    event.preventDefault()
    setGreska('')

    const { ok, podaci } = await api('/api/prijava', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, lozinka }),
    })
    if (!ok) return setGreska(podaci.greska)

    spremiPrijavu(podaci.token, podaci.korisnik)
    const povratak = new URLSearchParams(window.location.search).get('povratak')
    window.location.href = povratak && povratak.startsWith('/') && !povratak.startsWith('//') ? povratak : '/moje_ankete'
  }

  return (
    <main className="stranica">
      <h1>Prijava</h1>
      <p className="meta">Prijavi se da možeš kreirati ankete i pregledavati svoje.</p>

      <form className="kartica obrazac" onSubmit={posalji}>
        <label htmlFor="prijava-email">Email</label>
        <input
          id="prijava-email"
          className="unos"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="prijava-lozinka">Lozinka</label>
        <input
          id="prijava-lozinka"
          className="unos"
          type="password"
          value={lozinka}
          onChange={(e) => setLozinka(e.target.value)}
          required
        />

        {greska && <p className="poruka-greske" role="alert">{greska}</p>}

        <div className="obrazac-akcije">
          <button className="gumb" type="submit">Prijavi se</button>
          <span className="meta">
            Nemaš račun? <a href="/registracija">Registriraj se</a>
          </span>
        </div>
      </form>
    </main>
  )
}

export default Prijava