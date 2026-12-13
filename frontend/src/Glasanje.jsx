import { useEffect, useState } from 'react'
import './App.css'
import { api } from './api.js'
import { dohvatiKorisnika } from './auth.js'
import { formatirajTermin, inicijal, rokTekst, zaglavljaPrijave } from './format.js'

function Glasanje({ anketaId }) {
  const korisnik = dohvatiKorisnika()
  const [anketa, setAnketa] = useState(null)
  const [greska, setGreska] = useState('')
  const [greskaGlasanja, setGreskaGlasanja] = useState('')
  const [ime, setIme] = useState('')
  const [odabir, setOdabir] = useState({})
  const [uredujeGlas, setUredujeGlas] = useState(true)
  const [sudionikId, setSudionikId] = useState(null)

  async function ucitajAnketu() {
    const { ok, podaci } = await api('/api/ankete/' + anketaId, { headers: zaglavljaPrijave() })
    if (!ok) return setGreska(podaci.greska)
    setAnketa(podaci)

    if (podaci.moj_glas) {
      const [da, , ako] = podaci.odgovori.map((o) => o.anketa_odgovor_id)
      const spremljeno = {}
      for (const g of podaci.moj_glas.glasovi) {
        if (g.anketa_odgovor_id === da) spremljeno[g.termin_id] = 'da'
        if (ako && g.anketa_odgovor_id === ako) spremljeno[g.termin_id] = 'ako'
      }
      setSudionikId(podaci.moj_glas.sudionik_id)
      setOdabir(spremljeno)
      setUredujeGlas(false)
    }
    if (podaci.postavke?.obavezna_prijava && korisnik) {
      setIme(korisnik.ime + ' ' + korisnik.prezime)
    }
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
  const odgovorAko = anketa.odgovori[2]?.anketa_odgovor_id
  const aktivna = anketa.status_id === 'ACTIVE'
  const rok = anketa.postavke?.rok
  const rokIstekao = rok && new Date(rok) <= new Date()
  const skriveni = anketa.glasovi_skriveni
  const trebaPrijava = !!anketa.postavke?.obavezna_prijava
  const nedostajePrijava = trebaPrijava && !korisnik

  function brojDa(terminId) {
    return anketa.sudionici.filter((s) =>
      s.glasovi.some((g) => g.termin_id === terminId && g.anketa_odgovor_id === odgovorDa),
    ).length
  }

  const najvise = Math.max(0, ...anketa.termini.map((t) => brojDa(t.termin_id)))

  function jeNajbolji(terminId) {
    return najvise > 0 && brojDa(terminId) === najvise
  }

  function brojAko(terminId) {
    if (!odgovorAko) return 0
    return anketa.sudionici.filter((s) =>
      s.glasovi.some((g) => g.termin_id === terminId && g.anketa_odgovor_id === odgovorAko),
    ).length
  }

  // Ne -> Može -> Ako mora (ako je uključeno) -> Ne
  function promijeniTermin(id) {
    setOdabir((trenutni) => {
      const sada = trenutni[id]
      let sljedece = 'da'
      if (sada === 'da') sljedece = odgovorAko ? 'ako' : undefined
      if (sada === 'ako') sljedece = undefined
      return { ...trenutni, [id]: sljedece }
    })
  }

  function oznakaGlasa(anketaOdgovorId) {
    if (anketaOdgovorId === odgovorDa) return <span className="glas-da" role="img" aria-label="Može">✓</span>
    if (odgovorAko && anketaOdgovorId === odgovorAko) {
      return <span className="glas-ako" role="img" aria-label="Ako mora">~</span>
    }
    return <span className="glas-ne" role="img" aria-label="Ne može">✗</span>
  }

  const naziviOdabira = { da: 'Može', ako: 'Ako mora' }

  async function spremiGlas(event) {
    event.preventDefault()
    if (!ime.trim() || !aktivna || nedostajePrijava) return
    setGreskaGlasanja('')

    const glasovi = anketa.termini
      .map((t) => ({
        termin_id: t.termin_id,
        anketa_odgovor_id:
          odabir[t.termin_id] === 'da' ? odgovorDa : odabir[t.termin_id] === 'ako' ? odgovorAko : odgovorNe,
      }))
      .filter((g) => g.anketa_odgovor_id)

    const { ok, podaci } = await api(
      sudionikId ? '/api/ankete/' + anketaId + '/glasovi/' + sudionikId : '/api/ankete/' + anketaId + '/glasovi',
      {
        method: sudionikId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', ...zaglavljaPrijave() },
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
        {rok && aktivna && <p className="meta">Glasanje traje do: {rokTekst(rok)}</p>}
        {!aktivna && (
          <p className="obavijest" style={{ marginTop: 12 }}>
            {rokIstekao
              ? 'Rok za glasanje je istekao (' + rokTekst(rok) + '), glasanje je zatvoreno.'
              : 'Ova anketa više nije aktivna, glasanje je zatvoreno.'}
          </p>
        )}
        {nedostajePrijava && aktivna && (
          <p className="obavijest" style={{ marginTop: 12 }}>
            Za glasanje u ovoj anketi moraš biti prijavljen.{' '}
            <a href={'/prijava?povratak=' + encodeURIComponent(window.location.pathname)}>Prijavi se</a>
            {' ili '}
            <a href="/registracija">napravi račun</a>.
          </p>
        )}
        {skriveni && (
          <p className="obavijest" style={{ marginTop: 12 }}>
            Organizator je sakrio glasove ostalih sudionika. Vidiš samo svoj odabir.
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
          readOnly={!uredujeGlas || trebaPrijava}
          required
        />

        <p className="polje-oznaka">
          {odgovorAko
            ? 'Klikni na termin: jednom za „Može”, dvaput za „Ako mora”, triput za „Ne može”'
            : 'Označi termine u koje možeš'}
        </p>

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
                        {oznakaGlasa(glas?.anketa_odgovor_id)}
                      </td>
                    )
                  })}
                </tr>
              ))}

              <tr className="red-moj">
                <th scope="row">Tvoj odabir</th>
                {anketa.termini.map((termin) => {
                  const stanje = odabir[termin.termin_id]
                  const t = formatirajTermin(termin)
                  return (
                    <td key={termin.termin_id}>
                      <button
                        type="button"
                        className={'odabir-gumb' + (stanje ? ' odabir-' + stanje : '')}
                        aria-label={t.datum + ' ' + t.vrijeme + ': ' + (naziviOdabira[stanje] || 'Ne može')}
                        onClick={() => promijeniTermin(termin.termin_id)}
                        disabled={!uredujeGlas || !aktivna || nedostajePrijava}
                      >
                        {stanje === 'da' ? '✓' : stanje === 'ako' ? '~' : ''}
                      </button>
                    </td>
                  )
                })}
              </tr>
            </tbody>

            {!skriveni && <tfoot>
              <tr className="red-ukupno">
                <th scope="row">Ukupno</th>
                {anketa.termini.map((termin) => (
                  <td key={termin.termin_id} className={jeNajbolji(termin.termin_id) ? 'najbolji' : ''}>
                    {brojDa(termin.termin_id)}
                    {brojAko(termin.termin_id) > 0 && (
                      <span className="broj-ako"> +{brojAko(termin.termin_id)}~</span>
                    )}
                  </td>
                ))}
              </tr>
            </tfoot>}
          </table>
        </div>

        {greskaGlasanja && <p className="poruka-greske" role="alert">{greskaGlasanja}</p>}

        <div className="obrazac-akcije">
          {uredujeGlas ? (
            <button className="gumb" type="submit" disabled={!ime.trim() || !aktivna || nedostajePrijava}>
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