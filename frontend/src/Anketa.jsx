import './App.css'
import Kalendar from './Kalendar.jsx'
import VrijemeOdabir from './VrijemeOdabir.jsx'
import { dohvatiKorisnika, dohvatiToken, odjava } from './auth.js'
import { api } from './api.js'

import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import { useState } from 'react'

dayjs.extend(utc)
dayjs.extend(timezone)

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
  const [sakrijGlasove, setSakrijGlasove] = useState(false)
  const [akoMora, setAkoMora] = useState(false)
  const [imaRok, setImaRok] = useState(false)
  const [rok, setRok] = useState('')
  const [obaveznaPrijava, setObaveznaPrijava] = useState(false)
  const [vremenskaZona, setVremenskaZona] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {
      return 'Europe/Zagreb'
    }
  })
  const vremenskeZone = Intl.supportedValuesOf('timeZone')

  function dodajTermin() {
    setGreska('')
    if (!datum) {
      setGreska('Odaberi datum u kalendaru.')
      return
    }

    const pocetak = dayjs.tz(datum + 'T' + od, vremenskaZona)
    const kraj = dayjs.tz(datum + 'T' + doVremena, vremenskaZona)

    if (!kraj.isAfter(pocetak)) {
      setGreska('Kraj termina mora biti nakon početka.')
      return
    }
    setTermini([
      ...termini,
      {
        vrijeme_pocetka: pocetak.toISOString(),
        vrijeme_kraja: kraj.toISOString(),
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

    let rokIso = null
    if (imaRok) {
      if (!rok) return setGreska('Odaberi datum i vrijeme roka za glasanje.')
      const r = dayjs.tz(rok, vremenskaZona)
      if (!r.isAfter(dayjs())) return setGreska('Rok za glasanje mora biti u budućnosti.')
      rokIso = r.toISOString()
    }
    const postavke = {
      sakrij_glasove: sakrijGlasove,
      ako_mora: akoMora,
      rok: rokIso,
      obavezna_prijava: obaveznaPrijava,
    }

    const { ok, status, podaci } = await api('/api/ankete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + dohvatiToken(),
      },
      body: JSON.stringify({ naslov, lokacija, opis, termini, postavke }),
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
      hourCycle: formatVremena === '12h' ? 'h12' : 'h23',
      timeZone: vremenskaZona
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
            vremenskaZona={vremenskaZona}
          />

          <p className="meta">
            {datum
              ? 'Odabrani datum: ' + datum.split('-').reverse().join('.')
              : 'Odaberi datum u kalendaru, zatim odaberi vrijeme termina.'}
          </p>

          <div className="postavke-vremena">
            <div className="polje">
              <label htmlFor="vremenska-zona">Vremenska zona</label>
              <select
                id="vremenska-zona"
                className="unos"
                value={vremenskaZona}
                onChange={(z) => setVremenskaZona(z.target.value)}
              >
                {[...new Set([vremenskaZona, ...vremenskeZone])].map((zona) => (
                  <option key={zona} value={zona}>
                    {zona}
                  </option>
                ))}
              </select>
            </div>

            <div className="polje">
              <span className="polje-oznaka">Format vremena</span>
              <div className="prekidac" role="group" aria-label="Format vremena">
                <button
                  type="button"
                  aria-pressed={formatVremena === '24h'}
                  onClick={() => setFormatVremena('24h')}
                >
                  24h
                </button>
                <button
                  type="button"
                  aria-pressed={formatVremena === '12h'}
                  onClick={() => setFormatVremena('12h')}
                >
                  AM/PM
                </button>
              </div>
            </div>
          </div>

          <div className="odabir-termina">
            <div className="polje">
              <span className="polje-oznaka">Od</span>
              <VrijemeOdabir
                oznaka="Početak"
                vrijednost={od}
                onPromjena={setOd}
                format12={formatVremena === '12h'}
              />
            </div>

            <span className="crtica">–</span>

            <div className="polje">
              <span className="polje-oznaka">Do</span>
              <VrijemeOdabir
                oznaka="Kraj"
                vrijednost={doVremena}
                onPromjena={setDoVremena}
                format12={formatVremena === '12h'}
              />
            </div>

            <button type="button" className="gumb" onClick={dodajTermin} disabled={!datum}>
              + Dodaj termin
            </button>
          </div>

          {termini.length === 0 ? (
            <p className="postavka-prazna" style={{ marginTop: 16 }}>Još nema dodanih termina.</p>
          ) : (
            <ul className="termini-lista">
              {termini.map((t, i) => (
                <li className="termin-stavka" key={i}>
                  <span>
                    {new Date(t.vrijeme_pocetka).toLocaleDateString('hr-HR', { timeZone: vremenskaZona })}{' '}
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
          <label className="opcija">
            <input type="checkbox" checked={sakrijGlasove} onChange={(e) => setSakrijGlasove(e.target.checked)} />
            <span>
              <strong>Sakrij glasove drugih sudionika</strong>
              <small>Sudionici vide samo svoj odabir. Rezultate vidiš samo ti.</small>
            </span>
          </label>

          <label className="opcija">
            <input type="checkbox" checked={akoMora} onChange={(e) => setAkoMora(e.target.checked)} />
            <span>
              <strong>Dodaj odgovor „Ako mora”</strong>
              <small>Uz „Može” i „Ne može” sudionici mogu označiti da im termin odgovara samo ako treba.</small>
            </span>
          </label>

          <label className="opcija">
            <input type="checkbox" checked={obaveznaPrijava} onChange={(e) => setObaveznaPrijava(e.target.checked)} />
            <span>
              <strong>Glasanje samo za prijavljene</strong>
              <small>Sudionici moraju imati račun. Svatko može glasati samo jednom, a ime se uzima s računa.</small>
            </span>
          </label>

          <label className="opcija">
            <input type="checkbox" checked={imaRok} onChange={(e) => setImaRok(e.target.checked)} />
            <span>
              <strong>Rok za glasanje</strong>
              <small>Nakon roka se anketa automatski zatvara ({vremenskaZona}).</small>
            </span>
          </label>
          {imaRok && (
            <input
              className="unos opcija-unos"
              type="datetime-local"
              aria-label="Rok za glasanje"
              value={rok}
              onChange={(e) => setRok(e.target.value)}
            />
          )}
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