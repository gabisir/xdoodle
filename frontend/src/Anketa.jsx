import './App.css'
import Kalendar from './Kalendar.jsx'
import VrijemeOdabir from './VrijemeOdabir.jsx'
import { dohvatiKorisnika, dohvatiToken, odjava } from './auth.js'
import { api } from './api.js'

import { useState } from 'react'

function Anketa() {
  const korisnik = dohvatiKorisnika()

  const [naslov, setNaslov] = useState('')
  const [lokacija, setLokacija] = useState('')
  const [opis, setOpis] = useState('')
  const [datum, setDatum] = useState('')
  const [od, setOd] = useState('10:00')
  const [doVremena, setDoVremena] = useState('11:00')
  const [termini, setTermini] = useState([])
  const [greska, setGreska] = useState('')
  const [formatVremena, setFormatVremena] = useState('24h')

  function dodajTermin() {
    setGreska('')
    if (!datum) {
      setGreska('Odaberi datum u kalendaru.')
      return
    }
    if (doVremena <= od) {
      setGreska('Kraj termina mora biti nakon početka.')
      return
    }
    setTermini([
      ...termini,
      {
        vrijeme_pocetka: new Date(datum + 'T' + od).toISOString(),
        vrijeme_kraja: new Date(datum + 'T' + doVremena).toISOString(),
      },
    ])
  }

  function ukloniTermin(indeks) {
    setTermini(termini.filter((t, i) => i !== indeks))
  }

  async function kreiraj(event) {
    event.preventDefault()
    setGreska('')

    if (termini.length === 0) {
      setGreska('Dodaj barem jedan termin.')
      return
    }

    const { ok, status, podaci } = await api('/api/ankete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + dohvatiToken(),
      },
      body: JSON.stringify({ naslov, lokacija, opis, termini }),
    })

    if (status === 401) {
      odjava()
      window.location.href = '/prijava'
      return
    }

    if (!ok) return setGreska(podaci.greska)

    window.location.href = '/pregled?id=' + podaci.anketa_id
  }

  function prikaziVrijeme(vrijeme) {
    return new Date(vrijeme).toLocaleTimeString(
      formatVremena === '12h' ? 'en-US' : 'hr-HR', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: formatVremena === '12h' ? 'h12' : 'h23'
    })
  }

  if (!korisnik) {
    return (
      <main className="stranica">
        <h1>Kreiraj anketu</h1>
        <p className="obavijest">Za kreiranje ankete moraš biti prijavljen.</p>
        <div className="obrazac-akcije">
          <a className="gumb" href="/prijava">Prijava</a>
          <a className="gumb gumb-sporedni" href="/registracija">Registracija</a>
        </div>
      </main>
    )
  }

  return (
    <main className="stranica">
      <h1>Kreiraj anketu</h1>
      <p className="meta">Unesi osnovne podatke, odaberi termine i podijeli poveznicu sa sudionicima.</p>

      <form className="obrazac" onSubmit={kreiraj}>
        <section className="kartica">
          <h2>Osnovni podaci</h2>

          <p className="meta">
            Organizator: {korisnik.ime} {korisnik.prezime} ({korisnik.email})
          </p>

          <label htmlFor="anketa-question">Naziv</label>
          <input
            id="anketa-question"
            className="unos"
            type="text"
            placeholder="npr. Sastanak tima"
            value={naslov}
            onChange={(e) => setNaslov(e.target.value)}
            required
          />

          <label htmlFor="anketa-option-one">Lokacija</label>
          <input
            id="anketa-option-one"
            className="unos"
            type="text"
            placeholder="Gdje će se događaj održati?"
            value={lokacija}
            onChange={(e) => setLokacija(e.target.value)}
          />

          <label htmlFor="anketa-option-two">Opis</label>
          <textarea
            id="anketa-option-two"
            className="unos"
            placeholder="Dodatne informacije za sudionike"
            value={opis}
            onChange={(e) => setOpis(e.target.value)}
          />
        </section>

        <section className="kartica">
          <h2>Termini</h2>

          <Kalendar
            odabraniDatum={datum}
            onOdabirDatuma={(noviDatum) => setDatum(noviDatum)}
            termini={termini}
          />

          <p className="meta">
            {datum
              ? 'Odabrani datum: ' + datum.split('-').reverse().join('.')
              : 'Odaberi datum u kalendaru, zatim odaberi vrijeme termina.'}
          </p>

          <label htmlFor="format-vremena">Format vremena</label>
          <select
            id="format-vremena"
            className="unos"
            value={formatVremena}
            onChange={(f) => setFormatVremena(f.target.value)}
          >
            <option value="24h">24-satni</option>
            <option value="12h">AM/PM</option>
          </select>

          <div className="vremena-red">
            <span>Od:</span>
            <VrijemeOdabir
              oznaka="Početak"
              vrijednost={od}
              onPromjena={setOd}
              format12={formatVremena === '12h'}
            />

            <span>Do:</span>
            <VrijemeOdabir
              oznaka="Kraj"
              vrijednost={doVremena}
              onPromjena={setDoVremena}
              format12={formatVremena === '12h'}
            />

            <button type="button" className="gumb gumb-sporedni" onClick={dodajTermin}>
              Dodaj termin
            </button>
          </div>

          {termini.length === 0 ? (
            <p className="postavka-prazna" style={{ marginTop: 16 }}>Još nema dodanih termina.</p>
          ) : (
            <ul className="termini-lista">
              {termini.map((t, i) => (
                <li className="termin-stavka" key={i}>
                  <span>
                    {new Date(t.vrijeme_pocetka).toLocaleDateString('hr-HR')}{' '}
                    {prikaziVrijeme(t.vrijeme_pocetka)}{' - '}{prikaziVrijeme(t.vrijeme_kraja)}
                  </span>
                  <button type="button" className="gumb-tekst" onClick={() => ukloniTermin(i)}>
                    Ukloni
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartica">
          <h2>Dodatne opcije</h2>
          <p className="postavka-prazna">Dodatne opcije ankete bit će dostupne uskoro.</p>
        </section>

        {greska && <p className="poruka-greske" role="alert">{greska}</p>}

        <div className="obrazac-akcije">
          <button type="submit" className="gumb">
            Kreiraj anketu
          </button>
        </div>
      </form>
    </main>
  )
}

export default Anketa