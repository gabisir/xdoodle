export function formatirajTermin(termin) {
  const pocetak = new Date(termin.vrijeme_pocetka)
  const kraj = new Date(termin.vrijeme_kraja)
  const sat = (d) => d.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' })

  return {
    dan: pocetak.toLocaleDateString('hr-HR', { weekday: 'short' }),
    datum: pocetak.toLocaleDateString('hr-HR', { day: 'numeric', month: 'short' }),
    vrijeme: sat(pocetak) + ' - ' + sat(kraj),
  }
}

export function terminTekst(termin) {
  const t = formatirajTermin(termin)
  return t.dan + ' ' + t.datum + ', ' + t.vrijeme
}

export function inicijal(ime) {
  return (ime || '?').trim().charAt(0).toUpperCase()
}
export function rokTekst(iso) {
  return new Date(iso).toLocaleString('hr-HR', {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function zaglavljaPrijave() {
  const token = localStorage.getItem('token')
  return token ? { Authorization: 'Bearer ' + token } : {}
}
