import { useEffect, useState } from 'react'
import './App.css'
import { api } from './api.js'
import { formatirajTermin, terminTekst, inicijal, rokTekst, zaglavljaPrijave } from './format.js'

function Pregled({ anketaId }) {
  const [anketa, setAnketa] = useState(null)
  const [greska, setGreska] = useState('')
  const [kopirano, setKopirano] = useState(false)

  const poveznica = window.location.origin + '/ankete/' + anketaId

  async function ucitajAnketu() {
    const { ok, podaci } = await api('/api/ankete/' + anketaId, { headers: zaglavljaPrijave() })
    if (!ok) return setGreska(podaci.greska)
    setAnketa(podaci)
  }

  useEffect(() => {
    ucitajAnketu()
  }, [anketaId])

  async function kopiraj() {
    try {
      await navigator.clipboard.writeText(poveznica)
      setKopirano(true)
      setTimeout(() => setKopirano(false), 2000)
    } catch {
    }
  }

  if (greska) {
    return (
      <main className="stranica">
        <p className="poruka-greske" role="alert">{greska}</p>
      </main>
    )
  }
  if (!anketa) {
    return (
      <main className="stranica">
        <p className="meta">Učitavanje...</p>
      </main>
    )
  }

  const odgovorDa = anketa.odgovori[0]?.anketa_odgovor_id
  const odgovorAko = anketa.odgovori[2]?.anketa_odgovor_id
  const aktivna = anketa.status_id === 'ACTIVE'
  const ukupno = anketa.sudionici.length
  const postavke = anketa.postavke || {}

  function odgovor(sudionik, terminId) {
    return sudionik.glasovi.find((g) => g.termin_id === terminId)?.anketa_odgovor_id
  }

  function moze(sudionik, terminId) {
    return odgovor(sudionik, terminId) === odgovorDa
  }

  const rezultati = anketa.termini.map((termin) => {
    const imena = anketa.sudionici.filter((s) => moze(s, termin.termin_id)).map((s) => s.ime)
    const imenaAko = odgovorAko
      ? anketa.sudionici.filter((s) => odgovor(s, termin.termin_id) === odgovorAko).map((s) => s.ime)
      : []
    return { termin, imena, imenaAko, broj: imena.length }
  })
  const najvise = Math.max(0, ...rezultati.map((r) => r.broj))

  return (
    <main className="stranica siroka">
      <section className="kartica">
        <h1>{anketa.naslov}</h1>
        <p>
          <span className={aktivna ? 'znacka znacka-uspjeh' : 'znacka znacka-neaktivna'}>
            {aktivna ? 'Aktivna' : anketa.status_id === 'CLOSED' ? 'Zatvorena' : anketa.status_id}
          </span>{' '}
          {postavke.sakrij_glasove && <span className="znacka">Glasovi skriveni</span>}{' '}
          {odgovorAko && <span className="znacka">„Ako mora”</span>}{' '}
          {postavke.obavezna_prijava && <span className="znacka">Samo prijavljeni</span>}
        </p>
        {postavke.rok && (
          <p className="meta">
            {aktivna ? 'Glasanje traje do: ' : 'Glasanje je završilo: '}
            {rokTekst(postavke.rok)}
          </p>
        )}
        {anketa.lokacija && <p className="meta">Lokacija: {anketa.lokacija}</p>}
        {anketa.opis && <p>{anketa.opis}</p>}
      </section>

      <section className="kartica">
        <h2>Podijeli anketu</h2>
        <p className="meta">Pošalji ovu poveznicu sudionicima da mogu glasati.</p>
        <div className="red-forma">
          <input
            className="unos"
            type="text"
            readOnly
            value={poveznica}
            aria-label="Poveznica ankete"
            onFocus={(e) => e.target.select()}
          />
          <button type="button" className="gumb" onClick={kopiraj}>
            {kopirano ? 'Kopirano!' : 'Kopiraj poveznicu'}
          </button>
          <a className="gumb gumb-sporedni" href={'/ankete/' + anketaId}>
            Otvori glasanje
          </a>
        </div>
      </section>

      <section className="kartica">
        <h2>Rezultati{!anketa.glasovi_skriveni && ` (${ukupno} ${ukupno === 1 ? 'sudionik' : 'sudionika'})`}</h2>

        {anketa.glasovi_skriveni ? (
          <p className="obavijest">Organizator je sakrio glasove. Rezultate vidi samo on.</p>
        ) : ukupno === 0 ? (
          <p className="postavka-prazna">Još nitko nije glasao.</p>
        ) : (
          rezultati.map(({ termin, imena, imenaAko, broj }) => {
            const najbolji = najvise > 0 && broj === najvise
            return (
              <div className={najbolji ? 'rezultat najbolji' : 'rezultat'} key={termin.termin_id}>
                <div className="rezultat-glava">
                  <span className="rezultat-termin">{terminTekst(termin)}</span>
                  <span>
                    {najbolji && <span className="znacka znacka-uspjeh">Najbolji termin</span>}{' '}
                    <strong>{broj}/{ukupno}</strong>
                  </span>
                </div>
                <div className="traka" aria-hidden="true">
                  <div className="traka-popuna" style={{ width: (broj / ukupno) * 100 + '%' }} />
                </div>
                <div className="rezultat-imena">
                  {imena.length > 0 ? 'Mogu: ' + imena.join(', ') : 'Nitko ne može'}
                  {imenaAko.length > 0 && ' · Ako mora: ' + imenaAko.join(', ')}
                </div>
              </div>
            )
          })
        )}
      </section>

      <section className="kartica">
        <h2>Odgovori sudionika</h2>
        {anketa.glasovi_skriveni ? (
          <p className="postavka-prazna">Odgovori su skriveni.</p>
        ) : ukupno === 0 ? (
          <p className="postavka-prazna">Odgovori će se pojaviti čim netko glasa.</p>
        ) : (
          <div className="tablica-omotac">
            <table className="glasovi">
              <thead>
                <tr>
                  <th scope="col">Sudionik</th>
                  {anketa.termini.map((termin) => {
                    const t = formatirajTermin(termin)
                    return (
                      <th key={termin.termin_id} scope="col">
                        <span className="tz-dan">{t.dan}</span>
                        <span className="tz-datum">{t.datum}</span>
                        <span className="tz-vrijeme">{t.vrijeme}</span>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {anketa.sudionici.map((sudionik) => (
                  <tr key={sudionik.sudionik_id}>
                    <th scope="row">
                      <span className="avatar">{inicijal(sudionik.ime)}</span>
                      {sudionik.ime}
                    </th>
                    {anketa.termini.map((termin) => {
                      const o = odgovor(sudionik, termin.termin_id)
                      return (
                        <td key={termin.termin_id}>
                          {o === odgovorDa ? (
                            <span className="glas-da" role="img" aria-label="Može">✓</span>
                          ) : odgovorAko && o === odgovorAko ? (
                            <span className="glas-ako" role="img" aria-label="Ako mora">~</span>
                          ) : (
                            <span className="glas-ne" role="img" aria-label="Ne može">✗</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="obrazac-akcije">
          <button type="button" className="gumb gumb-sporedni gumb-mali" onClick={ucitajAnketu}>
            Osvježi rezultate
          </button>
        </div>
      </section>
    </main>
  )
}

export default Pregled