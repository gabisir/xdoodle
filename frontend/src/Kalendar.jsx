import { useState } from "react";
import './Kalendar.css'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)


function formatirajDatum(datum) {
    const mjesec = String(datum.getMonth() + 1).padStart(2, '0')
    const dan = String(datum.getDate()).padStart(2, '0')
    
    return `${datum.getFullYear()}-${mjesec}-${dan}`
}


function Kalendar( {odabraniDatum, onOdabirDatuma, termini = [], vremenskaZona} ) {
    const [prikazaniMjesec, setPrikazaniMjesec] = useState( () => {
        const danas = dayjs().tz(vremenskaZona)
        return new Date(danas.year(), danas.month(), 1)
    })

    const godina = prikazaniMjesec.getFullYear()
    const mjesec = prikazaniMjesec.getMonth()
    
    const danas = dayjs().tz(vremenskaZona).format('YYYY-MM-DD')

    function prikaziDanas() {
        const datum = dayjs().tz(vremenskaZona)
        setPrikazaniMjesec(new Date(datum.year(), datum.month(), 1))
    }

    function brojTerminaZaDatum(dat) {
        return termini.filter( (t) => {
            return dayjs(t.vrijeme_pocetka).tz(vremenskaZona).format('YYYY-MM-DD') === dat
        }).length
    }

    //koji dan u tjednu pada prvi dan prikazanog mjeseca al od ponedjeljka
    const prviDan = (new Date(godina, mjesec, 1).getDay() + 6) % 7

    const brojDana = new Date(godina, mjesec+1, 0).getDate()

    const polja = [
        ...Array(prviDan).fill(null), 
        ...Array.from({ length: brojDana}, (_, i) => i+1)
    ]

    function promijeniMjesec(pomak) {
        setPrikazaniMjesec(new Date(godina, mjesec + pomak, 1))
    }

    return (
        <section className="kalendar">
            <div className="kalendar-zaglavlje">
                <button
                    type="button"
                    onClick={ () => promijeniMjesec(-1)}
                >
                    &larr;
                </button>
                
                <h2>{prikazaniMjesec.toLocaleDateString('hr-HR', {month: 'long', year: 'numeric'})}</h2>

                <button
                    type="button"
                    onClick={ () => promijeniMjesec(1)}
                >
                    &rarr;
                </button>
            </div>

            <button type="button" onClick={prikaziDanas}>
                Danas
            </button>

            <div className="kalendar-mreza">
                { ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'].map( (dan) => (
                    <span className="kalendar-naziv-dana" key={dan}>
                        {dan}
                    </span>
                ))}

                {polja.map( (dan, i) => {
                    if (dan === null) {
                        return <span key={`prazno-${i}`} />
                    }

                    const datum = new Date(godina, mjesec, dan)

                    const odabran = formatirajDatum(datum) === odabraniDatum
                    const jeDanas = formatirajDatum(datum) === danas
                    const brojTermina = brojTerminaZaDatum(formatirajDatum(datum))

                    const klase = "kalendar-dan" 
                        + (odabran ? " odabran" : "")
                        + (jeDanas ? " danas" : "")

                    return (
                        <button
                            type="button"
                            key={formatirajDatum(datum)}
                            className={klase}
                            onClick={ () => onOdabirDatuma(formatirajDatum(datum))}
                        >
                            <span>{dan}</span>

                            {brojTermina > 0 && (
                                <span className="kalendar-broj-termina">
                                    {brojTermina}
                                </span>
                            )}
                        </button>
                    )
                })}

            </div>
        </section>
    )
}

export default Kalendar




