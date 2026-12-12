import { useEffect, useState } from 'react'
import './App.css'
import { dohvatiKorisnika, dohvatiToken, odjava } from './auth.js'
import { api } from './api.js'

function Moje_ankete() {
  const korisnik = dohvatiKorisnika()
  const [ankete, setAnkete] = useState(null)
  const [greska, setGreska] = useState('')

  useEffect(() => {
    if (!korisnik) return

    async function ucitaj() {
      const { ok, status, podaci } = await api('/api/moje-ankete', {
        headers: { Authorization: 'Bearer ' + dohvatiToken() },
      })

      if (status === 401) {
        odjava()
        window.location.href = '/prijava'
        return
      }

      if (!ok) return setGreska(podaci.greska)
      setAnkete(podaci)
    }

    ucitaj()
  }, [])

  if (!korisnik) {
    return (
      <main className="stranica">
        <h1>Moje ankete</h1>
        <p className="obavijest">Za pregled svojih anketa moraš biti prijavljen.</p>
        <div className="obrazac-akcije">
          <a className="gumb" href="/prijava">Prijava</a>
          <a className="gumb gumb-sporedni" href="/registracija">Registracija</a>
        </div>
      </main>
    )
  }

  return (
    <main className="stranica">
      <h1>Moje ankete</h1>
      <p className="meta">Ankete koje je kreirao {korisnik.ime} {korisnik.prezime}.</p>

      {greska && <p className="poruka-greske" role="alert">{greska}</p>}
      {!ankete && !greska && <p className="meta">Učitavanje...</p>}

      {ankete && ankete.length === 0 && (
        <p className="obavijest" style={{ marginTop: 20 }}>Nemaš nijednu anketu.</p>
      )}

      <ul className="lista-anketa">
        {ankete?.map((a) => (
          <li className="anketa-stavka" key={a.anketa_id}>
            <div>
              <h2>{a.naslov}</h2>
              <p>
                {a.lokacija && a.lokacija + ' · '}broj glasova: {a.broj_glasova}
              </p>
            </div>
            <div className="anketa-stavka-gumbi">
              <a className="gumb gumb-mali" href={'/pregled?id=' + a.anketa_id}>
                Pregled
              </a>
              <a className="gumb gumb-sporedni gumb-mali" href={'/ankete/' + a.anketa_id}>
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