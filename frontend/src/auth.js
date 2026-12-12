export function dohvatiKorisnika() {
  try {
    return JSON.parse(localStorage.getItem('korisnik'))
  } catch {
    return null
  }
}

export function dohvatiToken() {
  return localStorage.getItem('token')
}

export function spremiPrijavu(token, korisnik) {
  localStorage.setItem('token', token)
  localStorage.setItem('korisnik', JSON.stringify(korisnik))
}

export function odjava() {
  localStorage.removeItem('token')
  localStorage.removeItem('korisnik')
}