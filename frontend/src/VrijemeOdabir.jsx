const MINUTE = Array.from({ length: 12 }, (_, i) => i * 5)

function dvije(broj) {
  return String(broj).padStart(2, '0')
}

function VrijemeOdabir({ vrijednost, onPromjena, format12, oznaka }) {
  const [sat, minuta] = vrijednost.split(':').map(Number)
  const jePm = sat >= 12
  const sat12 = sat % 12 === 0 ? 12 : sat % 12

  function postavi(noviSat, novaMinuta) {
    onPromjena(`${dvije(noviSat)}:${dvije(novaMinuta)}`)
  }

  function promijeniSat(e) {
    const odabrano = Number(e.target.value)
    if (!format12) return postavi(odabrano, minuta)
    postavi((odabrano % 12) + (jePm ? 12 : 0), minuta)
  }

  function promijeniMinute(e) {
    postavi(sat, Number(e.target.value))
  }

  function promijeniAmPm(e) {
    postavi((sat % 12) + (e.target.value === 'PM' ? 12 : 0), minuta)
  }

  const sati = format12
    ? Array.from({ length: 12 }, (_, i) => i + 1)
    : Array.from({ length: 24 }, (_, i) => i)

  return (
    <span className="vrijeme-odabir">
      <select aria-label={'${oznaka}: sat'} value={format12 ? sat12 : sat} onChange={promijeniSat}>
        {sati.map((s) => (
          <option key={s} value={s}>{dvije(s)}</option>
        ))}
      </select>
      <span>:</span>
      <select aria-label={'${oznaka}: minute'} value={minuta} onChange={promijeniMinute}>
        {MINUTE.map((m) => (
          <option key={m} value={m}>{dvije(m)}</option>
        ))}
      </select>
      {format12 && (
        <select aria-label={'${oznaka}: AM/PM'} value={jePm ? 'PM' : 'AM'} onChange={promijeniAmPm}>
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      )}
    </span>
  )
}

export default VrijemeOdabir
