require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const JWT_TAJNA = process.env.JWT_SECRET || 'razvojna-tajna-samo-za-lokalni-rad';
if (!process.env.JWT_SECRET) {
  console.warn('Upozorenje: JWT_SECRET nije postavljen u .env, koristi se razvojna tajna.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function pripremiSifarnike() {
  await pool.query(
    "insert into status_ankete (status_id, naziv) values ('ACTIVE', 'Aktivna'), ('CLOSED', 'Zatvorena') on conflict (status_id) do nothing"
  );

  const odgovori = await pool.query('select count(*)::int as n from odgovor');
  if (odgovori.rows[0].n === 0) {
    await pool.query("insert into odgovor (naziv) values ('Može'), ('Ne može')");
    console.log('Dodani zadani odgovori (Može, Ne može).');
  }
  const brojOdgovora = await pool.query('select count(*)::int as n from odgovor');
  if (brojOdgovora.rows[0].n < 3) {
    await pool.query("insert into odgovor (naziv) values ('Ako mora')");
    console.log('Dodan odgovor Ako mora.');
  }

  const zona = await pool.query(
    "select data_type from information_schema.columns where table_schema = current_schema() and table_name = 'korisnik' and column_name = 'vremenska_zona'"
  );
  if (zona.rows[0]?.data_type === 'integer') {
    await pool.query('alter table korisnik alter column vremenska_zona drop default');
    await pool.query('alter table korisnik alter column vremenska_zona type varchar(64) using vremenska_zona::text');
    await pool.query("update korisnik set vremenska_zona = 'UTC'");
    await pool.query("alter table korisnik alter column vremenska_zona set default 'UTC'");
    console.log('Stupac korisnik.vremenska_zona promijenjen u varchar(64).');
  }
}

const app = express();
app.use(cors());
app.use(express.json());

function provjeriPrijavu(req, res, next) {
  const zaglavlje = req.headers.authorization || '';
  const token = zaglavlje.startsWith('Bearer ') ? zaglavlje.slice(7) : null;
  try {
    req.korisnik = jwt.verify(token, JWT_TAJNA).email;
    next();
  } catch {
    res.status(401).json({ greska: 'Potrebna je prijava' });
  }
}

function emailIzTokena(req) {
  const zaglavlje = req.headers.authorization || '';
  try {
    return jwt.verify(zaglavlje.slice(7), JWT_TAJNA).email;
  } catch {
    return null;
  }
}

async function zatvoriAkoJeIstekla(anketaId) {
  await pool.query(
    "update anketa set status_id = 'CLOSED' where anketa_id = $1 and status_id = 'ACTIVE' and (postavke->>'rok')::timestamptz < now()",
    [anketaId]
  );
}

app.get('/api/health', async (req, res) => {
  try {
    const { rows } = await pool.query('select now()');
    res.json({ ok: true, time: rows[0].now });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: e.message, code: e.code });
  }
});

app.post('/api/ankete', provjeriPrijavu, async (req, res) => {
  const { naslov, opis, lokacija, termini = [], postavke = {} } = req.body;
  if (!naslov?.trim()) {
    return res.status(400).json({ greska: 'Naziv ankete je obavezan' });
  }
  if (!Array.isArray(termini) || termini.length === 0) {
    return res.status(400).json({ greska: 'Dodaj barem jedan termin' });
  }

  const rok = postavke.rok ? new Date(postavke.rok) : null;
  if (rok && (isNaN(rok) || rok <= new Date())) {
    return res.status(400).json({ greska: 'Rok za glasanje mora biti u budućnosti' });
  }
  const spremljenePostavke = {
    sakrij_glasove: !!postavke.sakrij_glasove,
    ako_mora: !!postavke.ako_mora,
    rok: rok ? rok.toISOString() : null,
    obavezna_prijava: !!postavke.obavezna_prijava,
  };

  const brojPonudenih = spremljenePostavke.ako_mora ? 3 : 2;
  const ponudeni = await pool.query('select odgovor_id from odgovor order by odgovor_id limit $1', [brojPonudenih]);
  if (ponudeni.rows.length < brojPonudenih) {
    return res.status(500).json({ greska: 'Šifarnik odgovora nije popunjen u bazi' });
  }

  const { rows } = await pool.query(
    "insert into anketa (email_organizatora, naslov, opis, lokacija, status_id, postavke) values ($1, $2, $3, $4, 'ACTIVE', $5) returning anketa_id",
    [req.korisnik, naslov.trim(), opis, lokacija, spremljenePostavke]
  );
  const id = rows[0].anketa_id;
  for (const t of termini) {
    await pool.query('insert into termin (anketa_id, vrijeme_pocetka, vrijeme_kraja) values ($1, $2, $3)', [id, t.vrijeme_pocetka, t.vrijeme_kraja]);
  }
  for (const o of ponudeni.rows) {
    await pool.query('insert into anketa_odgovor (anketa_id, odgovor_id) values ($1, $2)', [id, o.odgovor_id]);
  }
  res.json({ anketa_id: id });
});

