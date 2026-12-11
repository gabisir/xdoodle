import './App.css'
import Kalendar from './Kalendar.jsx'
import { TimePicker } from 'antd'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import { useState } from 'react'

dayjs.extend(utc)
dayjs.extend(timezone)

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
  const [vremenskaZona, setVremenskaZona] = useState( () => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {
      return 'Europe/Zagreb'
    }
  })
  const vremenskeZone = Intl.supportedValuesOf('timeZone')

  function dodajTermin() {
    setGreska('')
    if (!datum || !od || !doVremena) return

    const pocetak = dayjs.tz(`${datum}T${od}`, vremenskaZona)
    const kraj = dayjs.tz(`${datum}T${doVremena}`, vremenskaZona)

    if (!kraj.isAfter(pocetak)) {
      setGreska("Kraj termina mora biti nakon početka.")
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

  async function kreiraj(event) {
    event.preventDefault()
    setGreska('')

    const res = await fetch('/api/ankete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email_organizatora: email, naslov, lokacija, opis, termini }),
    })
    const podaci = await res.json()
    if (!res.ok) return setGreska(podaci.greska)

    window.location.href = `/glasanje?id=${podaci.anketa_id}`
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

  return (
    <main className="anketa-page">
      <a className="back-link" href="/">
        &larr; Natrag na aplikaciju
      </a>
      <h1>Kreiraj anketu</h1>
      <form className="anketa-form" onSubmit={kreiraj}>
        {/* privremeno dok nema prijave */}
        <label htmlFor="anketa-email">Tvoj email (organizator):</label>
        <input
          id="anketa-email"
          type="email"
          placeholder="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="anketa-question">Naziv:</label>
        <input
          id="anketa-question"
          type="text"
          placeholder="Naziv"
          value={naslov}
          onChange={(e) => setNaslov(e.target.value)}
          required
        />

        <label htmlFor="anketa-option-one">Opcije: </label>
        <input
          id="anketa-option-one"
          type="text"
          placeholder="upisi lokaciju"
          value={lokacija}
          onChange={(e) => setLokacija(e.target.value)}
        />
        <input
          id="anketa-option-two"
          type="text"
          placeholder="dodatan opis"
          value={opis}
          onChange={(e) => setOpis(e.target.value)}
        />

        
        <Kalendar 
          odabraniDatum={datum} 
          onOdabirDatuma={ (noviDatum) => {
            setDatum(noviDatum)
            if (!od) setOd('10:00')
            if (!doVremena) setDoVremena('11:00')
          }} 
          termini={termini} 
          vremenskaZona={vremenskaZona}
        />

        <p>
          { datum ? `Odabrani datum: ${datum.split('-').reverse().join('.')}`
          : 'Odaberi datum u kalendaru, zatim unesi vrijeme termina.'}
        </p>

        <label htmlFor='vremenska-zona'>Vremenska zona: </label>
        <select
          id='vremenska-zona'
          value={vremenskaZona}
          onChange={ (z) => setVremenskaZona(z.target.value)}
        >
          {[...new Set([vremenskaZona, ...vremenskeZone])].map( (zona) => (
            <option key={zona} value={zona}>
              {zona}
            </option>
          ))}
        </select>

          <label htmlFor='format-vremena'>Format vremena: </label>
          <select
            id='format-vremena'
            value={formatVremena}
            onChange={ (f) => setFormatVremena(f.target.value)}
          >
            <option value="24h">24-satni</option>
            <option value="12h">AM/PM</option>
          </select>

        <span>Od: </span>
        <TimePicker
          value={od ? dayjs(`2000-01-01T${od}`) : null}
          onChange={ (vrijeme) => setOd(vrijeme ? vrijeme.format('HH:mm') : '') }
          format={formatVremena === '12h' ? 'hh:mm A' : 'HH:mm'}
          use12Hours={formatVremena === '12h'}
          needConfirm={false}
        />
        
        <span>Do: </span>
        <TimePicker
          value={doVremena ? dayjs(`2000-01-01T${doVremena}`) : null}
          onChange={ (vrijeme) => setDoVremena(vrijeme ? vrijeme.format('HH:mm') : '') }
          format={formatVremena === '12h' ? 'hh:mm A' : 'HH:mm'}
          use12Hours={formatVremena === '12h'}
          needConfirm={false}
        />

        <button type="button" onClick={dodajTermin}>
          Dodaj termin
        </button>

        <ul>
          {termini.map((t, i) => (
            <li key={i}>
              {new Date(t.vrijeme_pocetka).toLocaleDateString('hr-HR', {timeZone: vremenskaZona})}{' '}
              {prikaziVrijeme(t.vrijeme_pocetka)}{' - '}{prikaziVrijeme(t.vrijeme_kraja)}
            </li>
          ))}
        </ul>

        <div>DIV ZA DODATNE OPCIJE ANKETE</div>

        <button type="submit" className="anketa-submit">
          Kreiraj anketu
        </button>
        {greska && <p className="poruka-greske" role="alert">{greska}</p>}
      </form>
    </main>
  )
}

export default Anketa
