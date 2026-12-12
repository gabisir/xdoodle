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
    "insert into status_ankete (status_id, naziv) values ('ACTIVE', 'Aktivna') on conflict (status_id) do nothing"
  );

  const odgovori = await pool.query('select count(*)::int as n from odgovor');
  if (odgovori.rows[0].n === 0) {
    await pool.query("insert into odgovor (naziv) values ('Može'), ('Ne može')");
    console.log('Dodani zadani odgovori (Može, Ne može).');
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
  const { naslov, opis, lokacija, termini = [] } = req.body;
  if (!naslov?.trim()) {
    return res.status(400).json({ greska: 'Naziv ankete je obavezan' });
  }
  if (!Array.isArray(termini) || termini.length === 0) {
    return res.status(400).json({ greska: 'Dodaj barem jedan termin' });
  }

  const ponudeni = await pool.query('select odgovor_id from odgovor order by odgovor_id limit 2');
  if (ponudeni.rows.length < 2) {
    return res.status(500).json({ greska: 'Šifarnik odgovora nije popunjen u bazi' });
  }

  const { rows } = await pool.query(
    "insert into anketa (email_organizatora, naslov, opis, lokacija, status_id) values ($1, $2, $3, $4, 'ACTIVE') returning anketa_id",
    [req.korisnik, naslov.trim(), opis, lokacija]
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
  const anketa = await pool.query('select * from anketa where anketa_id = $1', [id]);
  if (!anketa.rows.length) return res.status(404).json({ greska: 'Anketa ne postoji' });

  const termini = await pool.query('select * from termin where anketa_id = $1 order by vrijeme_pocetka', [id]);
  const odgovori = await pool.query('select * from anketa_odgovor where anketa_id = $1 order by odgovor_id', [id]);
  const sudionici = await pool.query(
    'select s.sudionik_id, s.ime, json_agg(g) as glasovi ' +
    'from glas g join sudionik s using (sudionik_id) join termin t using (termin_id) ' +
    'where t.anketa_id = $1 group by s.sudionik_id order by s.sudionik_id',
    [id]
  );

  res.json({ ...anketa.rows[0], termini: termini.rows, odgovori: odgovori.rows, sudionici: sudionici.rows });
});

async function spremiGlasove(sudionikId, glasovi) {
  for (const g of glasovi) {
    await pool.query('insert into glas (sudionik_id, termin_id, anketa_odgovor_id) values ($1, $2, $3)', [sudionikId, g.termin_id, g.anketa_odgovor_id]);
  }
}

async function jeAnketaAktivna(anketaId, res) {
  const { rows } = await pool.query('select status_id from anketa where anketa_id = $1', [anketaId]);
  if (!rows.length) {
    res.status(404).json({ greska: 'Anketa ne postoji' });
    return false;
  }
  if (rows[0].status_id !== 'ACTIVE') {
    res.status(403).json({ greska: 'Anketa nije aktivna' });
    return false;
  }
  return true;
}

app.post('/api/ankete/:id/glasovi', async (req, res) => {
  if (!(await jeAnketaAktivna(req.params.id, res))) return;
  const { rows } = await pool.query('insert into sudionik (ime) values ($1) returning sudionik_id', [req.body.ime]);
  await spremiGlasove(rows[0].sudionik_id, req.body.glasovi);
  res.json({ sudionik_id: rows[0].sudionik_id });
});

app.put('/api/ankete/:id/glasovi/:sudionikId', async (req, res) => {
  if (!(await jeAnketaAktivna(req.params.id, res))) return;
  const id = req.params.sudionikId;
  await pool.query('update sudionik set ime = $1 where sudionik_id = $2', [req.body.ime, id]);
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