app.get('/api/ankete/:id', async (req, res) => {
  const id = req.params.id;
  await zatvoriAkoJeIstekla(id);
  const anketa = await pool.query('select * from anketa where anketa_id = $1', [id]);
  if (!anketa.rows.length) return res.status(404).json({ greska: 'Anketa ne postoji' });

  const termini = await pool.query('select * from termin where anketa_id = $1 order by vrijeme_pocetka', [id]);
  const odgovori = await pool.query(
    'select ao.*, o.naziv from anketa_odgovor ao join odgovor o using (odgovor_id) where ao.anketa_id = $1 order by ao.odgovor_id',
    [id]
  );
  const sudionici = await pool.query(
    'select s.sudionik_id, s.ime, json_agg(g) as glasovi ' +
    'from glas g join sudionik s using (sudionik_id) join termin t using (termin_id) ' +
    'where t.anketa_id = $1 group by s.sudionik_id order by s.sudionik_id',
    [id]
  );

  const a = anketa.rows[0];
  const email = emailIzTokena(req);
  const jeOrganizator = email === a.email_organizatora;
  const mojGlas = email ? await nadiMogSudionika(id, email) : null;
  const skriveni = !!a.postavke?.sakrij_glasove && !jeOrganizator;

  res.json({
    ...a,
    termini: termini.rows,
    odgovori: odgovori.rows,
    sudionici: skriveni ? [] : sudionici.rows,
    glasovi_skriveni: skriveni,
    je_organizator: jeOrganizator,
    moj_glas: mojGlas,
  });
});

async function spremiGlasove(sudionikId, glasovi) {
  for (const g of glasovi) {
    await pool.query('insert into glas (sudionik_id, termin_id, anketa_odgovor_id) values ($1, $2, $3)', [sudionikId, g.termin_id, g.anketa_odgovor_id]);
  }
}

async function nadiMogSudionika(anketaId, email) {
  const { rows } = await pool.query(
    'select s.sudionik_id, json_agg(g) as glasovi ' +
    'from sudionik s join glas g using (sudionik_id) join termin t using (termin_id) ' +
    'where t.anketa_id = $1 and s.email = $2 group by s.sudionik_id limit 1',
    [anketaId, email]
  );
  return rows[0] || null;
}

async function prijavljeniGlasac(req, res, anketa) {
  if (!anketa.postavke?.obavezna_prijava) return {};
  const email = emailIzTokena(req);
  const { rows } = await pool.query('select ime, prezime, email from korisnik where email = $1', [email]);
  if (!rows.length) {
    res.status(401).json({ greska: 'Za glasanje u ovoj anketi moraš biti prijavljen' });
    return null;
  }
  return { ime: rows[0].ime + ' ' + rows[0].prezime, email: rows[0].email };
}

async function jeAnketaAktivna(anketaId, res) {
  await zatvoriAkoJeIstekla(anketaId);
  const { rows } = await pool.query('select status_id, postavke from anketa where anketa_id = $1', [anketaId]);
  if (!rows.length) {
    res.status(404).json({ greska: 'Anketa ne postoji' });
    return false;
  }
  if (rows[0].status_id !== 'ACTIVE') {
    res.status(403).json({ greska: 'Anketa nije aktivna' });
    return false;
  }
  return rows[0];
}

