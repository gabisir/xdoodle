import { useState } from 'react'
import './App.css'

function Moje_ankete() {
  const [email, setEmail] = useState('') 
  const [ankete, setAnkete] = useState(null)

  async function ucitaj(event) {
    event.preventDefault()
    const res = await fetch('/api/korisnici/${encodeURIComponent(email)}/ankete')
    const podaci = await res.json()
    setAnkete(Array.isArray(podaci) ? podaci : [])
  }

  return (
    <main className="stranica">
      <h1>Moje ankete</h1>
      <p className="meta">Upiši svoj email da vidiš ankete koje si napravio.</p>

      <form className="red-forma" onSubmit={ucitaj}>
        <input
          className="unos"
          type="email"
          placeholder="Tvoj email"
          aria-label="Tvoj email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button className="gumb" type="submit">Prikaži</button>
      </form>

      {ankete && ankete.length === 0 && (
        <p className="obavijest" style={{ marginTop: 20 }}>Nemaš nijednu anketu.</p>
      )}

      <ul className="lista-anketa">
        {ankete?.map((a) => (
          <li className="anketa-stavka" key={a.anketa_id}>
            <div>
              <h2>{a.naslov}</h2>
              <p>
                {a.lokacija && '${a.lokacija} · '}broj glasova: {a.broj_glasova}
              </p>
            </div>
            <div className="anketa-stavka-gumbi">
              <a className="gumb gumb-mali" href={'/pregled?id=${a.anketa_id}'}>
                Pregled
              </a>
              <a className="gumb gumb-sporedni gumb-mali" href={'/ankete/${a.anketa_id}'}>
                Glasanje
              </a>
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default Moje_ankete
