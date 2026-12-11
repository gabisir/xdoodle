import './App.css'
import Kalendar from './Kalendar.jsx'

import { TimePicker } from 'antd'
import dayjs from 'dayjs'

import { useState } from 'react'

function Anketa() {
  const [email, setEmail] = useState('')
  const [naslov, setNaslov] = useState('')
  const [lokacija, setLokacija] = useState('')
  const [opis, setOpis] = useState('')
  const [datum, setDatum] = useState('')
  const [od, setOd] = useState('')
  const [doVremena, setDoVremena] = useState('')
  const [termini, setTermini] = useState([])
  const [greska, setGreska] = useState('')
  const [formatVremena, setFormatVremena] = useState('24h')

  function dodajTermin() {
    setGreska('')
    if (!datum || !od || !doVremena) {
      setGreska('Odaberi datum u kalendaru i vrijeme početka i kraja.')
      return
    }
    if (doVremena <= od) {
      setGreska('Kraj termina mora biti nakon početka.')
      return
    }
    setTermini([
      ...termini,
      {
        vrijeme_pocetka: new Date('${datum}T${od}').toISOString(),
        vrijeme_kraja: new Date('${datum}T${doVremena}').toISOString(),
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

    const res = await fetch('/api/ankete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email_organizatora: email, naslov, lokacija, opis, termini }),
    })
    const podaci = await res.json()
    if (!res.ok) return setGreska(podaci.greska)

    window.location.href = '/pregled?id=${podaci.anketa_id}'
  }

  function prikaziVrijeme(vrijeme) {
    return new Date(vrijeme).toLocaleTimeString(
      formatVremena === '12h' ? 'en-US' : 'hr-HR', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: formatVremena === '12h' ? 'h12' : 'h23'
    })
  }

  return (
    <main className="stranica">
      <h1>Kreiraj anketu</h1>
      <p className="meta">Unesi osnovne podatke, odaberi termine i podijeli poveznicu sa sudionicima.</p>

      <form className="obrazac" onSubmit={kreiraj}>
        <section className="kartica">
          <h2>Osnovni podaci</h2>

          <label htmlFor="anketa-email">Tvoj email (organizator)</label>
          <input
            id="anketa-email"
            className="unos"
            type="email"
            placeholder="ime@primjer.hr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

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
            onOdabirDatuma={(noviDatum) => {
              setDatum(noviDatum)
              if (!od) setOd('10:00')
              if (!doVremena) setDoVremena('11:00')
            }}
            termini={termini}
          />

          <p className="meta">
            {datum
              ? `Odabrani datum: ${datum.split('-').reverse().join('.')}`
              : 'Odaberi datum u kalendaru, zatim unesi vrijeme termina.'}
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
            <TimePicker
              value={od ? dayjs('2000-01-01T${od}') : null}
              onChange={(vrijeme) => setOd(vrijeme ? vrijeme.format('HH:mm') : '')}
              format={formatVremena === '12h' ? 'hh:mm A' : 'HH:mm'}
              use12Hours={formatVremena === '12h'}
              needConfirm={false}
            />

            <span>Do:</span>
            <TimePicker
              value={doVremena ? dayjs('2000-01-01T${doVremena}') : null}
              onChange={(vrijeme) => setDoVremena(vrijeme ? vrijeme.format('HH:mm') : '')}
              format={formatVremena === '12h' ? 'hh:mm A' : 'HH:mm'}
              use12Hours={formatVremena === '12h'}
              needConfirm={false}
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