app.post('/api/ankete/:id/glasovi', async (req, res) => {
  const anketa = await jeAnketaAktivna(req.params.id, res);
  if (!anketa) return;
  const glasac = await prijavljeniGlasac(req, res, anketa);
  if (!glasac) return;

  if (glasac.email) {
    const postojeci = await nadiMogSudionika(req.params.id, glasac.email);
    if (postojeci) {
      await pool.query('delete from glas where sudionik_id = $1', [postojeci.sudionik_id]);
      await spremiGlasove(postojeci.sudionik_id, req.body.glasovi);
      return res.json({ sudionik_id: postojeci.sudionik_id });
    }
  }

  const { rows } = await pool.query(
    'insert into sudionik (ime, email) values ($1, $2) returning sudionik_id',
    [glasac.ime || req.body.ime, glasac.email || null]
  );
  await spremiGlasove(rows[0].sudionik_id, req.body.glasovi);
  res.json({ sudionik_id: rows[0].sudionik_id });
});

app.put('/api/ankete/:id/glasovi/:sudionikId', async (req, res) => {
  const anketa = await jeAnketaAktivna(req.params.id, res);
  if (!anketa) return;
  const glasac = await prijavljeniGlasac(req, res, anketa);
  if (!glasac) return;
  const id = req.params.sudionikId;

  if (glasac.email) {
    const vlasnik = await pool.query('select email from sudionik where sudionik_id = $1', [id]);
    if (vlasnik.rows[0]?.email !== glasac.email) {
      return res.status(403).json({ greska: 'Možeš urediti samo svoj glas' });
    }
  }
  await pool.query('update sudionik set ime = $1 where sudionik_id = $2', [glasac.ime || req.body.ime, id]);
  await pool.query('delete from glas where sudionik_id = $1', [id]);
  await spremiGlasove(id, req.body.glasovi);
  res.json({ ok: true });
});

app.get('/api/moje-ankete', provjeriPrijavu, async (req, res) => {
  const { rows } = await pool.query(
    'select a.anketa_id, a.naslov, a.lokacija, count(distinct g.sudionik_id)::int as broj_glasova ' +
    'from anketa a left join termin t using (anketa_id) left join glas g using (termin_id) ' +
    'where a.email_organizatora = $1 group by a.anketa_id order by a.anketa_id desc',
    [req.korisnik]
  );
  res.json(rows);
});

function jeValjanaZona(zona) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

app.post('/api/korisnici', async (req, res) => {
  try {
    const { ime, prezime, email, vremenska_zona, lozinka } = req.body;

    if (!ime?.trim() || !prezime?.trim()) {
      return res.status(400).json({ greska: 'Ime i prezime su obavezni' });
    }
    if (!EMAIL_RE.test(email || '')) {
      return res.status(400).json({ greska: 'Email nije valjan' });
    }
    if (!lozinka || lozinka.length < 4) {
      return res.status(400).json({ greska: 'Lozinka mora imati barem 4 znakova' });
    }
    if (!jeValjanaZona(vremenska_zona)) {
      return res.status(400).json({ greska: 'Vremenska zona nije valjana' });
    }

    const hash = await bcrypt.hash(lozinka, 10);

    const { rows } = await pool.query(
      'insert into korisnik (ime, prezime, email, vremenska_zona, lozinka) ' +
      'values ($1, $2, $3, $4, $5) ' +
      'returning ime, prezime, email, vremenska_zona',
      [ime.trim(), prezime.trim(), email.trim().toLowerCase(), vremenska_zona, hash]
    );

    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') {
      return res.status(409).json({ greska: 'Račun s tim emailom već postoji' });
    }
    console.error(e);
    res.status(500).json({ greska: 'Greška na serveru' });
  }
});

app.post('/api/prijava', async (req, res) => {
  const { email, lozinka } = req.body;
  const { rows } = await pool.query(
    'select ime, prezime, email, lozinka from korisnik where email = $1',
    [(email || '').trim().toLowerCase()]
  );
  const korisnik = rows[0];
  const ispravno = korisnik && (await bcrypt.compare(lozinka || '', korisnik.lozinka));
  if (!ispravno) {
    return res.status(401).json({ greska: 'Pogrešan email ili lozinka' });
  }

  const token = jwt.sign({ email: korisnik.email }, JWT_TAJNA, { expiresIn: '7d' });
  res.json({
    token,
    korisnik: { ime: korisnik.ime, prezime: korisnik.prezime, email: korisnik.email },
  });
});

app.use((err, req, res, next) => {
  res.status(400).json({ greska: err.message });
});

const PORT = process.env.PORT || 3000;
pripremiSifarnike()
  .catch((e) => console.error('Priprema baze nije uspjela:', e.message))
  .finally(() => app.listen(PORT, () => console.log('Backend radi')));