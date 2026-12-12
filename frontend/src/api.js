export async function api(url, opcije = {}) {
  try {
    const res = await fetch(url, opcije)

    let podaci = null
    try {
      podaci = await res.json()
    } catch {
      podaci = null
    }

    if (!res.ok && !(podaci && podaci.greska)) {
      podaci = { greska: 'Greška servera (' + res.status + '). Provjeri radi li backend.' }
    }
    return { ok: res.ok, status: res.status, podaci }
  } catch {
    return {
      ok: false,
      status: 0,
      podaci: { greska: 'Ne mogu doći do servera. Provjeri radi li backend.' },
    }
  }
}