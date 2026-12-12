import './App.css'
import { dohvatiKorisnika } from './auth.js'

function Pocetna() {
  const korisnik = dohvatiKorisnika()

  return (
    <>
      <section className="hero">
        <h1>Dogovorite termin bez suvišnih poruka</h1>
        <p>
          Predloži nekoliko termina, podijeli poveznicu i pogledaj koji svima odgovara.
          Sudionicima ne treba račun.
        </p>
        <div className="hero-gumbi">
          <a className="gumb" href="/anketa">
            Kreiraj anketu
          </a>
          {korisnik ? (
            <a className="gumb gumb-sporedni" href="/moje_ankete">
              Moje ankete
            </a>
          ) : (
            <a className="gumb gumb-sporedni" href="/prijava">
              Prijava
            </a>
          )}
        </div>
      </section>

      <section className="koraci">
        <div className="korak">
          <span className="korak-broj">1</span>
          <h2>Predloži termine</h2>
          <p>Upiši naziv događaja i u kalendaru odaberi datume i vremena koja nudiš.</p>
        </div>
        <div className="korak">
          <span className="korak-broj">2</span>
          <h2>Podijeli poveznicu</h2>
          <p>Pošalji poveznicu ankete svima koje želiš pozvati. Glasanje traje svega nekoliko klikova.</p>
        </div>
        <div className="korak">
          <span className="korak-broj">3</span>
          <h2>Odaberi najbolji</h2>
          <p>U pregledu vidiš tko može kada i koji termin odgovara najviše ljudi.</p>
        </div>
      </section>
    </>
  )
}

export default Pocetna