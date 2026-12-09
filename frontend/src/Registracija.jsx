import { useState } from 'react'
import './App.css'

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

    const res = await fetch('/api/korisnici', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forma),
    })
    const podaci = await res.json()
    if (!res.ok) return setGreska(podaci.greska)

    setPoruka('Račun je napravljen')
    setForma({ ...forma, lozinka: '' })
  }

  return (
    <main className="moja-anketa-page">
      <a className="back-link" href="/">Natrag na aplikaciju</a>
      <h1>Registracija</h1>
      <form className="anketa-form" onSubmit={posalji}>
        <input name="ime" placeholder="Ime" value={forma.ime} onChange={promijeni} required />
        <input name="prezime" placeholder="Prezime" value={forma.prezime} onChange={promijeni} required />
        <input name="email" type="email" placeholder="Email" value={forma.email} onChange={promijeni} required />

        <select name="vremenska_zona" value={forma.vremenska_zona} onChange={promijeni}>
          {zone.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>

        <input
          name="lozinka"
          type="password"
          placeholder="Lozinka (min. 4 znakova)"
          minLength={4}
          value={forma.lozinka}
          onChange={promijeni}
          required
        />

        <button className="anketa-submit" type="submit">Napravi račun</button>
      </form>
      {greska && <p style={{ color: 'crimson' }}>{greska}</p>}
      {poruka && <p>{poruka}</p>}
    </main>
  )
}
export default Registracija
