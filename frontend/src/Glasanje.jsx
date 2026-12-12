import { useEffect, useState } from 'react'
import './App.css'
import { api } from './api.js'
import { formatirajTermin, inicijal } from './format.js'

function Glasanje({ anketaId }) {
  const [anketa, setAnketa] = useState(null)
  const [greska, setGreska] = useState('')
  const [greskaGlasanja, setGreskaGlasanja] = useState('')
  const [ime, setIme] = useState('')
  const [odabraniTermini, setOdabraniTermini] = useState([])
  const [uredujeGlas, setUredujeGlas] = useState(true)
  const [sudionikId, setSudionikId] = useState(null)

  async function ucitajAnketu() {
    const { ok, podaci } = await api('/api/ankete/' + anketaId)
    if (!ok) return setGreska(podaci.greska)
    setAnketa(podaci)
  }

  useEffect(() => {
    ucitajAnketu()
  }, [anketaId])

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
  const odgovorNe = anketa.odgovori[1]?.anketa_odgovor_id
  const aktivna = anketa.status_id === 'ACTIVE'

  function brojDa(terminId) {
    return anketa.sudionici.filter((s) =>
      s.glasovi.some((g) => g.termin_id === terminId && g.anketa_odgovor_id === odgovorDa),
    ).length
  }

  const najvise = Math.max(0, ...anketa.termini.map((t) => brojDa(t.termin_id)))

  function jeNajbolji(terminId) {
    return najvise > 0 && brojDa(terminId) === najvise
  }

  function promijeniTermin(id, oznacen) {
    setOdabraniTermini((trenutni) =>
      oznacen ? [...trenutni, id] : trenutni.filter((terminId) => terminId !== id),
    )
  }

  async function spremiGlas(event) {
    event.preventDefault()
    if (!ime.trim() || !aktivna) return
    setGreskaGlasanja('')

    const glasovi = anketa.termini
      .map((t) => ({
        termin_id: t.termin_id,
        anketa_odgovor_id: odabraniTermini.includes(t.termin_id) ? odgovorDa : odgovorNe,
      }))
      .filter((g) => g.anketa_odgovor_id)

    const { ok, podaci } = await api(
      sudionikId ? '/api/ankete/' + anketaId + '/glasovi/' + sudionikId : '/api/ankete/' + anketaId + '/glasovi',
      {
        method: sudionikId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ime, glasovi }),
      },
    )
    if (!ok) return setGreskaGlasanja(podaci.greska)

    if (!sudionikId) setSudionikId(podaci.sudionik_id)
    setUredujeGlas(false)
    ucitajAnketu()
  }

  const ostali = anketa.sudionici.filter((s) => s.sudionik_id !== sudionikId)

  return (
    <main className="stranica siroka">
      <section className="kartica">
        <h1>{anketa.naslov}</h1>
        {anketa.lokacija && <p className="meta">Lokacija: {anketa.lokacija}</p>}
        {anketa.opis && <p>{anketa.opis}</p>}
        {!aktivna && (
          <p className="obavijest" style={{ marginTop: 12 }}>
            Ova anketa više nije aktivna, glasanje je zatvoreno.
          </p>
        )}
      </section>

      <form className="kartica obrazac" onSubmit={spremiGlas}>
        <label htmlFor="glasanje-ime">Tvoje ime</label>
        <input
          id="glasanje-ime"
          className="unos"
          type="text"
          placeholder="Kako se zoveš?"
          value={ime}
          onChange={(e) => setIme(e.target.value)}
          readOnly={!uredujeGlas}
          required
        />

        <p className="polje-oznaka">Označi termine u koje možeš</p>

        <div className="tablica-omotac">
          <table className="glasovi">
            <thead>
              <tr>
                <th scope="col">Sudionik</th>
                {anketa.termini.map((termin) => {
                  const t = formatirajTermin(termin)
                  return (
                    <th
                      key={termin.termin_id}
                      scope="col"
                      className={jeNajbolji(termin.termin_id) ? 'najbolji' : ''}
                    >
                      <span className="tz-dan">{t.dan}</span>
                      <span className="tz-datum">{t.datum}</span>
                      <span className="tz-vrijeme">{t.vrijeme}</span>
                    </th>
                  )
                })}
              </tr>
            </thead>

            <tbody>
              {ostali.map((sudionik) => (
                <tr key={sudionik.sudionik_id}>
                  <th scope="row">
                    <span className="avatar">{inicijal(sudionik.ime)}</span>
                    {sudionik.ime}
                  </th>
                  {anketa.termini.map((termin) => {
                    const glas = sudionik.glasovi.find((g) => g.termin_id === termin.termin_id)
                    return (
                      <td key={termin.termin_id} className={jeNajbolji(termin.termin_id) ? 'najbolji' : ''}>
                        {glas?.anketa_odgovor_id === odgovorDa ? (
                          <span className="glas-da" role="img" aria-label="Može">✓</span>
                        ) : (
                          <span className="glas-ne" role="img" aria-label="Ne može">✗</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}

              <tr className="red-moj">
                <th scope="row">Tvoj odabir</th>
                {anketa.termini.map((termin) => (
                  <td key={termin.termin_id}>
                    <input
                      type="checkbox"
                      aria-label={formatirajTermin(termin).datum + ' ' + formatirajTermin(termin).vrijeme}
                      checked={odabraniTermini.includes(termin.termin_id)}
                      onChange={(e) => promijeniTermin(termin.termin_id, e.target.checked)}
                      disabled={!uredujeGlas || !aktivna}
                    />
                  </td>
                ))}
              </tr>
            </tbody>

            <tfoot>
              <tr className="red-ukupno">
                <th scope="row">Ukupno</th>
                {anketa.termini.map((termin) => (
                  <td key={termin.termin_id} className={jeNajbolji(termin.termin_id) ? 'najbolji' : ''}>
                    {brojDa(termin.termin_id)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        {greskaGlasanja && <p className="poruka-greske" role="alert">{greskaGlasanja}</p>}

        <div className="obrazac-akcije">
          {uredujeGlas ? (
            <button className="gumb" type="submit" disabled={!ime.trim() || !aktivna}>
              Spremi glas
            </button>
          ): null}

          {!uredujeGlas ? (<button className="gumb gumb-sporedni" type="button" onClick={() => setUredujeGlas(true)}>
              Uredi glas
            </button>
            ):null}
          
          <span role="status" className={!uredujeGlas ? 'poruka-uspjeha' : ''}>
            {!uredujeGlas && 'Glas je spremljen.'}
          </span>
        </div>
      </form>
    </main>
  )
}

export default Glasanje