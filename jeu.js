(() => {
// Petite bibliothèque : le comportement de Python dont le jeu traduit a besoin.
"use strict";
const $modules = {};

class $Dico {  // dictionnaire : ordre d'insertion, clés simples ou tuples
  constructor() { this.m = new Map(); }
  static cle(c) { return Array.isArray(c) ? "\u0000" + JSON.stringify(c) : c; }
  has(c) { return this.m.has($Dico.cle(c)); }
  get(c) { const p = this.m.get($Dico.cle(c)); return p ? p[1] : undefined; }
  set(c, v) { const k = $Dico.cle(c), p = this.m.get(k); if (p) p[1] = v; else this.m.set(k, [c, v]); }
  delete(c) { return this.m.delete($Dico.cle(c)); }
  get size() { return this.m.size; }
  cles() { return [...this.m.values()].map(p => p[0]); }
  valeurs() { return [...this.m.values()].map(p => p[1]); }
  paires() { return [...this.m.values()].map(p => [p[0], p[1]]); }
}
class $Ens extends $Dico {
  ajouter(c) { this.set(c, c); }
}
const $dico = (paires = []) => { const d = new $Dico(); for (const [c, v] of paires) d.set(c, v); return d; };
const $ens = (xs = []) => { const e = new $Ens(); for (const x of $iter(xs)) e.ajouter(x); return e; };
class $Cles { constructor(o) { Object.assign(this, o); } }  // arguments nommés
class $Objet { __init__() {} }

const $estClasse = f => typeof f === "function" && f.$classe === true;
const $classe = c => { Object.defineProperty(c, "$classe", { value: true }); };
const $champs = (c, champs) => { c.$champs = champs; };
const $fonction = (f, noms) => { if (noms) f.$noms = noms; else f.$libre = true; return f; };
function $creer(c, args, cles) {
  const o = new c();
  if (c.$champs) {
    c.$champs.forEach(([n, d], i) => {
      if (i < args.length) o[n] = args[i];
      else if (cles && n in cles) o[n] = cles[n];
      else if (d) o[n] = d();
      else throw new Error(`champ manquant : ${n}`);
    });
    for (const n in cles || {}) if (!c.$champs.some(q => q[0] === n)) throw new Error(`champ inconnu : ${n}`);
  } else if (cles) $appel(o.__init__, o, args, cles);
  else o.__init__(...args);
  return o;
}
function $appel(f, soi, args, cles) {
  if (!f.$noms) return f.call(soi, ...args, new $Cles(cles));
  const a = [...args];
  for (const n in cles) {
    const i = f.$noms.indexOf(n);
    if (i < 0) throw new Error(`argument inconnu : ${n}`);
    while (a.length <= i) a.push(undefined);
    a[i] = cles[n];
  }
  return f.apply(soi, a);
}
const $methode = (o, n, args, cles) => $appel(o[n], o, args, cles);
const $motscles = a => (a.length && a[a.length - 1] instanceof $Cles ? { ...a.pop() } : {});
const $prendre = (k, n, d) => {
  if (n in k) { const v = k[n]; delete k[n]; return v; }
  if (!d) throw new Error(`argument manquant : ${n}`);
  return d();
};
const $objet = d => (d instanceof $Dico ? Object.fromEntries(d.paires()) : d || {});
const $paires = d => d.paires();

function $attr(o, n) {
  if (o == null) throw new Error(`attribut ${n} de None`);
  const v = o[n];
  if (v === undefined && !(n in Object(o))) throw new Error(`attribut inconnu : ${n}`);
  if (typeof v === "function" && !$estClasse(v) && !Object.prototype.hasOwnProperty.call(o, n)) {
    const f = v.bind(o);
    f.$noms = v.$noms; f.$libre = v.$libre;
    return f;
  }
  return v;
}

const $vrai = x => {
  if (x == null || x === false || x === 0 || x === "") return false;
  if (Array.isArray(x)) return x.length > 0;
  if (x instanceof $Dico) return x.size > 0;
  return true;
};
const $et = (a, b) => ($vrai(a) ? b() : a), $ou = (a, b) => ($vrai(a) ? a : b());
const $iter = x => {
  if (Array.isArray(x) || typeof x === "string") return x;
  if (x instanceof $Dico) return x.cles();
  throw new Error("objet non itérable : " + x);
};
function $deplier(x, n, apres) {
  const a = [...$iter(x)];
  if (apres === undefined) {
    if (a.length !== n) throw new Error(`${a.length} valeurs pour ${n} noms`);
    return a;
  }
  return [...a.slice(0, n), a.slice(n, a.length - apres), ...a.slice(a.length - apres)];
}
function $egal(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return a == b;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => $egal(x, b[i]));
  if (a instanceof $Dico) return b instanceof $Dico && a.size === b.size && a.paires().every(([c, v]) => b.has(c) && $egal(v, b.get(c)));
  if (typeof a === "boolean" || typeof b === "boolean") return typeof a !== "string" && typeof b !== "string" && Number(a) === Number(b);
  return false;
}
function $dans(x, s) {
  if (typeof s === "string") return s.includes(x);
  if (s instanceof $Dico) return s.has(x);
  return s.some(q => $egal(q, x));
}
function $compare(a, b) {
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = $compare(a[i], b[i]); if (c) return c; }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

const $num = x => typeof x === "number" || typeof x === "boolean";
const $add = (a, b) => {
  if (Array.isArray(a)) { if (!Array.isArray(b)) throw new Error("liste + " + typeof b); return [...a, ...b]; }
  if ($num(a) !== $num(b)) throw new Error(`${typeof a} + ${typeof b}`);
  return a + b;
};
const $iadd = (a, b) => { if (Array.isArray(a)) { a.push(...$iter(b)); return a; } return $add(a, b); };
const $mul = (a, b) => {
  if (typeof b === "string" || Array.isArray(b)) [a, b] = [b, a];
  if (typeof a === "string") return a.repeat(Math.max(0, Number(b)));
  if (Array.isArray(a)) { const r = []; for (let i = 0; i < Number(b); i++) r.push(...a); return r; }
  return a * b;
};
const $moins = (a, b) => (a instanceof $Dico ? $ens(a.cles().filter(x => !b.has(x))) : a - b);
const $inter = (a, b) => (a instanceof $Dico ? $ens(a.cles().filter(x => b.has(x))) : a & b);
const $union = (a, b) => {
  if (a instanceof $Ens) return $ens([...a.cles(), ...b.cles()]);
  if (a instanceof $Dico) return $dico([...a.paires(), ...b.paires()]);
  return a | b;
};
const $modulo = (a, b) => {
  if (typeof a === "string") {  // "%02x" % …
    const v = Array.isArray(b) ? [...b] : [b];
    return a.replace(/%02x|%s|%d/g, f => { const x = v.shift(); return f === "%02x" ? x.toString(16).padStart(2, "0") : $texte(x); });
  }
  const r = a % b;
  return r !== 0 && (r < 0) !== (b < 0) ? r + b : r;
};
const $quotient = (a, b) => Math.floor(a / b);
const $puissance = (a, b) => (b === 2 ? a * a : Math.pow(a, b));

function $get(o, i) {
  if (Array.isArray(o) || typeof o === "string") {
    const v = o[i < 0 ? o.length + i : i];
    if (v === undefined) throw new Error(`indice ${i} hors de la liste`);
    return v;
  }
  if (o instanceof $Dico) {
    if (!o.has(i)) throw new Error(`clé absente : ${i}`);
    return o.get(i);
  }
  return o.__getitem__(i);
}
const $set = (o, i, v) => { if (o instanceof $Dico) o.set(i, v); else o[i < 0 ? o.length + i : i] = v; };
const $remplacer = (o, a, b, v) => {
  const n = o.length, borne = (x, d) => (x == null ? d : x < 0 ? Math.max(0, n + x) : Math.min(n, x));
  const i = borne(a, 0), j = Math.max(i, borne(b, n));
  o.splice(i, j - i, ...$iter(v));
};
function $tranche(o, a, b, pas) {
  if (pas == null || pas === 1) return o.slice(a ?? 0, b ?? undefined);
  const s = [...o], r = [];
  if (pas === -1 && a == null && b == null) return typeof o === "string" ? s.reverse().join("") : s.reverse();
  const n = s.length, debut = a == null ? 0 : a < 0 ? n + a : a, fin = b == null ? n : b < 0 ? n + b : Math.min(b, n);
  for (let i = debut; i < fin; i += pas) r.push(s[i]);
  return typeof o === "string" ? r.join("") : r;
}

const $texte = x => (x == null ? "None" : x === true ? "True" : x === false ? "False" : String(x));
function $fixe(x, d) {  // arrondi au plus proche, et au pair en cas d'égalité, comme Python
  const p = 10 ** d, y = Math.abs(x) * p;
  if (y < 2 ** 50 && y % 1 === 0.5 && y / p === Math.abs(x)) {
    const n = Math.floor(y), r = n % 2 ? n + 1 : n;
    return (x < 0 ? "-" : "") + (r / p).toFixed(d);
  }
  return x.toFixed(d);
}
function $format(x, spec) {
  if (!spec) return $texte(x);
  let m = /^\.(\d+)f$/.exec(spec);
  if (m) return $fixe(Number(x), Number(m[1]));
  if (spec === "g" || spec === ".6g") {
    const y = Number(x), e = y ? Math.floor(Math.log10(Math.abs(Number(y.toPrecision(6))))) : 0;
    if (e < -4 || e >= 6) return Number(y.toPrecision(6)).toExponential().replace(/e([+-])(\d)$/, "e$10$2");
    return String(Number(y.toPrecision(6)));
  }
  throw new Error("format inconnu : " + spec);
}

function $m(o, n, args, cles) {
  if (Array.isArray(o)) {
    const [x, y] = args;
    switch (n) {
      case "append": o.push(x); return null;
      case "extend": o.push(...$iter(x)); return null;
      case "insert": o.splice(x < 0 ? Math.max(0, o.length + x) : x, 0, y); return null;
      case "pop": {
        if (!o.length) throw new Error("pop sur une liste vide");
        return args.length ? o.splice(x < 0 ? o.length + x : x, 1)[0] : o.pop();
      }
      case "remove": case "index": {
        const i = o.findIndex(q => $egal(q, x));
        if (i < 0) throw new Error(`${x} absent de la liste`);
        if (n === "index") return i;
        o.splice(i, 1);
        return null;
      }
      case "count": return o.filter(q => $egal(q, x)).length;
      case "clear": o.length = 0; return null;
      case "copy": return [...o];
      case "reverse": o.reverse(); return null;
      case "sort": { const t = $py.sorted(o, new $Cles(cles || {})); o.splice(0, o.length, ...t); return null; }
    }
  } else if (typeof o === "string") {
    const [x, y] = args;
    const rogne = (s, debut, fin) => {
      const c = x == null ? " \t\n\r\u00a0" : x;
      let i = 0, j = s.length;
      if (debut) while (i < j && c.includes(s[i])) i++;
      if (fin) while (j > i && c.includes(s[j - 1])) j--;
      return s.slice(i, j);
    };
    switch (n) {
      case "join": return [...$iter(x)].join(o);
      case "upper": return o.toUpperCase();
      case "lower": return o.toLowerCase();
      case "strip": return rogne(o, true, true);
      case "rstrip": return rogne(o, false, true);
      case "lstrip": return rogne(o, true, false);
      case "split": return x == null ? o.split(/\s+/).filter(Boolean) : o.split(x);
      case "splitlines": return o.split("\n");
      case "replace": return o.split(x).join(y);
      case "count": return o.split(x).length - 1;
      case "startswith": return o.startsWith(x);
      case "endswith": return o.endsWith(x);
      case "isupper": return o === o.toUpperCase() && o !== o.toLowerCase();
      case "format": { const v = [...args]; return o.replace(/\{\}/g, () => $texte(v.shift())); }
      case "index": return o.indexOf(x);
    }
  } else if (o instanceof $Dico) {
    const [x, y] = args;
    switch (n) {
      case "get": return o.has(x) ? o.get(x) : y === undefined ? null : y;
      case "items": return o.paires();
      case "keys": return o.cles();
      case "values": return o.valeurs();
      case "update": for (const [c, v] of x instanceof $Dico ? x.paires() : x) o.set(c, v); return null;
      case "pop": { if (!o.has(x)) { if (y === undefined) throw new Error(`clé absente : ${x}`); return y; } const v = o.get(x); o.delete(x); return v; }
      case "setdefault": if (!o.has(x)) o.set(x, y ?? null); return o.get(x);
      case "add": o.ajouter(x); return null;
      case "discard": case "remove": o.delete(x); return null;
      case "clear": o.m.clear(); return null;
      case "copy": return o instanceof $Ens ? $ens(o) : $dico(o.paires());
    }
  } else {
    if (typeof o[n] !== "function") throw new Error(`méthode inconnue : ${n}`);
    return cles ? $appel(o[n], o, args, cles) : o[n](...args);
  }
  throw new Error(`méthode non gérée : ${n}`);
}

const $extreme = sens => (...a) => {
  const k = $motscles(a), xs = a.length === 1 ? [...$iter(a[0])] : a;
  if (!xs.length) { if ("default" in k) return k.default; throw new Error("max() ou min() d'une suite vide"); }
  const f = k.key || (x => x);
  let r = xs[0], v = f(r);
  for (let i = 1; i < xs.length; i++) { const w = f(xs[i]); if ($compare(w, v) * sens > 0) { r = xs[i]; v = w; } }
  return r;
};
const $py = {
  len: x => (x instanceof $Dico ? x.size : x.length),
  range: (a, b, pas = 1) => { if (b === undefined) [a, b] = [0, a]; const r = []; for (let i = a; pas > 0 ? i < b : i > b; i += pas) r.push(i); return r; },
  max: $extreme(1), min: $extreme(-1),
  enumerate: (x, d = 0) => [...$iter(x)].map((v, i) => [i + d, v]),
  int: (x, base) => { const v = typeof x === "string" ? parseInt(x, base || 10) : Math.trunc(Number(x)); return v === 0 ? 0 : v; },
  float: x => Number(x), bool: $vrai, str: $texte, abs: x => Math.abs(x),
  dict: (...a) => { const k = $motscles(a), d = $dico(a.length ? (a[0] instanceof $Dico ? a[0].paires() : a[0]) : []); for (const n in k) d.set(n, k[n]); return d; },
  round: (x, d) => (d == null ? Number($fixe(x, 0)) + 0 : Number($fixe(x, d))),
  sum: (x, debut = 0) => {  // somme compensée, comme Python 3.12
    let s = debut, c = 0;
    for (const v of $iter(x)) { const y = Number(v), t = s + y; c += Math.abs(s) >= Math.abs(y) ? (s - t) + y : (y - t) + s; s = t; }
    return Number.isFinite(c) ? s + c : s;
  },
  getattr: (o, n, d) => (d !== undefined && !(n in Object(o)) ? d : $attr(o, n)),
  setattr: (o, n, v) => { o[n] = v; return null; },
  hasattr: (o, n) => n in Object(o),
  next: (x, d) => { if (x.length) return x[0]; if (d === undefined) throw new Error("next() sur une suite vide"); return d; },
  set: x => $ens(x || []), list: x => (x === undefined ? [] : [...$iter(x)]), tuple: x => (x === undefined ? [] : [...$iter(x)]),
  any: x => $iter(x).some($vrai), all: x => $iter(x).every($vrai),
  sorted: (...a) => {
    const k = $motscles(a), f = k.key || (x => x), s = k.reverse ? -1 : 1;
    return [...$iter(a[0])].map(x => [f(x), x]).sort((p, q) => s * $compare(p[0], q[0])).map(p => p[1]);
  },
  reversed: x => [...$iter(x)].reverse(),
  zip: (...a) => { const s = a.map(x => [...$iter(x)]); return $py.range(Math.min(...s.map(x => x.length))).map(i => s.map(x => x[i])); },
  map: (f, x) => [...$iter(x)].map(v => f(v)), filter: (f, x) => [...$iter(x)].filter(v => $vrai(f(v))),
  isinstance: (x, t) => (t === $py.str ? typeof x === "string" : t === $py.tuple ? Array.isArray(x) : x instanceof t),
};
const str = $py.str, tuple = $py.tuple, int = $py.int, float = $py.float, dict = $py.dict, list = $py.list, len = $py.len, abs = $py.abs;

const math = {
  pi: Math.PI, sin: Math.sin, cos: Math.cos, sqrt: Math.sqrt, floor: Math.floor, ceil: Math.ceil, log10: Math.log10, exp: Math.exp,
  log: (x, b) => (b === undefined ? Math.log(x) : Math.log(x) / Math.log(b)), radians: a => a * Math.PI / 180, hypot: Math.hypot,
};
const re = { sub: (motif, par, t) => t.replace(new RegExp(motif, "g"), par) };
const unicodedata = { normalize: (f, t) => t.normalize(f), combining: c => (/\p{M}/u.test(c) ? 1 : 0) };
const copy = {
  deepcopy(x, vus = new Map()) {
    if (x === null || typeof x !== "object") return x;
    if (vus.has(x)) return vus.get(x);
    let r;
    if (ArrayBuffer.isView(x)) return x.slice();
    if (Array.isArray(x)) {
      if (!x.length || typeof x[0] === "number" || typeof x[0] === "string") { r = x.slice(); vus.set(x, r); return r; }
      r = []; vus.set(x, r);
      for (const v of x) r.push(copy.deepcopy(v, vus));
    } else if (x instanceof $Dico) {
      r = new x.constructor(); vus.set(x, r);
      for (const [c, v] of x.paires()) r.set(c, copy.deepcopy(v, vus));
    } else {
      r = Object.create(Object.getPrototypeOf(x)); vus.set(x, r);
      for (const n of Object.keys(x)) r[n] = copy.deepcopy(x[n], vus);
    }
    return r;
  },
};

// Générateur aléatoire de Python (Mersenne Twister) : une graine donne la même partie dans les deux versions.
class $Hasard {
  constructor(graine) {
    this.mt = new Uint32Array(624); this.i = 625;
    const cle = [];
    if (graine == null) for (let i = 0; i < 8; i++) cle.push(Math.floor(Math.random() * 2 ** 32));
    else { let g = BigInt(Math.abs(graine)); do { cle.push(Number(g & 0xffffffffn)); g >>= 32n; } while (g); }
    this.semer(19650218);
    const mt = this.mt;
    let i = 1, j = 0;
    for (let k = Math.max(624, cle.length); k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + cle[j] + j;
      i++; j++;
      if (i >= 624) { mt[0] = mt[623]; i = 1; }
      if (j >= cle.length) j = 0;
    }
    for (let k = 623; k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i;
      i++;
      if (i >= 624) { mt[0] = mt[623]; i = 1; }
    }
    mt[0] = 0x80000000;
  }
  semer(s) {
    this.mt[0] = s;
    for (let i = 1; i < 624; i++) this.mt[i] = Math.imul(1812433253, this.mt[i - 1] ^ (this.mt[i - 1] >>> 30)) + i;
    this.i = 624;
  }
  mot() {
    const mt = this.mt;
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.i = 0;
    }
    let y = mt[this.i++];
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18;
    return y >>> 0;
  }
  random() { const a = this.mot() >>> 5, b = this.mot() >>> 6; return (a * 67108864 + b) / 9007199254740992; }
  sous(n) {  // entier de [0, n[
    if (!n) return 0;
    const k = 32 - Math.clz32(n);
    let r = this.mot() >>> (32 - k);
    while (r >= n) r = this.mot() >>> (32 - k);
    return r;
  }
  uniform(a, b) { return a + (b - a) * this.random(); }
  randrange(n) { return this.sous(n); }
  choice(x) { return x[this.sous(x.length)]; }
  shuffle(x) { for (let i = x.length - 1; i > 0; i--) { const j = this.sous(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return null; }
  choices(x, poids, cles) {
    if (poids && !Array.isArray(poids)) { cles = poids; poids = null; }
    const w = poids || (cles && cles.weights), n = (cles && cles.k) || 1, r = [];
    if (!w) { for (let i = 0; i < n; i++) r.push(x[Math.floor(this.random() * x.length)]); return r; }
    const cumul = []; let s = 0;
    for (const v of w) cumul.push(s += v);
    for (let q = 0; q < n; q++) {
      const v = this.random() * s;
      let a = 0, b = x.length - 1;
      while (a < b) { const m = (a + b) >> 1; if (v < cumul[m]) b = m; else a = m + 1; }
      r.push(x[a]);
    }
    return r;
  }
}
const random = { Random: g => new $Hasard(g), random: Math.random };

const $np = {
  where: (c, a, b) => (c ? a : b), maximum: Math.max, minimum: Math.min, log_base: (x, b) => Math.log(x) / Math.log(b),
  interp(x, xs, ys) {
    const n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] <= x) a = m; else b = m; }
    if (x === xs[a]) return ys[a];
    return (ys[a + 1] - ys[a]) / (xs[a + 1] - xs[a]) * (x - xs[a]) + ys[a];
  },
};
$modules["world3.fonctions"] = $np;

$modules['world3.equations'] = (() => {
const interp = $modules['world3.fonctions'].interp;
const log_base = $modules['world3.fonctions'].log_base;
const maximum = $modules['world3.fonctions'].maximum;
const minimum = $modules['world3.fonctions'].minimum;
const where = $modules['world3.fonctions'].where;
let PARAMETRES;
PARAMETRES = $dico([["zero_population_growth_time_use_custom", 0], ["zero_population_growth_time", 4000], ["resource_technology_change_time", 4000], ["resource_technology_change_time_use_custom", 0], ["industrial_output_per_capita_desired_use_custom", 0], ["initial_nonrenewable_resources", 1000000000000.0], ["initial_nonrenewable_resources_use_custom", 0], ["land_life_policy_implementation_time", 4000], ["land_life_policy_time_use_custom", 0], ["land_yield_policy_time", 4000], ["land_yield_policy_time_use_custom", 0], ["persistent_pollution_technology_change_use_custom", 0], ["persistent_pollution_technology_change_time", 4000], ["industrial_output_per_capita_desired", 400], ["industrial_equilibrium_time_use_custom", 0], ["industrial_equilibrium_time", 4000], ["fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_use_custom", 0], ["average_life_of_agricultural_inputs_2", 2], ["average_life_of_agricultural_inputs_2_use_custom", 0], ["fertility_control_effectiveness_time_use_custom", 0], ["fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time", 4000], ["average_life_of_service_capital_2", 20], ["average_life_of_service_capital_2_use_custom", 0], ["fertility_control_effectiveness_time", 4000], ["policy_year_use_custom", 0], ["average_life_of_industrial_capital_2_use_custom", 0], ["average_life_of_industrial_capital_2", 14], ["scenario", 0], ["policy_year", 4000], ["gdp_pc_unit", 1], ["unit_agricultural_input", 1], ["unit_population", 1], ["ha_per_gha", 1000000000.0], ["ha_per_unit_of_pollution", 4], ["one_year", 1], ["ref_hi_gdp", 9508], ["ref_lo_gdp", 24], ["total_land", 1.91], ["initial_arable_land", 900000000.0], ["land_fraction_harvested", 0.7], ["initial_potentially_arable_land", 2300000000.0], ["potentially_arable_land_total", 3200000000.0], ["processing_loss", 0.1], ["desired_food_ratio", 2], ["ind_out_in_1970", 790000000000.0], ["average_life_of_agricultural_inputs_1", 2], ["land_yield_factor_1", 1], ["air_pollution_policy_implementation_time", 4000], ["average_life_of_land_normal", 1000], ["urban_and_industrial_land_development_time", 10], ["initial_urban_and_industrial_land", 8200000.0], ["initial_land_fertility", 600], ["inherent_land_fertility", 600], ["food_shortage_perception_delay", 2], ["subsistence_food_per_capita", 230], ["social_discount", 0.07], ["initial_industrial_capital", 210000000000.0], ["average_life_of_industrial_capital_1", 14], ["fraction_of_industrial_output_allocated_to_consumption_constant_1", 0.43], ["fraction_of_industrial_output_allocated_to_consumption_constant_2", 0.43], ["industrial_capital_output_ratio_1", 3], ["labor_force_participation_fraction", 0.75], ["labor_utilization_fraction_delay_time", 2], ["average_life_of_service_capital_1", 20], ["service_capital_output_ratio_1", 1], ["service_capital_output_ratio_2", 1], ["initial_service_capital", 144000000000.0], ["agricultural_material_toxicity_index", 1], ["assimilation_half_life_in_1970", 1.5], ["desired_persistent_pollution_index", 1.2], ["fraction_of_agricultural_inputs_from_persistent_materials", 0.001], ["fraction_of_resources_from_persistent_materials", 0.02], ["industrial_material_toxicity_index", 10], ["industrial_material_emissions_factor", 0.1], ["persistent_pollution_generation_factor_1", 1], ["initial_persistent_pollution", 25000000.0], ["persistent_pollution_in_1970", 136000000.0], ["persistent_pollution_transmission_delay", 20], ["initial_population_0_to_14", 650000000.0], ["initial_population_15_to_44", 700000000.0], ["initial_population_54_to_64", 190000000.0], ["initial_population_65_plus", 60000000.0], ["desired_completed_family_size_normal", 3.8], ["income_expectation_averaging_time", 3], ["lifetime_perception_delay", 20], ["maximum_total_fertility_normal", 12], ["reproductive_lifetime", 30], ["social_adjustment_delay", 20], ["population_equilibrium_time", 4000], ["thousand", 1000], ["health_services_impact_delay", 20], ["life_expectancy_normal", 28], ["desired_resource_use_rate", 4800000000.0], ["resource_use_factor_1", 1], ["technology_development_delay", 20], ["price_of_food", 0.22]]);
let TABLES;
TABLES = $dico([["zero_population_growth_time_scenario_table", [[6, 7, 9, 10, 11], [4000, 2002, 2002, 1982, 2012]]], ["resource_technology_change_time_scenario_table", [[4, 6, 7, 8, 9, 10, 11], [4000, 2002, 4000, 4000, 2002, 1982, 2012]]], ["resource_technology_change_table_1", [[(-1), 0], [0, 0]]], ["resource_technology_change_table_2", [[(-1), 0], [(-0.04), 0]]], ["initial_nonrenewable_resources_scenario_table", [[1, 2], [1000000000000.0, 2000000000000.0]]], ["land_life_policy_time_scenario_table", [[4, 5, 6, 7, 8, 9, 10, 11], [4000, 2002, 2002, 4000, 4000, 2002, 1982, 2012]]], ["land_yield_policy_time_scenario_table", [[3, 4, 6, 7, 8, 9, 10, 11], [4000, 2002, 2002, 4000, 4000, 2002, 1982, 2012]]], ["land_yield_technology_change_rate_multiplier_table_1", [[0, 1], [0, 0]]], ["land_yield_technology_change_rate_multiplier_table_2", [[0, 1], [0, 0.04]]], ["industrial_output_per_capita_desired_scenario_table", [[7, 8], [400, 350]]], ["persistent_pollution_technology_change_mult_table_1", [[(-1), 0], [0, 0]]], ["persistent_pollution_technology_change_mult_table_2", [[(-1), 0], [(-0.04), 0]]], ["persistent_pollution_technology_change_scenario_table", [[2, 3, 6, 7, 8, 9, 10, 11], [4000, 2002, 2002, 4000, 4000, 2002, 1982, 2012]]], ["industrial_equilibrium_time_scenario_table", [[7, 8, 9, 10, 11], [4000, 2002, 2002, 1982, 2012]]], ["fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_scenario_table", [[1, 2, 10, 11], [4000, 2002, 2002, 2012]]], ["average_life_of_agricultural_inputs_scenario_table", [[7, 8], [2, 2.5]]], ["fertility_control_effectiveness_time_scenario_table", [[6, 7, 9, 10, 11], [4000, 2002, 2002, 1982, 2012]]], ["average_life_of_service_capital_scenario_table", [[7, 8], [20, 25]]], ["average_life_of_industrial_capital_scenario_table", [[7, 8], [14, 18]]], ["policy_year_scenario_table", [[0, 1, 2, 3, 6, 7, 8, 9, 10], [4000, 4000, 4000, 2002, 2002, 4000, 2002, 2002, 1982]]], ["education_index_lookup", [[0, 1000, 2000, 3000, 4000, 5000, 6000, 7000], [0, 0.81, 0.88, 0.92, 0.95, 0.98, 0.99, 1]]], ["gdp_per_capita_lookup", [[0, 200, 400, 600, 800, 1000], [120, 600, 1200, 1800, 2500, 3200]]], ["life_expectancy_index_lookup", [[25, 35, 45, 55, 65, 75, 85], [0, 0.16, 0.33, 0.5, 0.67, 0.84, 1]]], ["development_cost_per_hectare_table", [[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], [100000, 7400, 5200, 3500, 2400, 1500, 750, 300, 150, 75, 50]]], ["fraction_industrial_output_allocated_to_agriculture_table_1", [[0, 0.5, 1, 1.5, 2, 2.5], [0.4, 0.2, 0.1, 0.025, 0, 0]]], ["fraction_industrial_output_allocated_to_agriculture_table_2", [[0, 0.5, 1, 1.5, 2, 2.5], [0.4, 0.2, 0.1, 0.025, 0, 0]]], ["indicated_food_per_capita_table_1", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [230, 480, 690, 850, 970, 1070, 1150, 1210, 1250]]], ["indicated_food_per_capita_table_2", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [230, 480, 690, 850, 970, 1070, 1150, 1210, 1250]]], ["land_yield_multiplier_from_capital_table", [[0, 40, 80, 120, 160, 200, 240, 280, 320, 360, 400, 440, 480, 520, 560, 600, 640, 680, 720, 760, 800, 840, 880, 920, 960, 1000], [1, 3, 4.5, 5, 5.3, 5.6, 5.9, 6.1, 6.35, 6.6, 6.9, 7.2, 7.4, 7.6, 7.8, 8, 8.2, 8.4, 8.6, 8.8, 9, 9.2, 9.4, 9.6, 9.8, 10]]], ["land_yield_multipler_from_air_pollution_table_1", [[0, 10, 20, 30], [1, 1, 0.7, 0.4]]], ["land_yield_multipler_from_air_pollution_table_2", [[0, 10, 20, 30], [1, 1, 0.98, 0.95]]], ["land_life_multiplier_from_land_yield_table_1", [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1.2, 1, 0.63, 0.36, 0.16, 0.055, 0.04, 0.025, 0.015, 0.01]]], ["land_life_multiplier_from_land_yield_table_2", [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1.2, 1, 0.63, 0.36, 0.29, 0.26, 0.24, 0.22, 0.21, 0.2]]], ["urban_and_industrial_land_required_per_capita_table", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [0.005, 0.008, 0.015, 0.025, 0.04, 0.055, 0.07, 0.08, 0.09]]], ["land_fertility_degredation_rate_table", [[0, 10, 20, 30], [0, 0.1, 0.3, 0.5]]], ["land_fertility_regeneration_time_table", [[0, 0.02, 0.04, 0.06, 0.08, 0.1], [20, 13, 8, 4, 2, 2]]], ["fraction_of_agricultural_inputs_for_land_maintenance_table", [[0, 1, 2, 3, 4], [0, 0.04, 0.07, 0.09, 0.1]]], ["fraction_of_agricultural_inputs_allocated_to_land_development_table", [[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], [0, 0.05, 0.15, 0.3, 0.5, 0.7, 0.85, 0.95, 1]]], ["marginal_land_yield_multiplier_from_capital_table", [[0, 40, 80, 120, 160, 200, 240, 280, 320, 360, 400, 440, 480, 520, 560, 600], [0.075, 0.03, 0.015, 0.011, 0.009, 0.008, 0.007, 0.006, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.005]]], ["industrial_capital_output_ratio_multiplier_from_resource_table", [[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], [3.75, 3.6, 3.47, 3.36, 3.25, 3.16, 3.1, 3.06, 3.02, 3.01, 3]]], ["fraction_of_industrial_output_allocated_to_consumption_variable_table", [[0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2], [0.3, 0.32, 0.34, 0.36, 0.38, 0.43, 0.73, 0.77, 0.81, 0.82, 0.83]]], ["industrial_capital_output_ratio_multiplier_from_pollution_table", [[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], [1.25, 1.2, 1.15, 1.11, 1.08, 1.05, 1.03, 1.02, 1.01, 1, 1]]], ["industrial_capital_output_ratio_multiplier_table", [[1, 1.2, 1.4, 1.6, 1.8, 2], [1, 1.05, 1.12, 1.25, 1.35, 1.5]]], ["capacity_utilization_fraction_table", [[1, 3, 5, 7, 9, 11], [1, 0.9, 0.7, 0.3, 0.1, 0.1]]], ["jobs_per_hectare_table", [[2, 6, 10, 14, 18, 22, 26, 30], [2, 0.5, 0.4, 0.3, 0.27, 0.24, 0.2, 0.2]]], ["jobs_per_industrial_capital_unit_table", [[50, 200, 350, 500, 650, 800], [0.37, 0.18, 0.12, 0.09, 0.07, 0.06]]], ["jobs_per_service_capital_unit_table", [[50, 200, 350, 500, 650, 800], [1.1, 0.6, 0.35, 0.2, 0.15, 0.15]]], ["fraction_of_industrial_output_allocated_to_services_table_1", [[0, 0.5, 1, 1.5, 2], [0.3, 0.2, 0.1, 0.05, 0]]], ["fraction_of_industrial_output_allocated_to_services_table_2", [[0, 0.5, 1, 1.5, 2], [0.3, 0.2, 0.1, 0.05, 0]]], ["indicated_services_output_per_capita_table_1", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [40, 300, 640, 1000, 1220, 1450, 1650, 1800, 2000]]], ["indicated_services_output_per_capita_table_2", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [40, 300, 640, 1000, 1220, 1450, 1650, 1800, 2000]]], ["assimilation_half_life_mult_table", [[1, 251, 501, 751, 1001], [1, 11, 21, 31, 41]]], ["mortality_45_to_64_table", [[20, 30, 40, 50, 60, 70, 80], [0.0562, 0.0373, 0.0252, 0.0171, 0.0118, 0.0083, 0.006]]], ["mortality_65_plus_table", [[20, 30, 40, 50, 60, 70, 80], [0.13, 0.11, 0.09, 0.07, 0.06, 0.05, 0.04]]], ["mortality_0_to_14_table", [[20, 30, 40, 50, 60, 70, 80], [0.0567, 0.0366, 0.0243, 0.0155, 0.0082, 0.0023, 0.001]]], ["mortality_15_to_44_table", [[20, 30, 40, 50, 60, 70, 80], [0.0266, 0.0171, 0.011, 0.0065, 0.004, 0.0016, 0.0008]]], ["completed_multiplier_from_perceived_lifetime_table", [[0, 10, 20, 30, 40, 50, 60, 70, 80], [3, 2.1, 1.6, 1.4, 1.3, 1.2, 1.1, 1.05, 1]]], ["family_response_to_social_norm_table", [[(-0.2), (-0.1), 0, 0.1, 0.2], [0.5, 0.6, 0.7, 0.85, 1]]], ["fecundity_multiplier_table", [[0, 10, 20, 30, 40, 50, 60, 70, 80], [0, 0.2, 0.4, 0.6, 0.7, 0.75, 0.79, 0.84, 0.87]]], ["fertility_control_effectiveness_table", [[0, 0.5, 1, 1.5, 2, 2.5, 3], [0.75, 0.85, 0.9, 0.95, 0.98, 0.99, 1]]], ["fraction_services_allocated_to_fertility_control_table", [[0, 2, 4, 6, 8, 10], [0, 0.005, 0.015, 0.025, 0.03, 0.035]]], ["social_family_size_normal_table", [[0, 200, 400, 600, 800], [1.25, 0.94, 0.715, 0.59, 0.5]]], ["crowding_multiplier_from_industry_table", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [0.5, 0.05, (-0.1), (-0.08), (-0.02), 0.05, 0.1, 0.15, 0.2]]], ["fraction_of_population_urban_table", [[0, 2000000000.0, 4000000000.0, 6000000000.0, 8000000000.0, 10000000000.0, 12000000000.0, 14000000000.0, 16000000000.0], [0, 0.2, 0.4, 0.5, 0.58, 0.65, 0.72, 0.78, 0.8]]], ["health_services_per_capita_table", [[0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000], [0, 20, 50, 95, 140, 175, 200, 220, 230]]], ["lifetime_multiplier_from_food_table", [[0, 1, 2, 3, 4, 5], [0, 1, 1.43, 1.5, 1.5, 1.5]]], ["lifetime_multiplier_from_health_services_1_table", [[0, 20, 40, 60, 80, 100], [1, 1.1, 1.4, 1.6, 1.7, 1.8]]], ["lifetime_multiplier_from_health_services_2_table", [[0, 20, 40, 60, 80, 100], [1, 1.5, 1.9, 2, 2, 2]]], ["lifetime_multiplier_from_persistent_pollution_table", [[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], [1, 0.99, 0.97, 0.95, 0.9, 0.85, 0.75, 0.65, 0.55, 0.4, 0.2]]], ["fraction_of_capital_allocated_to_obtaining_resources_1_table", [[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], [1, 0.9, 0.7, 0.5, 0.2, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05]]], ["fraction_of_capital_allocated_to_obtaining_resources_2_table", [[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], [1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05]]], ["per_capita_resource_use_mult_table", [[0, 200, 400, 600, 800, 1000, 1200, 1400, 1600], [0, 0.85, 2.6, 3.4, 3.8, 4.1, 4.4, 4.7, 5]]]]);
let INTERRUPTEURS;
INTERRUPTEURS = $dico([["average_life_of_agricultural_inputs_2", "average_life_of_agricultural_inputs_2_use_custom"], ["average_life_of_industrial_capital_2", "average_life_of_industrial_capital_2_use_custom"], ["average_life_of_service_capital_2", "average_life_of_service_capital_2_use_custom"], ["fertility_control_effectiveness_time", "fertility_control_effectiveness_time_use_custom"], ["fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time", "fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_use_custom"], ["industrial_equilibrium_time", "industrial_equilibrium_time_use_custom"], ["industrial_output_per_capita_desired", "industrial_output_per_capita_desired_use_custom"], ["initial_nonrenewable_resources", "initial_nonrenewable_resources_use_custom"], ["land_life_policy_implementation_time", "land_life_policy_time_use_custom"], ["land_yield_policy_time", "land_yield_policy_time_use_custom"], ["persistent_pollution_technology_change_time", "persistent_pollution_technology_change_use_custom"], ["policy_year", "policy_year_use_custom"], ["resource_technology_change_time", "resource_technology_change_time_use_custom"], ["zero_population_growth_time", "zero_population_growth_time_use_custom"]]);
let VARIABLES;
VARIABLES = $dico([["zero_population_growth_time_s", ["zero population growth time s", "year"]], ["resource_technology_change_time_s", ["resource technology change time s", "year"]], ["resource_technology_change_rate_multiplier", ["resource technology change rate multiplier", "1/year"]], ["resource_technology_change_rate_multiplier_1", ["resource technology change rate multiplier 1", "1/year"]], ["resource_technology_change_rate_multiplier_2", ["resource technology change rate multiplier 2", "1/year"]], ["initial_nonrenewable_resources_s", ["initial nonrenewable resources s", "Resource units"]], ["land_life_policy_implementation_time_s", ["land life policy implementation time s", "year"]], ["land_yield_policy_time_s", ["land yield policy time s", "year"]], ["land_yield_technology_change_rate_multiplier", ["land yield technology change rate multiplier", "1/year"]], ["land_yield_technology_change_rate_multiplier_1", ["land yield technology change rate multiplier 1", "1/year"]], ["land_yield_technology_change_rate_multiplier_2", ["land yield technology change rate multiplier 2", "1/year"]], ["industrial_output_per_capita_desired_s", ["industrial output per capita desired s", "$/(Person*year)"]], ["persistent_pollution_technology_change_time_s", ["persistent pollution technology change time s", "year"]], ["persistent_pollution_technology_change_multiplier", ["persistent pollution technology change multiplier", "1/year"]], ["persistent_pollution_technology_change_multiplier_1", ["persistent pollution technology change multiplier 1", "1/year"]], ["persistent_pollution_technology_change_multiplier_2", ["persistent pollution technology change multiplier 2", "1/year"]], ["industrial_equilibrium_time_s", ["industrial equilibrium time s", "year"]], ["average_life_of_agricultural_inputs_2_s", ["average life of agricultural inputs 2 s", "year"]], ["fertility_control_effectiveness_time_s", ["fertility control effectiveness time s", "year"]], ["average_life_of_service_capital_2_s", ["average life of service capital 2 s", "year"]], ["fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_s", ["fraction of industrial capital allocated to obtaining resources switch time s", "year"]], ["average_life_of_industrial_capital_2_s", ["average life of industrial capital 2 s", "year"]], ["absorption_land_gha", ["Absorption Land (GHA)", "Ghectares"]], ["arable_land_in_gigahectares_gha", ["Arable Land in Gigahectares (GHA)", "Ghectares"]], ["education_index", ["Education Index", "Dmnl"]], ["gdp_index", ["GDP Index", "Dmnl"]], ["gdp_per_capita", ["GDP per capita", "$/(year*Person)"]], ["human_ecological_footprint", ["Human Ecological Footprint", "Dmnl"]], ["human_welfare_index", ["Human Welfare Index", "Dmnl"]], ["life_expectancy_index", ["Life Expectancy Index", "Dmnl"]], ["urban_land_gha", ["Urban Land (GHA)", "Ghectares"]], ["arable_land", ["Arable Land", "hectare"]], ["development_cost_per_hectare", ["development cost per hectare", "$/hectare"]], ["food", ["food", "Veg equiv kg/year"]], ["food_per_capita", ["food per capita", "Veg equiv kg/(Person*year)"]], ["land_development_rate", ["land development rate", "hectare/year"]], ["land_fr_cult", ["land fr cult", "Dmnl"]], ["fraction_of_industrial_output_allocated_to_agriculture_1", ["fraction of industrial output allocated to agriculture 1", "Dmnl"]], ["fraction_of_industrial_output_allocated_to_agriculture_2", ["fraction of industrial output allocated to agriculture 2", "Dmnl"]], ["indicated_food_per_capita_1", ["indicated food per capita 1", "Veg equiv kg/(Person*year)"]], ["indicated_food_per_capita_2", ["indicated food per capita 2", "Veg equiv kg/(Person*year)"]], ["potentially_arable_land", ["Potentially Arable Land", "hectare"]], ["fraction_of_industrial_output_allocated_to_agriculture", ["fraction of industrial output allocated to agriculture", "Dmnl"]], ["indicated_food_per_capita", ["indicated food per capita", "Veg equiv kg/(Person*year)"]], ["total_agricultural_investment", ["total agricultural investment", "$/year"]], ["land_yield_technology_change_rate", ["land yield technology change rate", "1/year"]], ["agricultural_inputs", ["Agricultural Inputs", "$/year"]], ["average_life_agricultural_inputs", ["average life agricultural inputs", "year"]], ["agricultural_input_per_hectare", ["agricultural input per hectare", "$/(year*hectare)"]], ["current_agricultural_inputs", ["current agricultural inputs", "$/year"]], ["land_yield", ["land yield", "Veg equiv kg/(year*hectare)"]], ["land_yield_multiplier_from_capital", ["land yield multiplier from capital", "Dmnl"]], ["land_yield_factor_2", ["land yield factor 2", "Dmnl"]], ["land_yield_multipler_from_air_pollution_1", ["land yield multipler from air pollution 1", "Dmnl"]], ["land_yield_multiplier_from_air_pollution_2", ["land yield multiplier from air pollution 2", "Dmnl"]], ["land_yield_multiplier_from_technology", ["land yield multiplier from technology", "Dmnl"]], ["land_yield_multiplier_from_air_pollution", ["land yield multiplier from air pollution", "Dmnl"]], ["land_yield_technology", ["Land Yield Technology", "Dmnl"]], ["average_life_of_land", ["average life of land", "year"]], ["land_erosion_rate", ["land erosion rate", "hectare/year"]], ["land_removal_for_urban_and_industrial_use", ["land removal for urban and industrial use", "hectare/year"]], ["land_life_multiplier_from_land_yield_1", ["land life multiplier from land yield 1", "Dmnl"]], ["land_life_multiplier_from_land_yield_2", ["land life multiplier from land yield 2", "Dmnl"]], ["land_life_multiplier_from_land_yield", ["land life multiplier from land yield", "Dmnl"]], ["urban_and_industrial_land_required_per_capita", ["urban and industrial land required per capita", "hectare/Person"]], ["urban_and_industrial_land_required", ["urban and industrial land required", "hectare"]], ["urban_and_industrial_land", ["Urban and Industrial Land", "hectare"]], ["land_fertility_degredation", ["land fertility degredation", "Veg equiv kg/(year*year*hectare)"]], ["land_fertility_degredation_rate", ["land fertility degredation rate", "1/year"]], ["land_fertility", ["Land Fertility", "Veg equiv kg/(year*hectare)"]], ["land_fertility_regeneration", ["land fertility regeneration", "Veg equiv kg/(year*year*hectare)"]], ["land_fertility_regeneration_time", ["land fertility regeneration time", "year"]], ["perceived_food_ratio", ["Perceived Food Ratio", "Dmnl"]], ["food_ratio", ["food ratio", "Dmnl"]], ["fraction_of_agricultural_inputs_for_land_maintenance", ["fraction of agricultural inputs for land maintenance", "Dmnl"]], ["fraction_of_agricultural_inputs_allocated_to_land_development", ["fraction of agricultural inputs allocated to land development", "Dmnl"]], ["marginal_land_yield_multiplier_from_capital", ["marginal land yield multiplier from capital", "hectare/$"]], ["marginal_productivity_of_agricultural_inputs", ["marginal productivity of agricultural inputs", "Veg equiv kg/$"]], ["marginal_productivity_of_land_development", ["marginal productivity of land development", "Veg equiv kg/$"]], ["industrial_capital_output_ratio_multiplier_from_resource_conservation_technology", ["industrial capital output ratio multiplier from resource conservation technology", "year"]], ["industrial_capital_output_ratio_multiplier_from_pollution_technology", ["industrial capital output ratio multiplier from pollution technology", "Dmnl"]], ["industrial_capital_output_ratio_multiplier_from_land_yield_technology", ["industrial capital output ratio multiplier from land yield technology", "Dmnl"]], ["fraction_of_industrial_output_allocated_to_investment", ["fraction of industrial output allocated to investment", "Dmnl"]], ["industrial_capital_depreciation", ["industrial capital depreciation", "$/year"]], ["industrial_capital_investment", ["industrial capital investment", "$/year"]], ["industrial_output_per_capita", ["industrial output per capita", "$/(Person*year)"]], ["industrial_capital", ["Industrial Capital", "$"]], ["industrial_output", ["industrial output", "$/year"]], ["fraction_of_industrial_output_allocated_to_consumption_constant", ["fraction of industrial output allocated to consumption constant", "Dmnl"]], ["fraction_of_industrial_output_allocated_to_consumption_variable", ["fraction of industrial output allocated to consumption variable", "Dmnl"]], ["industrial_capital_output_ratio_2", ["industrial capital output ratio 2", "year"]], ["average_life_of_industrial_capital", ["average life of industrial capital", "year"]], ["fraction_of_industrial_output_allocated_to_consumption", ["fraction of industrial output allocated to consumption", "Dmnl"]], ["industrial_capital_output_ratio", ["industrial capital output ratio", "year"]], ["delayed_labor_utilization_fraction", ["Delayed Labor Utilization Fraction", "Dmnl"]], ["capacity_utilization_fraction", ["capacity utilization fraction", "Dmnl"]], ["jobs", ["jobs", "Person"]], ["jobs_per_hectare", ["jobs per hectare", "Person/hectare"]], ["jobs_per_industrial_capital_unit", ["jobs per industrial capital unit", "Person/$"]], ["jobs_per_service_capital_unit", ["jobs per service capital unit", "Person/$"]], ["labor_force", ["labor force", "Person"]], ["labor_utilization_fraction", ["labor utilization fraction", "Dmnl"]], ["potential_jobs_agricultural_sector", ["potential jobs agricultural sector", "Person"]], ["potential_jobs_industrial_sector", ["potential jobs industrial sector", "Person"]], ["potential_jobs_service_sector", ["potential jobs service sector", "Person"]], ["fraction_of_industrial_output_allocated_to_services_1", ["fraction of industrial output allocated to services 1", "Dmnl"]], ["fraction_of_industrial_output_allocated_to_services_2", ["fraction of industrial output allocated to services 2", "Dmnl"]], ["indicated_services_output_per_capita_1", ["indicated services output per capita 1", "$/(Person*year)"]], ["indicated_services_output_per_capita_2", ["indicated services output per capita 2", "$/(Person*year)"]], ["average_life_of_service_capital", ["average life of service capital", "year"]], ["fraction_of_industrial_output_allocated_to_services", ["fraction of industrial output allocated to services", "Dmnl"]], ["indicated_services_output_per_capita", ["indicated services output per capita", "$/(Person*year)"]], ["service_capital_output_ratio", ["service capital output ratio", "year"]], ["service_capital_depreciation", ["service capital depreciation", "$/year"]], ["service_capital_investment", ["service capital investment", "$/year"]], ["service_output_per_capita", ["service output per capita", "$/(Person*year)"]], ["service_capital", ["Service Capital", "$"]], ["service_output", ["service output", "$/year"]], ["policy_year_s", ["POLICY YEAR s", "year"]], ["persistent_pollution_technology_change_rate", ["persistent pollution technology change rate", "1/year"]], ["assimilation_half_life", ["assimilation half life", "year"]], ["assimilation_half_life_multiplier", ["assimilation half life multiplier", "Dmnl"]], ["persistent_pollution_generation_factor_2", ["persistent pollution generation factor 2", "Dmnl"]], ["persistent_pollution", ["Persistent Pollution", "Pollution units"]], ["persistent_pollution_generation_industry", ["persistent pollution generation industry", "Pollution units/year"]], ["persistent_pollution_generation_agriculture", ["persistent pollution generation agriculture", "Pollution units/year"]], ["persistent_pollution_generation_rate", ["persistent pollution generation rate", "Pollution units/year"]], ["persistent_pollution_appearance_rate", ["persistent pollution appearance rate", "Pollution units/year"]], ["persistent_pollution_assimilation_rate", ["persistent pollution assimilation rate", "Pollution units/year"]], ["persistent_pollution_index", ["persistent pollution index", "Dmnl"]], ["persistent_pollution_technology", ["Persistent Pollution Technology", "Dmnl"]], ["persistent_pollution_generation_factor", ["persistent pollution generation factor", "Dmnl"]], ["deaths_0_to_14", ["deaths 0 to 14", "Person/year"]], ["deaths_15_to_44", ["deaths 15 to 44", "Person/year"]], ["deaths_45_to_64", ["deaths 45 to 64", "Person/year"]], ["deaths_65_plus", ["deaths 65 plus", "Person/year"]], ["maturation_14_to_15", ["maturation 14 to 15", "Person/year"]], ["maturation_44_to_45", ["maturation 44 to 45", "Person/year"]], ["maturation_64_to_65", ["maturation 64 to 65", "Person/year"]], ["mortality_45_to_64", ["mortality 45 to 64", "1/year"]], ["mortality_65_plus", ["mortality 65 plus", "1/year"]], ["mortality_0_to_14", ["mortality 0 to 14", "1/year"]], ["mortality_15_to_44", ["mortality 15 to 44", "1/year"]], ["population_0_to_14", ["Population 0 To 14", "Person"]], ["population_15_to_44", ["Population 15 To 44", "Person"]], ["population_45_to_64", ["Population 45 To 64", "Person"]], ["population_65_plus", ["Population 65 Plus", "Person"]], ["population", ["population", "Person"]], ["average_industrial_output_per_capita", ["average industrial output per capita", "$/(Person*year)"]], ["birth_rate", ["birth rate", "C/year"]], ["births", ["births", "Person/year"]], ["completed_multiplier_from_perceived_lifetime", ["completed multiplier from perceived lifetime", "Dmnl"]], ["delayed_industrial_output_per_capita", ["delayed industrial output per capita", "$/(Person*year)"]], ["desired_completed_family_size", ["desired completed family size", "Dmnl"]], ["desired_total_fertility", ["desired total fertility", "Dmnl"]], ["family_income_expectation", ["family income expectation", "Dmnl"]], ["family_response_to_social_norm", ["family response to social norm", "Dmnl"]], ["fecundity_multiplier", ["fecundity multiplier", "Dmnl"]], ["fertility_control_allocation_per_capita", ["fertility control allocation per capita", "$/(Person*year)"]], ["fertility_control_effectiveness", ["fertility control effectiveness", "Dmnl"]], ["fertility_control_facilities_per_capita", ["fertility control facilities per capita", "$/(Person*year)"]], ["fraction_services_allocated_to_fertility_control", ["fraction services allocated to fertility control", "Dmnl"]], ["maximum_total_fertility", ["maximum total fertility", "Dmnl"]], ["need_for_fertility_control", ["need for fertility control", "Dmnl"]], ["perceived_life_expectancy", ["perceived life expectancy", "year"]], ["social_family_size_normal", ["social family size normal", "Dmnl"]], ["total_fertility", ["total fertility", "Dmnl"]], ["crowding_multiplier_from_industry", ["crowding multiplier from industry", "Dmnl"]], ["death_rate", ["death rate", "C/year"]], ["deaths", ["deaths", "Person/year"]], ["effective_health_services_per_capita", ["effective health services per capita", "$/(Person*year)"]], ["fraction_of_population_urban", ["fraction of population urban", "Dmnl"]], ["health_services_per_capita", ["health services per capita", "$/(Person*year)"]], ["life_expectancy", ["life expectancy", "year"]], ["lifetime_multiplier_from_crowding", ["lifetime multiplier from crowding", "Dmnl"]], ["lifetime_multiplier_from_food", ["lifetime multiplier from food", "Dmnl"]], ["lifetime_multiplier_from_health_services", ["lifetime multiplier from health services", "Dmnl"]], ["lifetime_multiplier_from_health_services_1", ["lifetime multiplier from health services 1", "Dmnl"]], ["lifetime_multiplier_from_health_services_2", ["lifetime multiplier from health services 2", "Dmnl"]], ["lifetime_multiplier_from_persistent_pollution", ["lifetime multiplier from persistent pollution", "Dmnl"]], ["resource_technology_change_rate", ["resource technology change rate", "1/year"]], ["fraction_of_resources_remaining", ["fraction of resources remaining", "Dmnl"]], ["resource_usage_rate", ["resource usage rate", "Resource units/year"]], ["nonrenewable_resources", ["Nonrenewable Resources", "Resource units"]], ["fraction_of_capital_allocated_to_obtaining_resources_1", ["fraction of capital allocated to obtaining resources 1", "Dmnl"]], ["fraction_of_capital_allocated_to_obtaining_resources_2", ["fraction of capital allocated to obtaining resources 2", "Dmnl"]], ["resource_use_fact_2", ["resource use fact 2", "Dmnl"]], ["per_capita_resource_use_multiplier", ["per capita resource use multiplier", "Resource unit/(Person*year)"]], ["resource_conservation_technology", ["Resource Conservation Technology", "Dmnl"]], ["fraction_of_industrial_capital_allocated_to_obtaining_resources", ["fraction of industrial capital allocated to obtaining resources", "Dmnl"]], ["resource_use_factor", ["resource use factor", "Dmnl"]], ["consumed_industrial_output", ["consumed industrial output", "$/year"]], ["consumed_industrial_output_per_capita", ["consumed industrial output per capita", "$/(Person*year)"]], ["fraction_of_output_in_agriculture", ["fraction of output in agriculture", "Dmnl"]], ["fraction_of_output_in_industry", ["fraction of output in industry", "Dmnl"]], ["fraction_of_output_in_services", ["fraction of output in services", "Dmnl"]], ["persistent_pollution_intensity_industry", ["persistent pollution intensity industry", "Pollution units/$"]], ["resource_use_intensity", ["resource use intensity", "Resource units/$"]]]);
let STOCKS;
STOCKS = ["arable_land", "potentially_arable_land", "agricultural_inputs", "land_yield_factor_2_1", "land_yield_factor_2_2", "land_yield_factor_2_3", "land_yield_technology", "urban_and_industrial_land", "land_fertility", "perceived_food_ratio", "industrial_capital", "delayed_labor_utilization_fraction", "service_capital", "persistent_pollution_generation_factor_2_1", "persistent_pollution_generation_factor_2_2", "persistent_pollution_generation_factor_2_3", "persistent_pollution", "persistent_pollution_appearance_rate_1", "persistent_pollution_appearance_rate_2", "persistent_pollution_appearance_rate_3", "persistent_pollution_technology", "population_0_to_14", "population_15_to_44", "population_45_to_64", "population_65_plus", "average_industrial_output_per_capita", "delayed_industrial_output_per_capita_1", "delayed_industrial_output_per_capita_2", "delayed_industrial_output_per_capita_3", "fertility_control_facilities_per_capita_1", "fertility_control_facilities_per_capita_2", "fertility_control_facilities_per_capita_3", "perceived_life_expectancy_1", "perceived_life_expectancy_2", "perceived_life_expectancy_3", "effective_health_services_per_capita", "nonrenewable_resources", "resource_use_fact_2_1", "resource_use_fact_2_2", "resource_use_fact_2_3", "resource_conservation_technology"];
const reglages = $fonction(function (p, tab) {
  let r;
  r = ({});
  r.zero_population_growth_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.zero_population_growth_time_use_custom, 1)), p.zero_population_growth_time, $np.interp(p.scenario, ...$iter(tab.zero_population_growth_time_scenario_table)));
  r.resource_technology_change_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.resource_technology_change_time_use_custom, 1)), p.resource_technology_change_time, $np.interp(p.scenario, ...$iter(tab.resource_technology_change_time_scenario_table)));
  r.initial_nonrenewable_resources_s = $np.where(($egal(p.scenario, 0) | $egal(p.initial_nonrenewable_resources_use_custom, 1)), p.initial_nonrenewable_resources, $np.interp(p.scenario, ...$iter(tab.initial_nonrenewable_resources_scenario_table)));
  r.land_life_policy_implementation_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.land_life_policy_time_use_custom, 1)), p.land_life_policy_implementation_time, $np.interp(p.scenario, ...$iter(tab.land_life_policy_time_scenario_table)));
  r.land_yield_policy_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.land_yield_policy_time_use_custom, 1)), p.land_yield_policy_time, $np.interp(p.scenario, ...$iter(tab.land_yield_policy_time_scenario_table)));
  r.industrial_output_per_capita_desired_s = $np.where(($egal(p.scenario, 0) | $egal(p.industrial_output_per_capita_desired_use_custom, 1)), p.industrial_output_per_capita_desired, $np.interp(p.scenario, ...$iter(tab.industrial_output_per_capita_desired_scenario_table)));
  r.persistent_pollution_technology_change_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.persistent_pollution_technology_change_use_custom, 1)), p.persistent_pollution_technology_change_time, $np.interp(p.scenario, ...$iter(tab.persistent_pollution_technology_change_scenario_table)));
  r.industrial_equilibrium_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.industrial_equilibrium_time_use_custom, 1)), p.industrial_equilibrium_time, $np.interp(p.scenario, ...$iter(tab.industrial_equilibrium_time_scenario_table)));
  r.average_life_of_agricultural_inputs_2_s = $np.where(($egal(p.scenario, 0) | $egal(p.average_life_of_agricultural_inputs_2_use_custom, 1)), p.average_life_of_agricultural_inputs_2, $np.interp(p.scenario, ...$iter(tab.average_life_of_agricultural_inputs_scenario_table)));
  r.fertility_control_effectiveness_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.fertility_control_effectiveness_time_use_custom, 1)), p.fertility_control_effectiveness_time, $np.interp(p.scenario, ...$iter(tab.fertility_control_effectiveness_time_scenario_table)));
  r.average_life_of_service_capital_2_s = $np.where(($egal(p.scenario, 0) | $egal(p.average_life_of_service_capital_2_use_custom, 1)), p.average_life_of_service_capital_2, $np.interp(p.scenario, ...$iter(tab.average_life_of_service_capital_scenario_table)));
  r.fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_s = $np.where(($egal(p.scenario, 0) | $egal(p.fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_use_custom, 1)), p.fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time, $np.interp(p.scenario, ...$iter(tab.fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_scenario_table)));
  r.average_life_of_industrial_capital_2_s = $np.where(($egal(p.scenario, 0) | $egal(p.average_life_of_industrial_capital_2_use_custom, 1)), p.average_life_of_industrial_capital_2, $np.interp(p.scenario, ...$iter(tab.average_life_of_industrial_capital_scenario_table)));
  r.policy_year_s = $np.where(($egal(p.scenario, 0) | $egal(p.policy_year_use_custom, 1)), p.policy_year, $np.interp(p.scenario, ...$iter(tab.policy_year_scenario_table)));
  return r;
  return null;
}, ['p', 'tab']);
const initialiser = $fonction(function (t, p, tab, r) {
  let agricultural_input_per_hectare, agricultural_inputs, arable_land, average_industrial_output_per_capita, capacity_utilization_fraction, completed_multiplier_from_perceived_lifetime, crowding_multiplier_from_industry, current_agricultural_inputs, delayed_industrial_output_per_capita, delayed_labor_utilization_fraction, desired_completed_family_size, desired_total_fertility, e, effective_health_services_per_capita, family_income_expectation, family_response_to_social_norm, fecundity_multiplier, fertility_control_allocation_per_capita, fertility_control_facilities_per_capita, food, food_per_capita, food_ratio, fraction_of_agricultural_inputs_for_land_maintenance, fraction_of_capital_allocated_to_obtaining_resources_1, fraction_of_capital_allocated_to_obtaining_resources_2, fraction_of_industrial_capital_allocated_to_obtaining_resources, fraction_of_population_urban, fraction_of_resources_remaining, fraction_services_allocated_to_fertility_control, health_services_per_capita, industrial_capital, industrial_capital_output_ratio, industrial_capital_output_ratio_2, industrial_capital_output_ratio_multiplier_from_land_yield_technology, industrial_capital_output_ratio_multiplier_from_pollution_technology, industrial_capital_output_ratio_multiplier_from_resource_conservation_technology, industrial_output, industrial_output_per_capita, land_fertility, land_yield, land_yield_factor_2, land_yield_multipler_from_air_pollution_1, land_yield_multiplier_from_air_pollution, land_yield_multiplier_from_air_pollution_2, land_yield_multiplier_from_capital, land_yield_multiplier_from_technology, land_yield_technology, life_expectancy, lifetime_multiplier_from_crowding, lifetime_multiplier_from_food, lifetime_multiplier_from_health_services, lifetime_multiplier_from_health_services_1, lifetime_multiplier_from_health_services_2, lifetime_multiplier_from_persistent_pollution, maximum_total_fertility, need_for_fertility_control, nonrenewable_resources, per_capita_resource_use_multiplier, perceived_food_ratio, perceived_life_expectancy, persistent_pollution, persistent_pollution_appearance_rate, persistent_pollution_generation_agriculture, persistent_pollution_generation_factor, persistent_pollution_generation_factor_2, persistent_pollution_generation_industry, persistent_pollution_generation_rate, persistent_pollution_index, persistent_pollution_technology, population, population_0_to_14, population_15_to_44, population_45_to_64, population_65_plus, potentially_arable_land, resource_conservation_technology, resource_use_fact_2, resource_use_factor, service_capital, service_capital_output_ratio, service_output, service_output_per_capita, social_family_size_normal, urban_and_industrial_land;
  arable_land = p.initial_arable_land;
  potentially_arable_land = p.initial_potentially_arable_land;
  current_agricultural_inputs = 5000000000.0;
  agricultural_inputs = current_agricultural_inputs;
  land_yield_technology = 1;
  land_yield_factor_2 = land_yield_technology;
  urban_and_industrial_land = p.initial_urban_and_industrial_land;
  land_fertility = p.initial_land_fertility;
  food_ratio = 1;
  perceived_food_ratio = food_ratio;
  industrial_capital = p.initial_industrial_capital;
  delayed_labor_utilization_fraction = 1;
  service_capital = p.initial_service_capital;
  persistent_pollution_technology = 1;
  persistent_pollution_generation_factor_2 = persistent_pollution_technology;
  persistent_pollution = p.initial_persistent_pollution;
  fraction_of_agricultural_inputs_for_land_maintenance = $np.interp(perceived_food_ratio, ...$iter(tab.fraction_of_agricultural_inputs_for_land_maintenance_table));
  agricultural_input_per_hectare = ((agricultural_inputs * (1 - fraction_of_agricultural_inputs_for_land_maintenance)) / arable_land);
  persistent_pollution_generation_agriculture = (((agricultural_input_per_hectare * arable_land) * p.fraction_of_agricultural_inputs_from_persistent_materials) * p.agricultural_material_toxicity_index);
  persistent_pollution_generation_factor = $np.where((t >= r.policy_year_s), persistent_pollution_generation_factor_2, p.persistent_pollution_generation_factor_1);
  capacity_utilization_fraction = 1;
  nonrenewable_resources = r.initial_nonrenewable_resources_s;
  fraction_of_resources_remaining = (nonrenewable_resources / r.initial_nonrenewable_resources_s);
  fraction_of_capital_allocated_to_obtaining_resources_1 = $np.interp(fraction_of_resources_remaining, ...$iter(tab.fraction_of_capital_allocated_to_obtaining_resources_1_table));
  fraction_of_capital_allocated_to_obtaining_resources_2 = $np.interp(fraction_of_resources_remaining, ...$iter(tab.fraction_of_capital_allocated_to_obtaining_resources_2_table));
  fraction_of_industrial_capital_allocated_to_obtaining_resources = $np.where((t >= r.fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_s), fraction_of_capital_allocated_to_obtaining_resources_2, fraction_of_capital_allocated_to_obtaining_resources_1);
  land_yield_multiplier_from_technology = $np.where((t >= r.policy_year_s), land_yield_factor_2, p.land_yield_factor_1);
  industrial_capital_output_ratio_multiplier_from_land_yield_technology = $np.interp(land_yield_multiplier_from_technology, ...$iter(tab.industrial_capital_output_ratio_multiplier_table));
  industrial_capital_output_ratio_multiplier_from_pollution_technology = $np.interp(persistent_pollution_generation_factor, ...$iter(tab.industrial_capital_output_ratio_multiplier_from_pollution_table));
  resource_conservation_technology = 1;
  resource_use_fact_2 = resource_conservation_technology;
  resource_use_factor = $np.where((t >= r.policy_year_s), resource_use_fact_2, p.resource_use_factor_1);
  industrial_capital_output_ratio_multiplier_from_resource_conservation_technology = $np.interp(resource_use_factor, ...$iter(tab.industrial_capital_output_ratio_multiplier_from_resource_table));
  industrial_capital_output_ratio_2 = ((industrial_capital_output_ratio_multiplier_from_resource_conservation_technology * industrial_capital_output_ratio_multiplier_from_land_yield_technology) * industrial_capital_output_ratio_multiplier_from_pollution_technology);
  industrial_capital_output_ratio = $np.where((t >= r.policy_year_s), industrial_capital_output_ratio_2, p.industrial_capital_output_ratio_1);
  industrial_output = (((industrial_capital * (1 - fraction_of_industrial_capital_allocated_to_obtaining_resources)) * capacity_utilization_fraction) / industrial_capital_output_ratio);
  population_0_to_14 = p.initial_population_0_to_14;
  population_15_to_44 = p.initial_population_15_to_44;
  population_45_to_64 = p.initial_population_54_to_64;
  population_65_plus = p.initial_population_65_plus;
  population = (((population_0_to_14 + population_15_to_44) + population_45_to_64) + population_65_plus);
  industrial_output_per_capita = (industrial_output / population);
  per_capita_resource_use_multiplier = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.per_capita_resource_use_mult_table));
  persistent_pollution_generation_industry = ((((per_capita_resource_use_multiplier * population) * p.fraction_of_resources_from_persistent_materials) * p.industrial_material_emissions_factor) * p.industrial_material_toxicity_index);
  persistent_pollution_generation_rate = ((persistent_pollution_generation_industry + persistent_pollution_generation_agriculture) * persistent_pollution_generation_factor);
  persistent_pollution_appearance_rate = persistent_pollution_generation_rate;
  average_industrial_output_per_capita = industrial_output_per_capita;
  delayed_industrial_output_per_capita = industrial_output_per_capita;
  crowding_multiplier_from_industry = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.crowding_multiplier_from_industry_table));
  fraction_of_population_urban = $np.interp((population / p.unit_population), ...$iter(tab.fraction_of_population_urban_table));
  lifetime_multiplier_from_crowding = (1 - (crowding_multiplier_from_industry * fraction_of_population_urban));
  land_yield_multipler_from_air_pollution_1 = $np.interp((industrial_output / p.ind_out_in_1970), ...$iter(tab.land_yield_multipler_from_air_pollution_table_1));
  land_yield_multiplier_from_air_pollution_2 = $np.interp((industrial_output / p.ind_out_in_1970), ...$iter(tab.land_yield_multipler_from_air_pollution_table_2));
  land_yield_multiplier_from_air_pollution = $np.where((t >= p.air_pollution_policy_implementation_time), land_yield_multiplier_from_air_pollution_2, land_yield_multipler_from_air_pollution_1);
  land_yield_multiplier_from_capital = $np.interp((agricultural_input_per_hectare / p.unit_agricultural_input), ...$iter(tab.land_yield_multiplier_from_capital_table));
  land_yield = (((land_yield_multiplier_from_technology * land_fertility) * land_yield_multiplier_from_capital) * land_yield_multiplier_from_air_pollution);
  food = (((land_yield * arable_land) * p.land_fraction_harvested) * (1 - p.processing_loss));
  food_per_capita = (food / population);
  lifetime_multiplier_from_food = $np.interp((food_per_capita / p.subsistence_food_per_capita), ...$iter(tab.lifetime_multiplier_from_food_table));
  service_capital_output_ratio = $np.where((t >= r.policy_year_s), p.service_capital_output_ratio_2, p.service_capital_output_ratio_1);
  service_output = ((service_capital * capacity_utilization_fraction) / service_capital_output_ratio);
  service_output_per_capita = (service_output / population);
  health_services_per_capita = $np.interp((service_output_per_capita / p.gdp_pc_unit), ...$iter(tab.health_services_per_capita_table));
  effective_health_services_per_capita = health_services_per_capita;
  lifetime_multiplier_from_health_services_1 = $np.interp((effective_health_services_per_capita / p.gdp_pc_unit), ...$iter(tab.lifetime_multiplier_from_health_services_1_table));
  lifetime_multiplier_from_health_services_2 = $np.interp((effective_health_services_per_capita / p.gdp_pc_unit), ...$iter(tab.lifetime_multiplier_from_health_services_2_table));
  lifetime_multiplier_from_health_services = $np.where((t > 1940), lifetime_multiplier_from_health_services_2, lifetime_multiplier_from_health_services_1);
  persistent_pollution_index = (persistent_pollution / p.persistent_pollution_in_1970);
  lifetime_multiplier_from_persistent_pollution = $np.interp(persistent_pollution_index, ...$iter(tab.lifetime_multiplier_from_persistent_pollution_table));
  life_expectancy = ((((p.life_expectancy_normal * lifetime_multiplier_from_food) * lifetime_multiplier_from_health_services) * lifetime_multiplier_from_persistent_pollution) * lifetime_multiplier_from_crowding);
  perceived_life_expectancy = life_expectancy;
  completed_multiplier_from_perceived_lifetime = $np.interp((perceived_life_expectancy / p.one_year), ...$iter(tab.completed_multiplier_from_perceived_lifetime_table));
  family_income_expectation = ((industrial_output_per_capita - average_industrial_output_per_capita) / average_industrial_output_per_capita);
  family_response_to_social_norm = $np.interp(family_income_expectation, ...$iter(tab.family_response_to_social_norm_table));
  social_family_size_normal = $np.interp((delayed_industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.social_family_size_normal_table));
  desired_completed_family_size = $np.where((t >= r.zero_population_growth_time_s), 2, ((p.desired_completed_family_size_normal * family_response_to_social_norm) * social_family_size_normal));
  desired_total_fertility = (desired_completed_family_size * completed_multiplier_from_perceived_lifetime);
  fecundity_multiplier = $np.interp((life_expectancy / p.one_year), ...$iter(tab.fecundity_multiplier_table));
  maximum_total_fertility = (p.maximum_total_fertility_normal * fecundity_multiplier);
  need_for_fertility_control = ((maximum_total_fertility / desired_total_fertility) - 1);
  fraction_services_allocated_to_fertility_control = $np.interp(need_for_fertility_control, ...$iter(tab.fraction_services_allocated_to_fertility_control_table));
  fertility_control_allocation_per_capita = (fraction_services_allocated_to_fertility_control * service_output_per_capita);
  fertility_control_facilities_per_capita = fertility_control_allocation_per_capita;
  e = ({});
  e.arable_land = arable_land;
  e.potentially_arable_land = potentially_arable_land;
  e.agricultural_inputs = agricultural_inputs;
  e.land_yield_factor_2_1 = land_yield_factor_2;
  e.land_yield_factor_2_2 = land_yield_factor_2;
  e.land_yield_factor_2_3 = land_yield_factor_2;
  e.land_yield_technology = land_yield_technology;
  e.urban_and_industrial_land = urban_and_industrial_land;
  e.land_fertility = land_fertility;
  e.perceived_food_ratio = perceived_food_ratio;
  e.industrial_capital = industrial_capital;
  e.delayed_labor_utilization_fraction = delayed_labor_utilization_fraction;
  e.service_capital = service_capital;
  e.persistent_pollution_generation_factor_2_1 = persistent_pollution_generation_factor_2;
  e.persistent_pollution_generation_factor_2_2 = persistent_pollution_generation_factor_2;
  e.persistent_pollution_generation_factor_2_3 = persistent_pollution_generation_factor_2;
  e.persistent_pollution = persistent_pollution;
  e.persistent_pollution_appearance_rate_1 = ((persistent_pollution_appearance_rate * p.persistent_pollution_transmission_delay) / 3);
  e.persistent_pollution_appearance_rate_2 = ((persistent_pollution_appearance_rate * p.persistent_pollution_transmission_delay) / 3);
  e.persistent_pollution_appearance_rate_3 = ((persistent_pollution_appearance_rate * p.persistent_pollution_transmission_delay) / 3);
  e.persistent_pollution_technology = persistent_pollution_technology;
  e.population_0_to_14 = population_0_to_14;
  e.population_15_to_44 = population_15_to_44;
  e.population_45_to_64 = population_45_to_64;
  e.population_65_plus = population_65_plus;
  e.average_industrial_output_per_capita = average_industrial_output_per_capita;
  e.delayed_industrial_output_per_capita_1 = delayed_industrial_output_per_capita;
  e.delayed_industrial_output_per_capita_2 = delayed_industrial_output_per_capita;
  e.delayed_industrial_output_per_capita_3 = delayed_industrial_output_per_capita;
  e.fertility_control_facilities_per_capita_1 = fertility_control_facilities_per_capita;
  e.fertility_control_facilities_per_capita_2 = fertility_control_facilities_per_capita;
  e.fertility_control_facilities_per_capita_3 = fertility_control_facilities_per_capita;
  e.perceived_life_expectancy_1 = perceived_life_expectancy;
  e.perceived_life_expectancy_2 = perceived_life_expectancy;
  e.perceived_life_expectancy_3 = perceived_life_expectancy;
  e.effective_health_services_per_capita = effective_health_services_per_capita;
  e.nonrenewable_resources = nonrenewable_resources;
  e.resource_use_fact_2_1 = resource_use_fact_2;
  e.resource_use_fact_2_2 = resource_use_fact_2;
  e.resource_use_fact_2_3 = resource_use_fact_2;
  e.resource_conservation_technology = resource_conservation_technology;
  return e;
  return null;
}, ['t', 'p', 'tab', 'r']);
const auxiliaires = $fonction(function (t, e, p, tab, r) {
  let a, absorption_land_gha, agricultural_input_per_hectare, arable_land_in_gigahectares_gha, assimilation_half_life, assimilation_half_life_multiplier, average_life_agricultural_inputs, average_life_of_industrial_capital, average_life_of_land, average_life_of_service_capital, birth_rate, births, capacity_utilization_fraction, completed_multiplier_from_perceived_lifetime, consumed_industrial_output, consumed_industrial_output_per_capita, crowding_multiplier_from_industry, current_agricultural_inputs, death_rate, deaths, deaths_0_to_14, deaths_15_to_44, deaths_45_to_64, deaths_65_plus, delayed_industrial_output_per_capita, desired_completed_family_size, desired_total_fertility, development_cost_per_hectare, education_index, family_income_expectation, family_response_to_social_norm, fecundity_multiplier, fertility_control_allocation_per_capita, fertility_control_effectiveness, fertility_control_facilities_per_capita, food, food_per_capita, food_ratio, fraction_of_agricultural_inputs_allocated_to_land_development, fraction_of_agricultural_inputs_for_land_maintenance, fraction_of_capital_allocated_to_obtaining_resources_1, fraction_of_capital_allocated_to_obtaining_resources_2, fraction_of_industrial_capital_allocated_to_obtaining_resources, fraction_of_industrial_output_allocated_to_agriculture, fraction_of_industrial_output_allocated_to_agriculture_1, fraction_of_industrial_output_allocated_to_agriculture_2, fraction_of_industrial_output_allocated_to_consumption, fraction_of_industrial_output_allocated_to_consumption_constant, fraction_of_industrial_output_allocated_to_consumption_variable, fraction_of_industrial_output_allocated_to_investment, fraction_of_industrial_output_allocated_to_services, fraction_of_industrial_output_allocated_to_services_1, fraction_of_industrial_output_allocated_to_services_2, fraction_of_output_in_agriculture, fraction_of_output_in_industry, fraction_of_output_in_services, fraction_of_population_urban, fraction_of_resources_remaining, fraction_services_allocated_to_fertility_control, gdp_index, gdp_per_capita, health_services_per_capita, human_ecological_footprint, human_welfare_index, indicated_food_per_capita, indicated_food_per_capita_1, indicated_food_per_capita_2, indicated_services_output_per_capita, indicated_services_output_per_capita_1, indicated_services_output_per_capita_2, industrial_capital_depreciation, industrial_capital_investment, industrial_capital_output_ratio, industrial_capital_output_ratio_2, industrial_capital_output_ratio_multiplier_from_land_yield_technology, industrial_capital_output_ratio_multiplier_from_pollution_technology, industrial_capital_output_ratio_multiplier_from_resource_conservation_technology, industrial_output, industrial_output_per_capita, jobs, jobs_per_hectare, jobs_per_industrial_capital_unit, jobs_per_service_capital_unit, labor_force, labor_utilization_fraction, land_development_rate, land_erosion_rate, land_fertility_degredation, land_fertility_degredation_rate, land_fertility_regeneration, land_fertility_regeneration_time, land_fr_cult, land_life_multiplier_from_land_yield, land_life_multiplier_from_land_yield_1, land_life_multiplier_from_land_yield_2, land_removal_for_urban_and_industrial_use, land_yield, land_yield_factor_2, land_yield_multipler_from_air_pollution_1, land_yield_multiplier_from_air_pollution, land_yield_multiplier_from_air_pollution_2, land_yield_multiplier_from_capital, land_yield_multiplier_from_technology, land_yield_technology_change_rate, land_yield_technology_change_rate_multiplier, land_yield_technology_change_rate_multiplier_1, land_yield_technology_change_rate_multiplier_2, life_expectancy, life_expectancy_index, lifetime_multiplier_from_crowding, lifetime_multiplier_from_food, lifetime_multiplier_from_health_services, lifetime_multiplier_from_health_services_1, lifetime_multiplier_from_health_services_2, lifetime_multiplier_from_persistent_pollution, marginal_land_yield_multiplier_from_capital, marginal_productivity_of_agricultural_inputs, marginal_productivity_of_land_development, maturation_14_to_15, maturation_44_to_45, maturation_64_to_65, maximum_total_fertility, mortality_0_to_14, mortality_15_to_44, mortality_45_to_64, mortality_65_plus, need_for_fertility_control, per_capita_resource_use_multiplier, perceived_life_expectancy, persistent_pollution_appearance_rate, persistent_pollution_assimilation_rate, persistent_pollution_generation_agriculture, persistent_pollution_generation_factor, persistent_pollution_generation_factor_2, persistent_pollution_generation_industry, persistent_pollution_generation_rate, persistent_pollution_index, persistent_pollution_intensity_industry, persistent_pollution_technology_change_multiplier, persistent_pollution_technology_change_multiplier_1, persistent_pollution_technology_change_multiplier_2, persistent_pollution_technology_change_rate, population, potential_jobs_agricultural_sector, potential_jobs_industrial_sector, potential_jobs_service_sector, resource_technology_change_rate, resource_technology_change_rate_multiplier, resource_technology_change_rate_multiplier_1, resource_technology_change_rate_multiplier_2, resource_usage_rate, resource_use_fact_2, resource_use_factor, resource_use_intensity, service_capital_depreciation, service_capital_investment, service_capital_output_ratio, service_output, service_output_per_capita, social_family_size_normal, total_agricultural_investment, total_fertility, urban_and_industrial_land_required, urban_and_industrial_land_required_per_capita, urban_land_gha;
  capacity_utilization_fraction = $np.interp(e.delayed_labor_utilization_fraction, ...$iter(tab.capacity_utilization_fraction_table));
  fraction_of_resources_remaining = (e.nonrenewable_resources / r.initial_nonrenewable_resources_s);
  fraction_of_capital_allocated_to_obtaining_resources_1 = $np.interp(fraction_of_resources_remaining, ...$iter(tab.fraction_of_capital_allocated_to_obtaining_resources_1_table));
  fraction_of_capital_allocated_to_obtaining_resources_2 = $np.interp(fraction_of_resources_remaining, ...$iter(tab.fraction_of_capital_allocated_to_obtaining_resources_2_table));
  fraction_of_industrial_capital_allocated_to_obtaining_resources = $np.where((t >= r.fraction_of_industrial_capital_allocated_to_obtaining_resources_switch_time_s), fraction_of_capital_allocated_to_obtaining_resources_2, fraction_of_capital_allocated_to_obtaining_resources_1);
  land_yield_factor_2 = e.land_yield_factor_2_3;
  land_yield_multiplier_from_technology = $np.where((t >= r.policy_year_s), land_yield_factor_2, p.land_yield_factor_1);
  industrial_capital_output_ratio_multiplier_from_land_yield_technology = $np.interp(land_yield_multiplier_from_technology, ...$iter(tab.industrial_capital_output_ratio_multiplier_table));
  persistent_pollution_generation_factor_2 = e.persistent_pollution_generation_factor_2_3;
  persistent_pollution_generation_factor = $np.where((t >= r.policy_year_s), persistent_pollution_generation_factor_2, p.persistent_pollution_generation_factor_1);
  industrial_capital_output_ratio_multiplier_from_pollution_technology = $np.interp(persistent_pollution_generation_factor, ...$iter(tab.industrial_capital_output_ratio_multiplier_from_pollution_table));
  resource_use_fact_2 = e.resource_use_fact_2_3;
  resource_use_factor = $np.where((t >= r.policy_year_s), resource_use_fact_2, p.resource_use_factor_1);
  industrial_capital_output_ratio_multiplier_from_resource_conservation_technology = $np.interp(resource_use_factor, ...$iter(tab.industrial_capital_output_ratio_multiplier_from_resource_table));
  industrial_capital_output_ratio_2 = ((industrial_capital_output_ratio_multiplier_from_resource_conservation_technology * industrial_capital_output_ratio_multiplier_from_land_yield_technology) * industrial_capital_output_ratio_multiplier_from_pollution_technology);
  industrial_capital_output_ratio = $np.where((t >= r.policy_year_s), industrial_capital_output_ratio_2, p.industrial_capital_output_ratio_1);
  industrial_output = (((e.industrial_capital * (1 - fraction_of_industrial_capital_allocated_to_obtaining_resources)) * capacity_utilization_fraction) / industrial_capital_output_ratio);
  population = (((e.population_0_to_14 + e.population_15_to_44) + e.population_45_to_64) + e.population_65_plus);
  industrial_output_per_capita = (industrial_output / population);
  per_capita_resource_use_multiplier = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.per_capita_resource_use_mult_table));
  resource_usage_rate = ((population * per_capita_resource_use_multiplier) * resource_use_factor);
  resource_technology_change_rate_multiplier_1 = $np.interp((1 - (resource_usage_rate / p.desired_resource_use_rate)), ...$iter(tab.resource_technology_change_table_1));
  resource_technology_change_rate_multiplier_2 = $np.interp((1 - (resource_usage_rate / p.desired_resource_use_rate)), ...$iter(tab.resource_technology_change_table_2));
  resource_technology_change_rate_multiplier = $np.where((t < r.resource_technology_change_time_s), resource_technology_change_rate_multiplier_1, resource_technology_change_rate_multiplier_2);
  land_yield_multipler_from_air_pollution_1 = $np.interp((industrial_output / p.ind_out_in_1970), ...$iter(tab.land_yield_multipler_from_air_pollution_table_1));
  land_yield_multiplier_from_air_pollution_2 = $np.interp((industrial_output / p.ind_out_in_1970), ...$iter(tab.land_yield_multipler_from_air_pollution_table_2));
  land_yield_multiplier_from_air_pollution = $np.where((t >= p.air_pollution_policy_implementation_time), land_yield_multiplier_from_air_pollution_2, land_yield_multipler_from_air_pollution_1);
  fraction_of_agricultural_inputs_for_land_maintenance = $np.interp(e.perceived_food_ratio, ...$iter(tab.fraction_of_agricultural_inputs_for_land_maintenance_table));
  agricultural_input_per_hectare = ((e.agricultural_inputs * (1 - fraction_of_agricultural_inputs_for_land_maintenance)) / e.arable_land);
  land_yield_multiplier_from_capital = $np.interp((agricultural_input_per_hectare / p.unit_agricultural_input), ...$iter(tab.land_yield_multiplier_from_capital_table));
  land_yield = (((land_yield_multiplier_from_technology * e.land_fertility) * land_yield_multiplier_from_capital) * land_yield_multiplier_from_air_pollution);
  food = (((land_yield * e.arable_land) * p.land_fraction_harvested) * (1 - p.processing_loss));
  food_per_capita = (food / population);
  food_ratio = (food_per_capita / p.subsistence_food_per_capita);
  land_yield_technology_change_rate_multiplier_1 = $np.interp((p.desired_food_ratio - food_ratio), ...$iter(tab.land_yield_technology_change_rate_multiplier_table_1));
  land_yield_technology_change_rate_multiplier_2 = $np.interp((p.desired_food_ratio - food_ratio), ...$iter(tab.land_yield_technology_change_rate_multiplier_table_2));
  land_yield_technology_change_rate_multiplier = $np.where((t < r.land_yield_policy_time_s), land_yield_technology_change_rate_multiplier_1, land_yield_technology_change_rate_multiplier_2);
  persistent_pollution_index = (e.persistent_pollution / p.persistent_pollution_in_1970);
  persistent_pollution_technology_change_multiplier_1 = $np.interp((1 - (persistent_pollution_index / p.desired_persistent_pollution_index)), ...$iter(tab.persistent_pollution_technology_change_mult_table_1));
  persistent_pollution_technology_change_multiplier_2 = $np.interp((1 - (persistent_pollution_index / p.desired_persistent_pollution_index)), ...$iter(tab.persistent_pollution_technology_change_mult_table_2));
  persistent_pollution_technology_change_multiplier = $np.where((t < r.persistent_pollution_technology_change_time_s), persistent_pollution_technology_change_multiplier_1, persistent_pollution_technology_change_multiplier_2);
  persistent_pollution_generation_agriculture = (((agricultural_input_per_hectare * e.arable_land) * p.fraction_of_agricultural_inputs_from_persistent_materials) * p.agricultural_material_toxicity_index);
  persistent_pollution_generation_industry = ((((per_capita_resource_use_multiplier * population) * p.fraction_of_resources_from_persistent_materials) * p.industrial_material_emissions_factor) * p.industrial_material_toxicity_index);
  persistent_pollution_generation_rate = ((persistent_pollution_generation_industry + persistent_pollution_generation_agriculture) * persistent_pollution_generation_factor);
  absorption_land_gha = ((persistent_pollution_generation_rate * p.ha_per_unit_of_pollution) / p.ha_per_gha);
  arable_land_in_gigahectares_gha = (e.arable_land / p.ha_per_gha);
  gdp_per_capita = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.gdp_per_capita_lookup));
  education_index = $np.interp((gdp_per_capita / p.gdp_pc_unit), ...$iter(tab.education_index_lookup));
  gdp_index = ($np.log_base((gdp_per_capita / p.ref_lo_gdp), 10) / $np.log_base((p.ref_hi_gdp / p.ref_lo_gdp), 10));
  urban_land_gha = (e.urban_and_industrial_land / p.ha_per_gha);
  human_ecological_footprint = (((arable_land_in_gigahectares_gha + urban_land_gha) + absorption_land_gha) / p.total_land);
  crowding_multiplier_from_industry = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.crowding_multiplier_from_industry_table));
  fraction_of_population_urban = $np.interp((population / p.unit_population), ...$iter(tab.fraction_of_population_urban_table));
  lifetime_multiplier_from_crowding = (1 - (crowding_multiplier_from_industry * fraction_of_population_urban));
  lifetime_multiplier_from_food = $np.interp((food_per_capita / p.subsistence_food_per_capita), ...$iter(tab.lifetime_multiplier_from_food_table));
  lifetime_multiplier_from_health_services_1 = $np.interp((e.effective_health_services_per_capita / p.gdp_pc_unit), ...$iter(tab.lifetime_multiplier_from_health_services_1_table));
  lifetime_multiplier_from_health_services_2 = $np.interp((e.effective_health_services_per_capita / p.gdp_pc_unit), ...$iter(tab.lifetime_multiplier_from_health_services_2_table));
  lifetime_multiplier_from_health_services = $np.where((t > 1940), lifetime_multiplier_from_health_services_2, lifetime_multiplier_from_health_services_1);
  lifetime_multiplier_from_persistent_pollution = $np.interp(persistent_pollution_index, ...$iter(tab.lifetime_multiplier_from_persistent_pollution_table));
  life_expectancy = ((((p.life_expectancy_normal * lifetime_multiplier_from_food) * lifetime_multiplier_from_health_services) * lifetime_multiplier_from_persistent_pollution) * lifetime_multiplier_from_crowding);
  life_expectancy_index = $np.interp((life_expectancy / p.one_year), ...$iter(tab.life_expectancy_index_lookup));
  human_welfare_index = (((life_expectancy_index + education_index) + gdp_index) / 3);
  development_cost_per_hectare = $np.interp((e.potentially_arable_land / p.potentially_arable_land_total), ...$iter(tab.development_cost_per_hectare_table));
  average_life_agricultural_inputs = $np.where((t >= r.policy_year_s), r.average_life_of_agricultural_inputs_2_s, p.average_life_of_agricultural_inputs_1);
  marginal_land_yield_multiplier_from_capital = $np.interp((agricultural_input_per_hectare / p.unit_agricultural_input), ...$iter(tab.marginal_land_yield_multiplier_from_capital_table));
  marginal_productivity_of_agricultural_inputs = (((average_life_agricultural_inputs * land_yield) * marginal_land_yield_multiplier_from_capital) / land_yield_multiplier_from_capital);
  marginal_productivity_of_land_development = (land_yield / (development_cost_per_hectare * p.social_discount));
  fraction_of_agricultural_inputs_allocated_to_land_development = $np.interp((marginal_productivity_of_land_development / marginal_productivity_of_agricultural_inputs), ...$iter(tab.fraction_of_agricultural_inputs_allocated_to_land_development_table));
  indicated_food_per_capita_1 = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.indicated_food_per_capita_table_1));
  indicated_food_per_capita_2 = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.indicated_food_per_capita_table_2));
  indicated_food_per_capita = $np.where((t >= r.policy_year_s), indicated_food_per_capita_2, indicated_food_per_capita_1);
  fraction_of_industrial_output_allocated_to_agriculture_1 = $np.interp((food_per_capita / indicated_food_per_capita), ...$iter(tab.fraction_industrial_output_allocated_to_agriculture_table_1));
  fraction_of_industrial_output_allocated_to_agriculture_2 = $np.interp((food_per_capita / indicated_food_per_capita), ...$iter(tab.fraction_industrial_output_allocated_to_agriculture_table_2));
  fraction_of_industrial_output_allocated_to_agriculture = $np.where((t >= r.policy_year_s), fraction_of_industrial_output_allocated_to_agriculture_2, fraction_of_industrial_output_allocated_to_agriculture_1);
  total_agricultural_investment = (industrial_output * fraction_of_industrial_output_allocated_to_agriculture);
  land_development_rate = ((total_agricultural_investment * fraction_of_agricultural_inputs_allocated_to_land_development) / development_cost_per_hectare);
  land_fr_cult = (e.arable_land / p.potentially_arable_land_total);
  land_yield_technology_change_rate = $np.where((t >= r.policy_year_s), (e.land_yield_technology * land_yield_technology_change_rate_multiplier), 0);
  current_agricultural_inputs = (total_agricultural_investment * (1 - fraction_of_agricultural_inputs_allocated_to_land_development));
  land_life_multiplier_from_land_yield_1 = $np.interp((land_yield / p.inherent_land_fertility), ...$iter(tab.land_life_multiplier_from_land_yield_table_1));
  land_life_multiplier_from_land_yield_2 = $np.interp((land_yield / p.inherent_land_fertility), ...$iter(tab.land_life_multiplier_from_land_yield_table_2));
  land_life_multiplier_from_land_yield = $np.where((t >= r.land_life_policy_implementation_time_s), ((Math.pow(0.95, ((t - r.land_life_policy_implementation_time_s) / p.one_year)) * land_life_multiplier_from_land_yield_1) + ((1 - Math.pow(0.95, ((t - r.land_life_policy_implementation_time_s) / p.one_year))) * land_life_multiplier_from_land_yield_2)), land_life_multiplier_from_land_yield_1);
  average_life_of_land = (p.average_life_of_land_normal * land_life_multiplier_from_land_yield);
  land_erosion_rate = (e.arable_land / average_life_of_land);
  urban_and_industrial_land_required_per_capita = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.urban_and_industrial_land_required_per_capita_table));
  urban_and_industrial_land_required = (urban_and_industrial_land_required_per_capita * population);
  land_removal_for_urban_and_industrial_use = ($np.maximum(0, (urban_and_industrial_land_required - e.urban_and_industrial_land)) / p.urban_and_industrial_land_development_time);
  land_fertility_degredation_rate = $np.interp(persistent_pollution_index, ...$iter(tab.land_fertility_degredation_rate_table));
  land_fertility_degredation = (e.land_fertility * land_fertility_degredation_rate);
  land_fertility_regeneration_time = $np.interp(fraction_of_agricultural_inputs_for_land_maintenance, ...$iter(tab.land_fertility_regeneration_time_table));
  land_fertility_regeneration = ((p.inherent_land_fertility - e.land_fertility) / land_fertility_regeneration_time);
  fraction_of_industrial_output_allocated_to_consumption_constant = $np.where((t >= r.policy_year_s), p.fraction_of_industrial_output_allocated_to_consumption_constant_2, p.fraction_of_industrial_output_allocated_to_consumption_constant_1);
  fraction_of_industrial_output_allocated_to_consumption_variable = $np.interp((industrial_output_per_capita / r.industrial_output_per_capita_desired_s), ...$iter(tab.fraction_of_industrial_output_allocated_to_consumption_variable_table));
  fraction_of_industrial_output_allocated_to_consumption = $np.where((t >= r.industrial_equilibrium_time_s), fraction_of_industrial_output_allocated_to_consumption_variable, fraction_of_industrial_output_allocated_to_consumption_constant);
  indicated_services_output_per_capita_1 = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.indicated_services_output_per_capita_table_1));
  indicated_services_output_per_capita_2 = $np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.indicated_services_output_per_capita_table_2));
  indicated_services_output_per_capita = $np.where((t >= r.policy_year_s), indicated_services_output_per_capita_2, indicated_services_output_per_capita_1);
  service_capital_output_ratio = $np.where((t >= r.policy_year_s), p.service_capital_output_ratio_2, p.service_capital_output_ratio_1);
  service_output = ((e.service_capital * capacity_utilization_fraction) / service_capital_output_ratio);
  service_output_per_capita = (service_output / population);
  fraction_of_industrial_output_allocated_to_services_1 = $np.interp((service_output_per_capita / indicated_services_output_per_capita), ...$iter(tab.fraction_of_industrial_output_allocated_to_services_table_1));
  fraction_of_industrial_output_allocated_to_services_2 = $np.interp((service_output_per_capita / indicated_services_output_per_capita), ...$iter(tab.fraction_of_industrial_output_allocated_to_services_table_2));
  fraction_of_industrial_output_allocated_to_services = $np.where((t >= r.policy_year_s), fraction_of_industrial_output_allocated_to_services_2, fraction_of_industrial_output_allocated_to_services_1);
  fraction_of_industrial_output_allocated_to_investment = (((1 - fraction_of_industrial_output_allocated_to_agriculture) - fraction_of_industrial_output_allocated_to_services) - fraction_of_industrial_output_allocated_to_consumption);
  average_life_of_industrial_capital = $np.where((t >= r.policy_year_s), r.average_life_of_industrial_capital_2_s, p.average_life_of_industrial_capital_1);
  industrial_capital_depreciation = (e.industrial_capital / average_life_of_industrial_capital);
  industrial_capital_investment = (industrial_output * fraction_of_industrial_output_allocated_to_investment);
  jobs_per_hectare = $np.interp((agricultural_input_per_hectare / p.unit_agricultural_input), ...$iter(tab.jobs_per_hectare_table));
  potential_jobs_agricultural_sector = (jobs_per_hectare * e.arable_land);
  jobs_per_industrial_capital_unit = ($np.interp((industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.jobs_per_industrial_capital_unit_table)) * 0.001);
  potential_jobs_industrial_sector = (e.industrial_capital * jobs_per_industrial_capital_unit);
  jobs_per_service_capital_unit = ($np.interp((service_output_per_capita / p.gdp_pc_unit), ...$iter(tab.jobs_per_service_capital_unit_table)) * 0.001);
  potential_jobs_service_sector = (e.service_capital * jobs_per_service_capital_unit);
  jobs = ((potential_jobs_industrial_sector + potential_jobs_agricultural_sector) + potential_jobs_service_sector);
  labor_force = ((e.population_15_to_44 + e.population_45_to_64) * p.labor_force_participation_fraction);
  labor_utilization_fraction = (jobs / labor_force);
  average_life_of_service_capital = $np.where((t >= r.policy_year_s), r.average_life_of_service_capital_2_s, p.average_life_of_service_capital_1);
  service_capital_depreciation = (e.service_capital / average_life_of_service_capital);
  service_capital_investment = (industrial_output * fraction_of_industrial_output_allocated_to_services);
  persistent_pollution_technology_change_rate = $np.where((t >= r.policy_year_s), (e.persistent_pollution_technology * persistent_pollution_technology_change_multiplier), 0);
  assimilation_half_life_multiplier = $np.interp(persistent_pollution_index, ...$iter(tab.assimilation_half_life_mult_table));
  assimilation_half_life = (p.assimilation_half_life_in_1970 * assimilation_half_life_multiplier);
  persistent_pollution_appearance_rate = (e.persistent_pollution_appearance_rate_3 / (p.persistent_pollution_transmission_delay / 3));
  persistent_pollution_assimilation_rate = (e.persistent_pollution / (assimilation_half_life * 1.4));
  mortality_0_to_14 = $np.interp((life_expectancy / p.one_year), ...$iter(tab.mortality_0_to_14_table));
  deaths_0_to_14 = (e.population_0_to_14 * mortality_0_to_14);
  mortality_15_to_44 = $np.interp((life_expectancy / p.one_year), ...$iter(tab.mortality_15_to_44_table));
  deaths_15_to_44 = (e.population_15_to_44 * mortality_15_to_44);
  mortality_45_to_64 = $np.interp((life_expectancy / p.one_year), ...$iter(tab.mortality_45_to_64_table));
  deaths_45_to_64 = (e.population_45_to_64 * mortality_45_to_64);
  mortality_65_plus = $np.interp((life_expectancy / p.one_year), ...$iter(tab.mortality_65_plus_table));
  deaths_65_plus = (e.population_65_plus * mortality_65_plus);
  maturation_14_to_15 = ((e.population_0_to_14 * (1 - mortality_0_to_14)) / 15);
  maturation_44_to_45 = ((e.population_15_to_44 * (1 - mortality_15_to_44)) / 30);
  maturation_64_to_65 = ((e.population_45_to_64 * (1 - mortality_45_to_64)) / 20);
  deaths = (((deaths_0_to_14 + deaths_15_to_44) + deaths_45_to_64) + deaths_65_plus);
  perceived_life_expectancy = e.perceived_life_expectancy_3;
  completed_multiplier_from_perceived_lifetime = $np.interp((perceived_life_expectancy / p.one_year), ...$iter(tab.completed_multiplier_from_perceived_lifetime_table));
  family_income_expectation = ((industrial_output_per_capita - e.average_industrial_output_per_capita) / e.average_industrial_output_per_capita);
  family_response_to_social_norm = $np.interp(family_income_expectation, ...$iter(tab.family_response_to_social_norm_table));
  delayed_industrial_output_per_capita = e.delayed_industrial_output_per_capita_3;
  social_family_size_normal = $np.interp((delayed_industrial_output_per_capita / p.gdp_pc_unit), ...$iter(tab.social_family_size_normal_table));
  desired_completed_family_size = $np.where((t >= r.zero_population_growth_time_s), 2, ((p.desired_completed_family_size_normal * family_response_to_social_norm) * social_family_size_normal));
  desired_total_fertility = (desired_completed_family_size * completed_multiplier_from_perceived_lifetime);
  fertility_control_facilities_per_capita = e.fertility_control_facilities_per_capita_3;
  fertility_control_effectiveness = $np.where((t >= r.fertility_control_effectiveness_time_s), 1, $np.interp((fertility_control_facilities_per_capita / p.gdp_pc_unit), ...$iter(tab.fertility_control_effectiveness_table)));
  fecundity_multiplier = $np.interp((life_expectancy / p.one_year), ...$iter(tab.fecundity_multiplier_table));
  maximum_total_fertility = (p.maximum_total_fertility_normal * fecundity_multiplier);
  total_fertility = $np.minimum(maximum_total_fertility, ((maximum_total_fertility * (1 - fertility_control_effectiveness)) + (desired_total_fertility * fertility_control_effectiveness)));
  births = $np.where((t >= p.population_equilibrium_time), deaths, (((total_fertility * e.population_15_to_44) * 0.5) / p.reproductive_lifetime));
  birth_rate = ((p.thousand * births) / population);
  need_for_fertility_control = ((maximum_total_fertility / desired_total_fertility) - 1);
  fraction_services_allocated_to_fertility_control = $np.interp(need_for_fertility_control, ...$iter(tab.fraction_services_allocated_to_fertility_control_table));
  fertility_control_allocation_per_capita = (fraction_services_allocated_to_fertility_control * service_output_per_capita);
  death_rate = ((p.thousand * deaths) / population);
  health_services_per_capita = $np.interp((service_output_per_capita / p.gdp_pc_unit), ...$iter(tab.health_services_per_capita_table));
  resource_technology_change_rate = $np.where((t >= r.policy_year_s), (e.resource_conservation_technology * resource_technology_change_rate_multiplier), 0);
  consumed_industrial_output = (industrial_output * fraction_of_industrial_output_allocated_to_consumption);
  consumed_industrial_output_per_capita = (consumed_industrial_output / population);
  fraction_of_output_in_agriculture = ((p.price_of_food * food) / (((p.price_of_food * food) + service_output) + industrial_output));
  fraction_of_output_in_industry = (industrial_output / (((p.price_of_food * food) + service_output) + industrial_output));
  fraction_of_output_in_services = (service_output / (((p.price_of_food * food) + service_output) + industrial_output));
  persistent_pollution_intensity_industry = ((persistent_pollution_generation_industry * persistent_pollution_generation_factor) / industrial_output);
  resource_use_intensity = (resource_usage_rate / industrial_output);
  a = ({});
  a.capacity_utilization_fraction = capacity_utilization_fraction;
  a.fraction_of_resources_remaining = fraction_of_resources_remaining;
  a.fraction_of_capital_allocated_to_obtaining_resources_1 = fraction_of_capital_allocated_to_obtaining_resources_1;
  a.fraction_of_capital_allocated_to_obtaining_resources_2 = fraction_of_capital_allocated_to_obtaining_resources_2;
  a.fraction_of_industrial_capital_allocated_to_obtaining_resources = fraction_of_industrial_capital_allocated_to_obtaining_resources;
  a.land_yield_factor_2 = land_yield_factor_2;
  a.land_yield_multiplier_from_technology = land_yield_multiplier_from_technology;
  a.industrial_capital_output_ratio_multiplier_from_land_yield_technology = industrial_capital_output_ratio_multiplier_from_land_yield_technology;
  a.persistent_pollution_generation_factor_2 = persistent_pollution_generation_factor_2;
  a.persistent_pollution_generation_factor = persistent_pollution_generation_factor;
  a.industrial_capital_output_ratio_multiplier_from_pollution_technology = industrial_capital_output_ratio_multiplier_from_pollution_technology;
  a.resource_use_fact_2 = resource_use_fact_2;
  a.resource_use_factor = resource_use_factor;
  a.industrial_capital_output_ratio_multiplier_from_resource_conservation_technology = industrial_capital_output_ratio_multiplier_from_resource_conservation_technology;
  a.industrial_capital_output_ratio_2 = industrial_capital_output_ratio_2;
  a.industrial_capital_output_ratio = industrial_capital_output_ratio;
  a.industrial_output = industrial_output;
  a.population = population;
  a.industrial_output_per_capita = industrial_output_per_capita;
  a.per_capita_resource_use_multiplier = per_capita_resource_use_multiplier;
  a.resource_usage_rate = resource_usage_rate;
  a.resource_technology_change_rate_multiplier_1 = resource_technology_change_rate_multiplier_1;
  a.resource_technology_change_rate_multiplier_2 = resource_technology_change_rate_multiplier_2;
  a.resource_technology_change_rate_multiplier = resource_technology_change_rate_multiplier;
  a.land_yield_multipler_from_air_pollution_1 = land_yield_multipler_from_air_pollution_1;
  a.land_yield_multiplier_from_air_pollution_2 = land_yield_multiplier_from_air_pollution_2;
  a.land_yield_multiplier_from_air_pollution = land_yield_multiplier_from_air_pollution;
  a.fraction_of_agricultural_inputs_for_land_maintenance = fraction_of_agricultural_inputs_for_land_maintenance;
  a.agricultural_input_per_hectare = agricultural_input_per_hectare;
  a.land_yield_multiplier_from_capital = land_yield_multiplier_from_capital;
  a.land_yield = land_yield;
  a.food = food;
  a.food_per_capita = food_per_capita;
  a.food_ratio = food_ratio;
  a.land_yield_technology_change_rate_multiplier_1 = land_yield_technology_change_rate_multiplier_1;
  a.land_yield_technology_change_rate_multiplier_2 = land_yield_technology_change_rate_multiplier_2;
  a.land_yield_technology_change_rate_multiplier = land_yield_technology_change_rate_multiplier;
  a.persistent_pollution_index = persistent_pollution_index;
  a.persistent_pollution_technology_change_multiplier_1 = persistent_pollution_technology_change_multiplier_1;
  a.persistent_pollution_technology_change_multiplier_2 = persistent_pollution_technology_change_multiplier_2;
  a.persistent_pollution_technology_change_multiplier = persistent_pollution_technology_change_multiplier;
  a.persistent_pollution_generation_agriculture = persistent_pollution_generation_agriculture;
  a.persistent_pollution_generation_industry = persistent_pollution_generation_industry;
  a.persistent_pollution_generation_rate = persistent_pollution_generation_rate;
  a.absorption_land_gha = absorption_land_gha;
  a.arable_land_in_gigahectares_gha = arable_land_in_gigahectares_gha;
  a.gdp_per_capita = gdp_per_capita;
  a.education_index = education_index;
  a.gdp_index = gdp_index;
  a.urban_land_gha = urban_land_gha;
  a.human_ecological_footprint = human_ecological_footprint;
  a.crowding_multiplier_from_industry = crowding_multiplier_from_industry;
  a.fraction_of_population_urban = fraction_of_population_urban;
  a.lifetime_multiplier_from_crowding = lifetime_multiplier_from_crowding;
  a.lifetime_multiplier_from_food = lifetime_multiplier_from_food;
  a.lifetime_multiplier_from_health_services_1 = lifetime_multiplier_from_health_services_1;
  a.lifetime_multiplier_from_health_services_2 = lifetime_multiplier_from_health_services_2;
  a.lifetime_multiplier_from_health_services = lifetime_multiplier_from_health_services;
  a.lifetime_multiplier_from_persistent_pollution = lifetime_multiplier_from_persistent_pollution;
  a.life_expectancy = life_expectancy;
  a.life_expectancy_index = life_expectancy_index;
  a.human_welfare_index = human_welfare_index;
  a.development_cost_per_hectare = development_cost_per_hectare;
  a.average_life_agricultural_inputs = average_life_agricultural_inputs;
  a.marginal_land_yield_multiplier_from_capital = marginal_land_yield_multiplier_from_capital;
  a.marginal_productivity_of_agricultural_inputs = marginal_productivity_of_agricultural_inputs;
  a.marginal_productivity_of_land_development = marginal_productivity_of_land_development;
  a.fraction_of_agricultural_inputs_allocated_to_land_development = fraction_of_agricultural_inputs_allocated_to_land_development;
  a.indicated_food_per_capita_1 = indicated_food_per_capita_1;
  a.indicated_food_per_capita_2 = indicated_food_per_capita_2;
  a.indicated_food_per_capita = indicated_food_per_capita;
  a.fraction_of_industrial_output_allocated_to_agriculture_1 = fraction_of_industrial_output_allocated_to_agriculture_1;
  a.fraction_of_industrial_output_allocated_to_agriculture_2 = fraction_of_industrial_output_allocated_to_agriculture_2;
  a.fraction_of_industrial_output_allocated_to_agriculture = fraction_of_industrial_output_allocated_to_agriculture;
  a.total_agricultural_investment = total_agricultural_investment;
  a.land_development_rate = land_development_rate;
  a.land_fr_cult = land_fr_cult;
  a.land_yield_technology_change_rate = land_yield_technology_change_rate;
  a.current_agricultural_inputs = current_agricultural_inputs;
  a.land_life_multiplier_from_land_yield_1 = land_life_multiplier_from_land_yield_1;
  a.land_life_multiplier_from_land_yield_2 = land_life_multiplier_from_land_yield_2;
  a.land_life_multiplier_from_land_yield = land_life_multiplier_from_land_yield;
  a.average_life_of_land = average_life_of_land;
  a.land_erosion_rate = land_erosion_rate;
  a.urban_and_industrial_land_required_per_capita = urban_and_industrial_land_required_per_capita;
  a.urban_and_industrial_land_required = urban_and_industrial_land_required;
  a.land_removal_for_urban_and_industrial_use = land_removal_for_urban_and_industrial_use;
  a.land_fertility_degredation_rate = land_fertility_degredation_rate;
  a.land_fertility_degredation = land_fertility_degredation;
  a.land_fertility_regeneration_time = land_fertility_regeneration_time;
  a.land_fertility_regeneration = land_fertility_regeneration;
  a.fraction_of_industrial_output_allocated_to_consumption_constant = fraction_of_industrial_output_allocated_to_consumption_constant;
  a.fraction_of_industrial_output_allocated_to_consumption_variable = fraction_of_industrial_output_allocated_to_consumption_variable;
  a.fraction_of_industrial_output_allocated_to_consumption = fraction_of_industrial_output_allocated_to_consumption;
  a.indicated_services_output_per_capita_1 = indicated_services_output_per_capita_1;
  a.indicated_services_output_per_capita_2 = indicated_services_output_per_capita_2;
  a.indicated_services_output_per_capita = indicated_services_output_per_capita;
  a.service_capital_output_ratio = service_capital_output_ratio;
  a.service_output = service_output;
  a.service_output_per_capita = service_output_per_capita;
  a.fraction_of_industrial_output_allocated_to_services_1 = fraction_of_industrial_output_allocated_to_services_1;
  a.fraction_of_industrial_output_allocated_to_services_2 = fraction_of_industrial_output_allocated_to_services_2;
  a.fraction_of_industrial_output_allocated_to_services = fraction_of_industrial_output_allocated_to_services;
  a.fraction_of_industrial_output_allocated_to_investment = fraction_of_industrial_output_allocated_to_investment;
  a.average_life_of_industrial_capital = average_life_of_industrial_capital;
  a.industrial_capital_depreciation = industrial_capital_depreciation;
  a.industrial_capital_investment = industrial_capital_investment;
  a.jobs_per_hectare = jobs_per_hectare;
  a.potential_jobs_agricultural_sector = potential_jobs_agricultural_sector;
  a.jobs_per_industrial_capital_unit = jobs_per_industrial_capital_unit;
  a.potential_jobs_industrial_sector = potential_jobs_industrial_sector;
  a.jobs_per_service_capital_unit = jobs_per_service_capital_unit;
  a.potential_jobs_service_sector = potential_jobs_service_sector;
  a.jobs = jobs;
  a.labor_force = labor_force;
  a.labor_utilization_fraction = labor_utilization_fraction;
  a.average_life_of_service_capital = average_life_of_service_capital;
  a.service_capital_depreciation = service_capital_depreciation;
  a.service_capital_investment = service_capital_investment;
  a.persistent_pollution_technology_change_rate = persistent_pollution_technology_change_rate;
  a.assimilation_half_life_multiplier = assimilation_half_life_multiplier;
  a.assimilation_half_life = assimilation_half_life;
  a.persistent_pollution_appearance_rate = persistent_pollution_appearance_rate;
  a.persistent_pollution_assimilation_rate = persistent_pollution_assimilation_rate;
  a.mortality_0_to_14 = mortality_0_to_14;
  a.deaths_0_to_14 = deaths_0_to_14;
  a.mortality_15_to_44 = mortality_15_to_44;
  a.deaths_15_to_44 = deaths_15_to_44;
  a.mortality_45_to_64 = mortality_45_to_64;
  a.deaths_45_to_64 = deaths_45_to_64;
  a.mortality_65_plus = mortality_65_plus;
  a.deaths_65_plus = deaths_65_plus;
  a.maturation_14_to_15 = maturation_14_to_15;
  a.maturation_44_to_45 = maturation_44_to_45;
  a.maturation_64_to_65 = maturation_64_to_65;
  a.deaths = deaths;
  a.perceived_life_expectancy = perceived_life_expectancy;
  a.completed_multiplier_from_perceived_lifetime = completed_multiplier_from_perceived_lifetime;
  a.family_income_expectation = family_income_expectation;
  a.family_response_to_social_norm = family_response_to_social_norm;
  a.delayed_industrial_output_per_capita = delayed_industrial_output_per_capita;
  a.social_family_size_normal = social_family_size_normal;
  a.desired_completed_family_size = desired_completed_family_size;
  a.desired_total_fertility = desired_total_fertility;
  a.fertility_control_facilities_per_capita = fertility_control_facilities_per_capita;
  a.fertility_control_effectiveness = fertility_control_effectiveness;
  a.fecundity_multiplier = fecundity_multiplier;
  a.maximum_total_fertility = maximum_total_fertility;
  a.total_fertility = total_fertility;
  a.births = births;
  a.birth_rate = birth_rate;
  a.need_for_fertility_control = need_for_fertility_control;
  a.fraction_services_allocated_to_fertility_control = fraction_services_allocated_to_fertility_control;
  a.fertility_control_allocation_per_capita = fertility_control_allocation_per_capita;
  a.death_rate = death_rate;
  a.health_services_per_capita = health_services_per_capita;
  a.resource_technology_change_rate = resource_technology_change_rate;
  a.consumed_industrial_output = consumed_industrial_output;
  a.consumed_industrial_output_per_capita = consumed_industrial_output_per_capita;
  a.fraction_of_output_in_agriculture = fraction_of_output_in_agriculture;
  a.fraction_of_output_in_industry = fraction_of_output_in_industry;
  a.fraction_of_output_in_services = fraction_of_output_in_services;
  a.persistent_pollution_intensity_industry = persistent_pollution_intensity_industry;
  a.resource_use_intensity = resource_use_intensity;
  return a;
  return null;
}, ['t', 'e', 'p', 'tab', 'r']);
const derivees = $fonction(function (t, e, a, p, r) {
  let d;
  d = ({});
  d.arable_land = ((a.land_development_rate - a.land_erosion_rate) - a.land_removal_for_urban_and_industrial_use);
  d.potentially_arable_land = (-a.land_development_rate);
  d.agricultural_inputs = ((a.current_agricultural_inputs - e.agricultural_inputs) / a.average_life_agricultural_inputs);
  d.land_yield_factor_2_1 = ((e.land_yield_technology - e.land_yield_factor_2_1) / (p.technology_development_delay / 3));
  d.land_yield_factor_2_2 = ((e.land_yield_factor_2_1 - e.land_yield_factor_2_2) / (p.technology_development_delay / 3));
  d.land_yield_factor_2_3 = ((e.land_yield_factor_2_2 - e.land_yield_factor_2_3) / (p.technology_development_delay / 3));
  d.land_yield_technology = a.land_yield_technology_change_rate;
  d.urban_and_industrial_land = a.land_removal_for_urban_and_industrial_use;
  d.land_fertility = (a.land_fertility_regeneration - a.land_fertility_degredation);
  d.perceived_food_ratio = ((a.food_ratio - e.perceived_food_ratio) / p.food_shortage_perception_delay);
  d.industrial_capital = (a.industrial_capital_investment - a.industrial_capital_depreciation);
  d.delayed_labor_utilization_fraction = ((a.labor_utilization_fraction - e.delayed_labor_utilization_fraction) / p.labor_utilization_fraction_delay_time);
  d.service_capital = (a.service_capital_investment - a.service_capital_depreciation);
  d.persistent_pollution_generation_factor_2_1 = ((e.persistent_pollution_technology - e.persistent_pollution_generation_factor_2_1) / (p.technology_development_delay / 3));
  d.persistent_pollution_generation_factor_2_2 = ((e.persistent_pollution_generation_factor_2_1 - e.persistent_pollution_generation_factor_2_2) / (p.technology_development_delay / 3));
  d.persistent_pollution_generation_factor_2_3 = ((e.persistent_pollution_generation_factor_2_2 - e.persistent_pollution_generation_factor_2_3) / (p.technology_development_delay / 3));
  d.persistent_pollution = (a.persistent_pollution_appearance_rate - a.persistent_pollution_assimilation_rate);
  d.persistent_pollution_appearance_rate_1 = (a.persistent_pollution_generation_rate - (e.persistent_pollution_appearance_rate_1 / (p.persistent_pollution_transmission_delay / 3)));
  d.persistent_pollution_appearance_rate_2 = ((e.persistent_pollution_appearance_rate_1 / (p.persistent_pollution_transmission_delay / 3)) - (e.persistent_pollution_appearance_rate_2 / (p.persistent_pollution_transmission_delay / 3)));
  d.persistent_pollution_appearance_rate_3 = ((e.persistent_pollution_appearance_rate_2 / (p.persistent_pollution_transmission_delay / 3)) - (e.persistent_pollution_appearance_rate_3 / (p.persistent_pollution_transmission_delay / 3)));
  d.persistent_pollution_technology = a.persistent_pollution_technology_change_rate;
  d.population_0_to_14 = ((a.births - a.deaths_0_to_14) - a.maturation_14_to_15);
  d.population_15_to_44 = ((a.maturation_14_to_15 - a.deaths_15_to_44) - a.maturation_44_to_45);
  d.population_45_to_64 = ((a.maturation_44_to_45 - a.deaths_45_to_64) - a.maturation_64_to_65);
  d.population_65_plus = (a.maturation_64_to_65 - a.deaths_65_plus);
  d.average_industrial_output_per_capita = ((a.industrial_output_per_capita - e.average_industrial_output_per_capita) / p.income_expectation_averaging_time);
  d.delayed_industrial_output_per_capita_1 = ((a.industrial_output_per_capita - e.delayed_industrial_output_per_capita_1) / (p.social_adjustment_delay / 3));
  d.delayed_industrial_output_per_capita_2 = ((e.delayed_industrial_output_per_capita_1 - e.delayed_industrial_output_per_capita_2) / (p.social_adjustment_delay / 3));
  d.delayed_industrial_output_per_capita_3 = ((e.delayed_industrial_output_per_capita_2 - e.delayed_industrial_output_per_capita_3) / (p.social_adjustment_delay / 3));
  d.fertility_control_facilities_per_capita_1 = ((a.fertility_control_allocation_per_capita - e.fertility_control_facilities_per_capita_1) / (p.health_services_impact_delay / 3));
  d.fertility_control_facilities_per_capita_2 = ((e.fertility_control_facilities_per_capita_1 - e.fertility_control_facilities_per_capita_2) / (p.health_services_impact_delay / 3));
  d.fertility_control_facilities_per_capita_3 = ((e.fertility_control_facilities_per_capita_2 - e.fertility_control_facilities_per_capita_3) / (p.health_services_impact_delay / 3));
  d.perceived_life_expectancy_1 = ((a.life_expectancy - e.perceived_life_expectancy_1) / (p.lifetime_perception_delay / 3));
  d.perceived_life_expectancy_2 = ((e.perceived_life_expectancy_1 - e.perceived_life_expectancy_2) / (p.lifetime_perception_delay / 3));
  d.perceived_life_expectancy_3 = ((e.perceived_life_expectancy_2 - e.perceived_life_expectancy_3) / (p.lifetime_perception_delay / 3));
  d.effective_health_services_per_capita = ((a.health_services_per_capita - e.effective_health_services_per_capita) / p.health_services_impact_delay);
  d.nonrenewable_resources = (-a.resource_usage_rate);
  d.resource_use_fact_2_1 = ((e.resource_conservation_technology - e.resource_use_fact_2_1) / (p.technology_development_delay / 3));
  d.resource_use_fact_2_2 = ((e.resource_use_fact_2_1 - e.resource_use_fact_2_2) / (p.technology_development_delay / 3));
  d.resource_use_fact_2_3 = ((e.resource_use_fact_2_2 - e.resource_use_fact_2_3) / (p.technology_development_delay / 3));
  d.resource_conservation_technology = a.resource_technology_change_rate;
  return d;
  return null;
}, ['t', 'e', 'a', 'p', 'r']);
return {INTERRUPTEURS, PARAMETRES, STOCKS, TABLES, VARIABLES, auxiliaires, derivees, initialiser, reglages};
})();

// Préparation et simulation de World3 : l'équivalent de world3/simulation.py, sans numpy ni pandas.
$modules["world3.simulation"] = (() => {
  const eq = $modules["world3.equations"];
  function _preparer(scenario, parametres, tables) {
    const p = $objet(eq.PARAMETRES), tab = {};
    p.scenario = scenario;
    for (const [n, v] of parametres ? parametres.paires() : []) {
      if (!(n in p)) throw new Error("paramètre inconnu : " + n);
      p[n] = v;
      if (eq.INTERRUPTEURS.has(n)) p[eq.INTERRUPTEURS.get(n)] = 1;
    }
    for (const [n, v] of [...eq.TABLES.paires(), ...(tables ? tables.paires() : [])]) tab[n] = v;
    return [p, tab];
  }
  return { _preparer };
})();

$modules['world3'] = {VARIABLES: $modules['world3.equations'].VARIABLES};

$modules['world3.pas_a_pas'] = (() => {
const eq = $modules['world3.equations'];
const _preparer = $modules['world3.simulation']._preparer;
class Monde extends $Objet {
  __init__(parametres = null, tables = null, scenario = 0, debut = 1900, pas = 0.5) {
    const self = this;
    const $v1 = $deplier(_preparer(scenario, parametres, tables), 2);
    self.p = $v1[0];
    self.tab = $v1[1];
    const $v2 = $deplier([$py.float(debut), pas], 2);
    self.t = $v2[0];
    self.pas = $v2[1];
    self.r = eq.reglages($attr(self, 'p'), $attr(self, 'tab'));
    self.e = eq.initialiser($attr(self, 't'), $attr(self, 'p'), $attr(self, 'tab'), $attr(self, 'r'));
    self._calculer();
    return null;
  }
  _calculer() {
    const self = this;
    self.a = eq.auxiliaires($attr(self, 't'), $attr(self, 'e'), $attr(self, 'p'), $attr(self, 'tab'), $attr(self, 'r'));
    return null;
  }
  regler(parametres = null, tables = null) {
    const self = this;
    let espace, nom, nouveau, valeur;
    for (const $x3 of $iter([[$attr(self, 'p'), parametres], [$attr(self, 'tab'), tables]])) {
      const $v4 = $deplier($x3, 2);
      espace = $v4[0];
      nouveau = $v4[1];
      for (const $x5 of $iter($m($ou(nouveau, () => $dico([])), 'items', [], null))) {
        const $v6 = $deplier($x5, 2);
        nom = $v6[0];
        valeur = $v6[1];
        if (!$vrai($py.hasattr(espace, nom))) {
          throw new Error(nom);
        }
        $py.setattr(espace, nom, valeur);
      }
    }
    self.r = eq.reglages($attr(self, 'p'), $attr(self, 'tab'));
    self._calculer();
    return null;
  }
  avancer() {
    const self = this;
    let d, s;
    d = eq.derivees($attr(self, 't'), $attr(self, 'e'), $attr(self, 'a'), $attr(self, 'p'), $attr(self, 'r'));
    for (const $x7 of $iter(eq.STOCKS)) {
      s = $x7;
      $py.setattr($attr(self, 'e'), s, $add($py.getattr($attr(self, 'e'), s), $mul($attr(self, 'pas'), $py.getattr(d, s))));
    }
    self.t = $iadd($attr(self, 't'), $attr(self, 'pas'));
    self._calculer();
    return null;
  }
  __getitem__(nom) {
    const self = this;
    let espace;
    for (const $x8 of $iter([$attr(self, 'a'), $attr(self, 'e'), $attr(self, 'r')])) {
      espace = $x8;
      if ($vrai($py.hasattr(espace, nom))) {
        return $py.float($py.getattr(espace, nom));
      }
    }
    throw new Error(nom);
    return null;
  }
}
$classe(Monde);
$fonction(Monde.prototype.__init__, ['parametres', 'tables', 'scenario', 'debut', 'pas']);
$fonction(Monde.prototype._calculer, []);
$fonction(Monde.prototype.regler, ['parametres', 'tables']);
$fonction(Monde.prototype.avancer, []);
$fonction(Monde.prototype.__getitem__, ['nom']);
return {Monde};
})();

$modules['jeu.regles'] = (() => {
const VARIABLES = $modules['world3'].VARIABLES;
const Monde = $modules['world3.pas_a_pas'].Monde;
let FIN;
FIN = 2100;
let JAMAIS;
JAMAIS = 4000;
let SOUTIEN_MAX;
SOUTIEN_MAX = 100;
let DUREE_CRISE;
DUREE_CRISE = 8;
let TITRES;
TITRES = ["Survie fragile", "Dirigeant clairvoyant", "Architecte d'un monde durable"];
let SEUILS_TITRES;
SEUILS_TITRES = $dico([[1970, [400, 640, 760]], [2000, [350, 470, 620]], [2025, [300, 360, 460]]]);
let TITRES_EXPERT;
TITRES_EXPERT = ["Survie inespérée", "Pilote de crise", "Sauveur du siècle"];
let SEUILS_EXPERT;
SEUILS_EXPERT = $dico([[1970, [0, 292, 320]], [2000, [0, 245, 268]], [2025, [0, 165, 179]]]);
let SEUIL_EFFONDREMENT;
SEUIL_EFFONDREMENT = 0.6;
class Levier extends $Objet {

}
$classe(Levier);
$champs(Levier, [['cle', undefined], ['nom', undefined], ['texte', undefined], ['niveaux', undefined], ['couts', undefined]]);
let LEVIERS;
LEVIERS = [$creer(Levier, ["famille", "Familles", "Réduire les naissances", ["Aucune politique", "Contraception pour tous", "Deux enfants par famille"], [0, 1, 3]], null), $creer(Levier, ["industrie", "Sobriété", "Plafonner la production industrielle", ["Croissance libre", "Cible : 450 $/hab.", "Cible : 400 $/hab.", "Cible : 350 $/hab."], [0, 2, 3, 4]], null), $creer(Levier, ["ressources", "Recyclage", "Utiliser moins de ressources", ["Aucun effort", "Effort modéré", "Effort fort", "Effort maximal"], [0, 1, 2, 4]], null), $creer(Levier, ["pollution", "Dépollution", "Émettre moins de polluants", ["Aucun effort", "Effort modéré", "Effort fort", "Effort maximal"], [0, 1, 2, 4]], null), $creer(Levier, ["agriculture", "Rendements", "Produire plus par hectare", ["Aucun effort", "Effort modéré", "Effort fort", "Effort maximal"], [0, 1, 2, 3]], null), $creer(Levier, ["sols", "Protection des sols", "Freiner l'érosion", ["Aucune protection", "Sols protégés"], [0, 1]], null)];
let TAUX;
TAUX = [0.0, 0.015, 0.03, 0.04];
let CIBLES;
CIBLES = [400, 450, 400, 350];
let EPOQUES;
EPOQUES = $dico([[1970, "Facile"], [2000, "Difficile"], [2025, "Presque trop tard"]]);
let SOUTIEN_INITIAL;
SOUTIEN_INITIAL = $dico([[1970, 40], [2000, 40], [2025, 100]]);
let RESSOURCES;
RESSOURCES = $dico([[2000000000000.0, "Abondantes"], [1000000000000.0, "Limitées"]]);
let ALERTES;
ALERTES = [["terre", "human_ecological_footprint", 1, 1.0, "attention", "L'humanité consomme plus d'une planète."], ["terre2", "human_ecological_footprint", 1, 2.0, "grave", "L'humanité consomme deux planètes."], ["poll5", "persistent_pollution_index", 1, 5, "attention", "La pollution vaut cinq fois celle de 1970."], ["poll15", "persistent_pollution_index", 1, 15, "grave", "La pollution abîme les sols et la santé."], ["res50", "fraction_of_resources_remaining", (-1), 0.5, "attention", "La moitié des ressources est épuisée."], ["res30", "fraction_of_resources_remaining", (-1), 0.3, "grave", "Extraire les ressources devient très coûteux."], ["faim", "food_per_capita", (-1), 300, "attention", "La nourriture par habitant recule fortement."], ["famine", "food_per_capita", (-1), 230, "grave", "Famine : on passe sous le minimum vital."], ["pop6", "population", 1, 6000000000.0, "info", "Nous sommes six milliards."], ["pop8", "population", 1, 8000000000.0, "info", "Nous sommes huit milliards."]];
const _borner = $fonction(function (x, a = 0.0, b = 1.0) {
  return $py.max(a, $py.min(b, x));
  return null;
}, ['x', 'a', 'b']);
class Partie extends $Objet {
  __init__(debut = 1970, ressources = 2000000000000.0, libre = false) {
    const self = this;
    const $v1 = $deplier([debut, ressources, libre], 3);
    self.debut = $v1[0];
    self.ressources = $v1[1];
    self.libre = $v1[2];
    self.monde = self._monde();
    self.sans_action = self._trajectoire_sans_action();
    self.niveaux = $dico((() => { const $r2 = []; for (const $x3 of $iter(LEVIERS)) { let lv; lv = $x3; $r2.push([$attr(lv, 'cle'), 0]); } return $r2; })());
    self.soutien = $py.float($m(SOUTIEN_INITIAL, 'get', [debut, 40], null));
    self.fin_crise = 0;
    const $v4 = $deplier([[], []], 2);
    self.journal = $v4[0];
    self.decisions = $v4[1];
    self.historique = $dico((() => { const $r5 = []; for (const $x6 of $iter(VARIABLES)) { let v; v = $x6; $r5.push([v, []]); } return $r5; })());
    self.annees = [];
    self._vues = $py.set();
    self.etat = "en cours";
    self._noter();
    while (($attr($attr(self, 'monde'), 't') < debut)) {
      $attr(self, 'monde').avancer();
      self._noter();
    }
    self._vues = $ens((() => { const $r7 = []; for (const $x8 of $iter(ALERTES)) { let a; a = $x8; if ($vrai(self._franchi(a))) { $r7.push($get(a, 0)); } } return $r7; })());
    self.pic = $py.max($get($attr(self, 'historique'), "population"));
    $attr(self, 'monde').regler($dico([["policy_year", debut]]));
    self._dire("info", "Vous prenez la direction du monde.");
    return null;
  }
  _monde() {
    const self = this;
    let nul;
    nul = [[(-1.0), 0.0], [0.0, 0.0]];
    return $creer(Monde, [$dico([["initial_nonrenewable_resources", $attr(self, 'ressources')], ["resource_technology_change_time", 0], ["persistent_pollution_technology_change_time", 0], ["land_yield_policy_time", 0]]), $dico([["resource_technology_change_table_2", nul], ["persistent_pollution_technology_change_mult_table_2", nul], ["land_yield_technology_change_rate_multiplier_table_2", [[0.0, 1.0], [0.0, 0.0]]]])], null);
    return null;
  }
  _trajectoire_sans_action() {
    const self = this;
    let h, m, v;
    const $v11 = $deplier([self._monde(), $dico((() => { const $r9 = []; for (const $x10 of $iter(VARIABLES)) { let v; v = $x10; $r9.push([v, []]); } return $r9; })())], 2);
    m = $v11[0];
    h = $v11[1];
    while (true) {
      for (const $x12 of $iter(h)) {
        v = $x12;
        $m($get(h, v), 'append', [$get(m, v)], null);
      }
      if (($attr(m, 't') >= FIN)) {
        return h;
      }
      m.avancer();
    }
    return null;
  }
  _noter() {
    const self = this;
    let serie, v;
    $m($attr(self, 'annees'), 'append', [$attr($attr(self, 'monde'), 't')], null);
    for (const $x13 of $iter($m($attr(self, 'historique'), 'items', [], null))) {
      const $v14 = $deplier($x13, 2);
      v = $v14[0];
      serie = $v14[1];
      $m(serie, 'append', [$get($attr(self, 'monde'), v)], null);
    }
    return null;
  }
  get annee() {
    const self = this;
    return $attr($attr(self, 'monde'), 't');
    return null;
  }
  valeur(nom) {
    const self = this;
    return $get($get($attr(self, 'historique'), nom), (-1));
    return null;
  }
  _dire(gravite, texte) {
    const self = this;
    $m($attr(self, 'journal'), 'append', [[$py.int($attr(self, 'annee')), gravite, texte]], null);
    return null;
  }
  cout(cle, n) {
    const self = this;
    return ($vrai($attr(self, 'libre')) ? 0 : $get($attr($py.next((() => { const $r15 = []; for (const $x16 of $iter(LEVIERS)) { let x; x = $x16; if ($egal($attr(x, 'cle'), cle)) { $r15.push(x); } } return $r15; })()), 'couts'), n));
    return null;
  }
  get recettes() {
    const self = this;
    let faim, h, total;
    h = $get($attr(self, 'historique'), "human_welfare_index");
    faim = ((self.valeur("food_per_capita") < 230) ? 2 : 0);
    total = $py.max(0.0, $moins($add($mul(10, $get(h, (-1))), _borner($mul(200, $moins($get(h, (-1)), $get(h, (-3)))), (-3), 1)), faim));
    return ($vrai($attr(self, 'en_crise')) ? (total / 2) : total);
    return null;
  }
  get en_crise() {
    const self = this;
    return ($attr(self, 'annee') < $attr(self, 'fin_crise'));
    return null;
  }
  get depenses() {
    const self = this;
    return $py.sum((() => { const $r17 = []; for (const $x18 of $iter($m($attr(self, 'niveaux'), 'items', [], null))) { let c, n; const $v19 = $deplier($x18, 2); c = $v19[0]; n = $v19[1]; $r17.push(self.cout(c, n)); } return $r17; })());
    return null;
  }
  get solde() {
    const self = this;
    return $moins($attr(self, 'recettes'), $attr(self, 'depenses'));
    return null;
  }
  solde_si(cle, n) {
    const self = this;
    return $moins($add($attr(self, 'solde'), self.cout(cle, $get($attr(self, 'niveaux'), cle))), self.cout(cle, n));
    return null;
  }
  peut_aller(cle, n) {
    const self = this;
    if ((!$egal($attr(self, 'etat'), "en cours") || $egal(n, $get($attr(self, 'niveaux'), cle)))) {
      return false;
    }
    return $ou($attr(self, 'libre'), () => $ou((n < $get($attr(self, 'niveaux'), cle)), () => ($add($attr(self, 'soutien'), $py.min(0, self.solde_si(cle, n))) >= 0)));
    return null;
  }
  aller(cle, n) {
    const self = this;
    if (!$vrai(self.peut_aller(cle, n))) {
      return false;
    }
    self._fixer(cle, n);
    return true;
    return null;
  }
  _fixer(cle, n) {
    const self = this;
    let ancien, lv, r, t;
    const $v20 = $deplier([$get($attr(self, 'niveaux'), cle), n, $attr(self, 'annee')], 3);
    ancien = $v20[0];
    $set($attr(self, 'niveaux'), cle, $v20[1]);
    t = $v20[2];
    r = $get(TAUX, n);
    if ($egal(cle, "famille")) {
      $attr(self, 'monde').regler($dico([["fertility_control_effectiveness_time", ((n >= 1) ? t : JAMAIS)], ["zero_population_growth_time", ((n >= 2) ? t : JAMAIS)]]));
    } else if ($egal(cle, "industrie")) {
      $attr(self, 'monde').regler($dico([["industrial_equilibrium_time", ($vrai(n) ? t : JAMAIS)], ["industrial_output_per_capita_desired", $get(CIBLES, n)]]));
    } else if ($egal(cle, "ressources")) {
      $methode($attr(self, 'monde'), 'regler', [], {'tables': $dico([["resource_technology_change_table_2", [[(-1.0), 0.0], [(-r), 0.0]]]])});
    } else if ($egal(cle, "pollution")) {
      $methode($attr(self, 'monde'), 'regler', [], {'tables': $dico([["persistent_pollution_technology_change_mult_table_2", [[(-1.0), 0.0], [(-r), 0.0]]]])});
    } else if ($egal(cle, "agriculture")) {
      $methode($attr(self, 'monde'), 'regler', [], {'tables': $dico([["land_yield_technology_change_rate_multiplier_table_2", [[0.0, 1.0], [0.0, r]]]])});
    } else if ($egal(cle, "sols")) {
      $attr(self, 'monde').regler($dico([["land_life_policy_implementation_time", ($vrai(n) ? t : JAMAIS)]]));
    }
    lv = $py.next((() => { const $r24 = []; for (const $x25 of $iter(LEVIERS)) { let x; x = $x25; if ($egal($attr(x, 'cle'), cle)) { $r24.push(x); } } return $r24; })());
    $m($attr(self, 'decisions'), 'append', [[t, cle, n]], null);
    self._dire(((n > ancien) ? "decision" : "info"), ("" + $format($attr(lv, 'nom'), "") + " : " + $format($m($m($get($attr(lv, 'niveaux'), n), 'lower', [], null), 'rstrip', ["."], null), "") + "."));
    return null;
  }
  _franchi(alerte) {
    const self = this;
    let _, sens, seuil, var$;
    const $v26 = $deplier(alerte, 6);
    _ = $v26[0];
    var$ = $v26[1];
    sens = $v26[2];
    seuil = $v26[3];
    _ = $v26[4];
    _ = $v26[5];
    return ($mul($moins(self.valeur(var$), seuil), sens) > 0);
    return null;
  }
  avancer() {
    const self = this;
    let a, n, pop;
    if (!$egal($attr(self, 'etat'), "en cours")) {
      return [];
    }
    n = $py.len($attr(self, 'journal'));
    $attr(self, 'monde').avancer();
    self._noter();
    self._politique();
    for (const $x27 of $iter(ALERTES)) {
      a = $x27;
      if ((!$dans($get(a, 0), $attr(self, '_vues')) && $vrai(self._franchi(a)))) {
        $m($attr(self, '_vues'), 'add', [$get(a, 0)], null);
        self._dire($get(a, 4), $get(a, 5));
      }
    }
    pop = self.valeur("population");
    self.pic = $py.max($attr(self, 'pic'), pop);
    if (((pop < $mul(0.97, $attr(self, 'pic'))) && !$dans("declin", $attr(self, '_vues')))) {
      $m($attr(self, '_vues'), 'add', ["declin"], null);
      self._dire("attention", "La population mondiale diminue.");
    }
    if ((pop < $mul(SEUIL_EFFONDREMENT, $attr(self, 'pic')))) {
      self.etat = "effondrement";
      self._dire("grave", "Effondrement : la population a chuté de 40 %.");
    } else if (($attr(self, 'annee') >= FIN)) {
      self.etat = "terminee";
      self._dire("info", "Fin du siècle : l'heure du bilan.");
    }
    return $tranche($attr(self, 'journal'), n, null, null);
    return null;
  }
  _politique() {
    const self = this;
    let cle, n;
    if ($vrai($attr(self, 'libre'))) {
      return null;
    }
    self.soutien = _borner($add($attr(self, 'soutien'), $mul($attr(self, 'solde'), $attr($attr(self, 'monde'), 'pas'))), 0, SOUTIEN_MAX);
    if (($egal($attr(self, 'soutien'), 0) && ($attr(self, 'solde') < 0))) {
      self.fin_crise = $add($attr(self, 'annee'), DUREE_CRISE);
      for (const $x28 of $iter($py.list($m($attr(self, 'niveaux'), 'items', [], null)))) {
        const $v29 = $deplier($x28, 2);
        cle = $v29[0];
        n = $v29[1];
        if ($vrai(n)) {
          self._fixer(cle, $moins(n, 1));
          $m($attr(self, 'journal'), 'pop', [], null);
        }
      }
      self._dire("grave", "Crise politique : tous les efforts reculent d'un cran.");
    }
    return null;
  }
  get expert() {
    const self = this;
    return ($attr(self, 'ressources') < 2000000000000.0);
    return null;
  }
  bilan() {
    const self = this;
    let attendu, bien_etre, empreinte, fini, heritage, i, lignes, norme, planete, rang, ressources, seuils, siecle, suivant, titre, titres, total;
    i = $py.next((() => { const $r30 = []; for (const $x31 of $iter($py.enumerate($attr(self, 'annees')))) { let k, t; const $v32 = $deplier($x31, 2); k = $v32[0]; t = $v32[1]; if ((t >= $attr(self, 'debut'))) { $r30.push(k); } } return $r30; })());
    bien_etre = $tranche($get($attr(self, 'historique'), "human_welfare_index"), i, null, null);
    norme = $fonction((x) => _borner(($moins(x, 0.4) / 0.5)), ['x']);
    attendu = $add($mul(2, $moins(FIN, $attr(self, 'debut'))), 1);
    siecle = ($mul(400, $py.sum($py.map(norme, bien_etre))) / attendu);
    fini = $egal($attr(self, 'etat'), "terminee");
    heritage = ($vrai(fini) ? $mul(300, norme($get(bien_etre, (-1)))) : 0);
    empreinte = self.valeur("human_ecological_footprint");
    planete = ($vrai(fini) ? $mul(150, _borner(($moins(2, empreinte) / 1.7))) : 0);
    ressources = ($vrai(fini) ? $mul(150, _borner((self.valeur("fraction_of_resources_remaining") / 0.7))) : 0);
    lignes = [["Bien-être durant la partie", siecle, 400], ["Bien-être légué en 2100", heritage, 300], ["Empreinte écologique", planete, 150], ["Ressources laissées", ressources, 150]];
    total = $py.round($py.sum((() => { const $r33 = []; for (const $x34 of $iter(lignes)) { let _, x; const $v35 = $deplier($x34, 3); _ = $v35[0]; x = $v35[1]; _ = $v35[2]; $r33.push(x); } return $r33; })()));
    const $v36 = $deplier(($vrai($attr(self, 'expert')) ? [TITRES_EXPERT, $get(SEUILS_EXPERT, $attr(self, 'debut'))] : [TITRES, $get(SEUILS_TITRES, $attr(self, 'debut'))]), 2);
    titres = $v36[0];
    seuils = $v36[1];
    rang = $py.sum((() => { const $r37 = []; for (const $x38 of $iter(seuils)) { let s; s = $x38; $r37.push((total >= s)); } return $r37; })());
    titre = (!$vrai(fini) ? "Effondrement" : ($vrai(rang) ? $get(titres, $moins(rang, 1)) : "Siècle perdu"));
    suivant = (($vrai(fini) && (rang < $py.len(titres))) ? [$get(titres, rang), $get(seuils, rang)] : null);
    return $dico([["lignes", lignes], ["total", total], ["titre", titre], ["suivant", suivant]]);
    return null;
  }
}
$classe(Partie);
$fonction(Partie.prototype.__init__, ['debut', 'ressources', 'libre']);
$fonction(Partie.prototype._monde, []);
$fonction(Partie.prototype._trajectoire_sans_action, []);
$fonction(Partie.prototype._noter, []);
$fonction(Partie.prototype.valeur, ['nom']);
$fonction(Partie.prototype._dire, ['gravite', 'texte']);
$fonction(Partie.prototype.cout, ['cle', 'n']);
$fonction(Partie.prototype.solde_si, ['cle', 'n']);
$fonction(Partie.prototype.peut_aller, ['cle', 'n']);
$fonction(Partie.prototype.aller, ['cle', 'n']);
$fonction(Partie.prototype._fixer, ['cle', 'n']);
$fonction(Partie.prototype._franchi, ['alerte']);
$fonction(Partie.prototype.avancer, []);
$fonction(Partie.prototype._politique, []);
$fonction(Partie.prototype.bilan, []);
return {ALERTES, CIBLES, DUREE_CRISE, EPOQUES, FIN, JAMAIS, LEVIERS, Levier, Partie, RESSOURCES, SEUILS_EXPERT, SEUILS_TITRES, SEUIL_EFFONDREMENT, SOUTIEN_INITIAL, SOUTIEN_MAX, TAUX, TITRES, TITRES_EXPERT, _borner};
})();

$modules['jeu.cartes'] = (() => {
const CIBLES = $modules['jeu.regles'].CIBLES;
const FIN = $modules['jeu.regles'].FIN;
const JAMAIS = $modules['jeu.regles'].JAMAIS;
const LEVIERS = $modules['jeu.regles'].LEVIERS;
const Partie = $modules['jeu.regles'].Partie;
let MAIN;
MAIN = 5;
let MAIN_MAX;
MAIN_MAX = 9;
let RESERVE_MAX;
RESERVE_MAX = 5;
let PAS_PAR_TOUR;
PAS_PAR_TOUR = 10;
let CRISES_MAX;
CRISES_MAX = 3;
let URGENCE;
URGENCE = $dico([[2000, 1], [2025, 3]]);
let DEPART;
DEPART = $dico([[1970, 0], [2000, 2], [2025, 5]]);
let ENTRETIEN;
ENTRETIEN = $dico([["famille", [0, 1, 2]], ["industrie", [0, 1, 1, 2]], ["ressources", [0, 1, 1, 2]], ["pollution", [0, 1, 1, 2]], ["agriculture", [0, 1, 1, 2]], ["sols", [0, 1]]]);
let RECHERCHES;
RECHERCHES = ["ressources", "pollution", "agriculture"];
let CAMPS;
CAMPS = $dico([["croissance", "Croissance"], ["ecologie", "Écologie"]]);
let PATIENCE;
PATIENCE = 3;
let RELANCE;
RELANCE = [0.03, 0.12];
let PROGRAMME_ETAT;
PROGRAMME_ETAT = 8;
let CONSEIL;
CONSEIL = 2;
let DECK_MIN;
DECK_MIN = 8;
let GRANDEURS;
GRANDEURS = $dico([["pollution", ["persistent_pollution_index", 1, ""]], ["population", ["population", 1000000000.0, " Md"]], ["nourriture", ["food_per_capita", 1, " kg/hab"]], ["ressources", ["fraction_of_resources_remaining", 0.01, " %"]], ["industrie", ["industrial_output_per_capita", 1, " $/hab"]], ["vie", ["life_expectancy", 1, " ans"]], ["vierges", ["potentially_arable_land", 1000000000.0, " Md ha"]], ["empreinte", ["human_ecological_footprint", 1, " planète"]]]);
let NOMS_GRANDEURS;
NOMS_GRANDEURS = $dico([["pollution", "Pollution"], ["population", "Population"], ["nourriture", "Nourriture"], ["ressources", "Ressources"], ["industrie", "Industrie"], ["vie", "Espérance de vie"], ["vierges", "Terres vierges"], ["empreinte", "Empreinte"]]);
let PALIERS;
PALIERS = [["vie", ">", 70, 0, 2, "Vivre 70 ans"], ["nourriture", ">", 550, 0, 2, "Greniers pleins"], ["pollution", "<", 2, 2000, 3, "Air respirable après 2000"], ["empreinte", "<", 1, 2010, 3, "Une seule planète après 2010"], ["industrie", ">", 400, 0, 2, "Prospérité"]];
let STOCKS;
STOCKS = $dico([["industrie", ["industrial_capital"]], ["services", ["service_capital"]], ["terres", ["arable_land"]], ["vierges", ["potentially_arable_land"]], ["ressources", ["nonrenewable_resources"]], ["pollution", ["persistent_pollution", "persistent_pollution_appearance_rate_1", "persistent_pollution_appearance_rate_2", "persistent_pollution_appearance_rate_3"]], ["sobre", ["resource_conservation_technology", "resource_use_fact_2_1", "resource_use_fact_2_2", "resource_use_fact_2_3"]], ["propre", ["persistent_pollution_technology", "persistent_pollution_generation_factor_2_1", "persistent_pollution_generation_factor_2_2", "persistent_pollution_generation_factor_2_3"]], ["rendement", ["land_yield_technology", "land_yield_factor_2_1", "land_yield_factor_2_2", "land_yield_factor_2_3"]]]);
let VUES;
VUES = $dico([["industrie", "industrial_output_per_capita"], ["services", "service_output_per_capita"], ["terres", "arable_land"], ["vierges", "potentially_arable_land"], ["ressources", "fraction_of_resources_remaining"], ["sobre", "fraction_of_resources_remaining"], ["pollution", "persistent_pollution_index"], ["propre", "persistent_pollution_index"], ["rendement", "food_per_capita"]]);
let VUES_LEVIERS;
VUES_LEVIERS = $dico([["famille", "population"], ["industrie", "industrial_output_per_capita"], ["ressources", "fraction_of_resources_remaining"], ["pollution", "persistent_pollution_index"], ["agriculture", "food_per_capita"], ["sols", "arable_land"]]);
let VUES_ACTIONS;
VUES_ACTIONS = $dico([["pollution", "persistent_pollution_index"], ["silos", "food_per_capita"], ["mines", "fraction_of_resources_remaining"]]);
class Carte extends $Objet {
  get ralentit() {
    const self = this;
    return $et(($m($attr(self, 'stocks'), 'get', ["industrie", 1], null) < 1), () => $dans("ndustrie", $attr(self, 'prix')));
    return null;
  }
}
$classe(Carte);
$champs(Carte, [['nom', undefined], ['genre', undefined], ['cout', undefined], ['texte', undefined], ['prix', () => ""], ['camp', () => ""], ['poids', () => 5], ['des', () => 0], ['unique', () => false], ['levier', () => ""], ['soutien', () => 0], ['pioche', () => 0], ['revenu', () => 0], ['stocks', () => $dico()], ['durable', () => $dico()], ['passager', () => $dico()], ['annees', () => 5], ['crises', () => []], ['risque', () => []], ['condition', () => []], ['usage', () => []]]);
let EROSION, PERTES, VIE;
const $v1 = $deplier(["life_expectancy_normal", "processing_loss", "average_life_of_land_normal"], 3);
VIE = $v1[0];
PERTES = $v1[1];
EROSION = $v1[2];
let RECOLTE, TOXIQUE;
const $v2 = $deplier(["land_fraction_harvested", "industrial_material_toxicity_index"], 2);
RECOLTE = $v2[0];
TOXIQUE = $v2[1];
let VUES_PARAMETRES;
VUES_PARAMETRES = $dico([[VIE, "life_expectancy"], [PERTES, "food_per_capita"], [EROSION, "arable_land"], [RECOLTE, "food_per_capita"]]);
let CARTES;
CARTES = $dico([["autoroutes", $creer(Carte, ["Autoroutes", "action", 1, "Industrie +8 %. +2 soutien.", "Terres bétonnées : -1,5 %.", "croissance"], {'soutien': 2, 'stocks': $dico([["industrie", 1.08], ["terres", 0.985]])})], ["barrage", $creer(Carte, ["Barrage géant", "action", 2, "Industrie +12 %. +2 soutien.", "Vallées noyées : terres -2 %.", "croissance"], {'soutien': 2, 'stocks': $dico([["industrie", 1.12], ["terres", 0.98]])})], ["tgv", $creer(Carte, ["Ligne à grande vitesse", "action", 2, "Services +12 %, industrie +4 %. +2 soutien.", "Ressources -1 %.", "croissance"], {'des': 1975, 'soutien': 2, 'stocks': $dico([["services", 1.12], ["industrie", 1.04], ["ressources", 0.99]])})], ["canal", $creer(Carte, ["Canal interocéanique", "action", 2, "Nourriture +7 % pendant 15 ans. Industrie +5 %.", "Chantier meurtrier : une Colère sociale.", "croissance"], {'passager': $dico([[PERTES, 0.3]]), 'annees': 15, 'stocks': $dico([["industrie", 1.05]]), 'crises': ["colere"]})], ["ville", $creer(Carte, ["Capitale nouvelle", "action", 2, "Services +18 %. +2 soutien.", "Terres -2 %.", "croissance"], {'soutien': 2, 'stocks': $dico([["services", 1.18], ["terres", 0.98]])})], ["nucleaire", $creer(Carte, ["Parc nucléaire", "action", 3, "Ressources et pollution par produit : -12 %.", "Risque d'accident : 6 % par tour.", "croissance"], {'des': 1970, 'unique': true, 'poids': 4, 'stocks': $dico([["sobre", 0.88], ["propre", 0.88]]), 'risque': ["accident", 0.06]})], ["charbon", $creer(Carte, ["Charbon bon marché", "action", 0, "Industrie +12 %. +2 soutien.", "Pollution +20 %.", "croissance"], {'soutien': 2, 'stocks': $dico([["industrie", 1.12], ["pollution", 1.2]]), 'condition': ["ressources", ">", 40]})], ["offshore", $creer(Carte, ["Pétrole en eau profonde", "action", 2, "Ressources : +6 % du stock restant.", "Risque de marée noire : 8 % par tour.", "croissance"], {'des': 1975, 'unique': true, 'stocks': $dico([["ressources", 1.06]]), 'risque': ["maree", 0.08], 'condition': ["ressources", "<", 80]})], ["front", $creer(Carte, ["Front pionnier", "action", 1, "Forêts défrichées : terres +7 %. +2 soutien.", "Terres vierges -12 %, érosion plus forte.", "croissance"], {'soutien': 2, 'stocks': $dico([["terres", 1.07], ["vierges", 0.88]]), 'durable': $dico([[EROSION, 0.85]]), 'condition': ["vierges", ">", 0.3]})], ["usines", $creer(Carte, ["Zone franche", "action", 1, "Industrie +15 %. +3 soutien.", "Pollution +8 % et une Colère sociale.", "croissance"], {'des': 1980, 'soutien': 3, 'stocks': $dico([["industrie", 1.15], ["pollution", 1.08]]), 'crises': ["colere"]})], ["irrigation", $creer(Carte, ["Mer détournée", "action", 1, "Coton et blé au désert : terres +8 %. +2 soutien.", "Sols salés : érosion bien plus forte.", "croissance"], {'soutien': 2, 'stocks': $dico([["terres", 1.08]]), 'durable': $dico([[EROSION, 0.7]]), 'condition': ["nourriture", "<", 450]})], ["pesticides", $creer(Carte, ["Pesticides", "action", 1, "Récoltes sauvées : nourriture +10 % pendant 15 ans.", "Pollution +10 %.", "croissance"], {'passager': $dico([[PERTES, 0.05]]), 'annees': 15, 'stocks': $dico([["pollution", 1.1]])})], ["verte", $creer(Carte, ["Révolution verte", "recherche", 2, "Rendements : +1 niveau.", "Sols épuisés : érosion plus forte.", "croissance"], {'poids': 7, 'levier': "agriculture", 'durable': $dico([[EROSION, 0.8]])})], ["ogm", $creer(Carte, ["Semences brevetées", "recherche", 2, "Rendements : +1 niveau. Nourriture +5 % dès ce tour.", "Une Colère sociale.", "croissance"], {'des': 1995, 'levier': "agriculture", 'stocks': $dico([["rendement", 1.05]]), 'crises': ["colere"]})], ["fusee", $creer(Carte, ["Course à la Lune", "politique", 1, "+5 soutien.", "Industrie -4 %.", "croissance"], {'soutien': 5, 'stocks': $dico([["industrie", 0.96]])})], ["ia", $creer(Carte, ["Intelligence artificielle", "action", 2, "Industrie +10 %. Piochez 2 cartes.", "Une Colère sociale.", "croissance"], {'des': 2020, 'pioche': 2, 'stocks': $dico([["industrie", 1.1]]), 'crises': ["colere"]})], ["fusion", $creer(Carte, ["Fusion nucléaire", "action", 4, "Ressources et pollution par produit : -30 %.", "Très chère.", "croissance"], {'des': 2045, 'unique': true, 'poids': 6, 'stocks': $dico([["sobre", 0.7], ["propre", 0.7]])})], ["filtres", $creer(Carte, ["Filtres industriels", "recherche", 2, "Dépollution : +1 niveau.", "Industrie -2 %.", "ecologie"], {'poids': 7, 'levier': "pollution", 'stocks': $dico([["industrie", 0.98]])})], ["ozone", $creer(Carte, ["Protocole sur l'ozone", "recherche", 2, "Dépollution : +1 niveau. Pollution -8 %.", "Industrie -3 %.", "ecologie"], {'des': 1985, 'poids': 6, 'levier': "pollution", 'stocks': $dico([["pollution", 0.92], ["industrie", 0.97]])})], ["taxe", $creer(Carte, ["Taxe carbone", "recherche", 1, "Dépollution : +1 niveau.", "Ronds-points occupés : une Colère sociale.", "ecologie"], {'des': 1990, 'poids': 6, 'levier': "pollution", 'crises': ["colere"]})], ["consigne", $creer(Carte, ["Tri et consigne", "recherche", 2, "Recyclage : +1 niveau.", "Industrie -2 %.", "ecologie"], {'poids': 7, 'levier': "ressources", 'stocks': $dico([["industrie", 0.98]])})], ["reparation", $creer(Carte, ["Droit à la réparation", "recherche", 1, "Recyclage : +1 niveau.", "On produit moins : industrie -6 %.", "ecologie"], {'des': 1990, 'poids': 6, 'levier': "ressources", 'stocks': $dico([["industrie", 0.94]])})], ["circulaire", $creer(Carte, ["Économie circulaire", "recherche", 3, "Recyclage : +1 niveau. Ressources par produit -5 %.", "", "ecologie"], {'des': 2005, 'levier': "ressources", 'stocks': $dico([["sobre", 0.95]])})], ["rationnement", $creer(Carte, ["Tickets de rationnement", "programme", 1, "Sobriété : +1 niveau.", "Deux Colères sociales.", "ecologie"], {'levier': "industrie", 'crises': ["colere", "colere"], 'condition': ["ressources", "<", 70]})], ["quatre", $creer(Carte, ["Semaine de quatre jours", "programme", 3, "Sobriété : +1 niveau. +1 soutien.", "Industrie -5 %.", "ecologie"], {'des': 1990, 'poids': 6, 'levier': "industrie", 'soutien': 1, 'stocks': $dico([["industrie", 0.95]]), 'condition': ["industrie", ">", 300]})], ["publicite", $creer(Carte, ["Publicité interdite", "programme", 2, "Sobriété : +1 niveau.", "Services -5 %.", "ecologie"], {'poids': 6, 'levier': "industrie", 'stocks': $dico([["services", 0.95]]), 'condition': ["industrie", ">", 250]})], ["haies", $creer(Carte, ["Haies et rotations", "programme", 1, "Protection des sols : +1 niveau.", "Terres rendues : -2 %.", "ecologie"], {'poids': 6, 'levier': "sols", 'stocks': $dico([["terres", 0.98]])})], ["bio", $creer(Carte, ["Agriculture bio", "action", 2, "Érosion divisée par deux. Pollution -10 %.", "Nourriture -5 %, durablement.", "ecologie"], {'des': 1980, 'unique': true, 'durable': $dico([[EROSION, 2.0], [RECOLTE, 0.95]]), 'stocks': $dico([["pollution", 0.9]])})], ["agroforesterie", $creer(Carte, ["Agroforesterie", "recherche", 3, "Rendements : +1 niveau. Érosion réduite.", "Chère et lente.", "ecologie"], {'des': 1980, 'poids': 6, 'levier': "agriculture", 'durable': $dico([[EROSION, 1.3]])})], ["muraille", $creer(Carte, ["Grande muraille verte", "action", 2, "Désert repoussé : terres +5 %.", "Une seule fois.", "ecologie"], {'des': 2005, 'unique': true, 'stocks': $dico([["terres", 1.05]])})], ["fleuves", $creer(Carte, ["Fleuves dépollués", "action", 2, "Pollution -25 %.", "Industrie -3 %.", "ecologie"], {'stocks': $dico([["pollution", 0.75], ["industrie", 0.97]]), 'condition': ["pollution", ">", 2]})], ["metro", $creer(Carte, ["Métro et tramways", "action", 2, "Services +8 %. Pollution par produit -4 %.", "Une seule fois.", "ecologie"], {'unique': true, 'stocks': $dico([["services", 1.08], ["propre", 0.96]])})], ["solaire", $creer(Carte, ["Solaire bon marché", "action", 3, "Ressources et pollution par produit : -12 %.", "Métaux rares : ressources -1 %.", "ecologie"], {'des': 2005, 'unique': true, 'poids': 6, 'stocks': $dico([["sobre", 0.88], ["propre", 0.88], ["ressources", 0.99]])})], ["captage", $creer(Carte, ["Captage du carbone", "action", 3, "Pollution -40 %.", "Ressources -2 %.", "ecologie"], {'des': 2025, 'stocks': $dico([["pollution", 0.6], ["ressources", 0.98]]), 'condition': ["pollution", ">", 4]})], ["steak", $creer(Carte, ["Viande cultivée", "action", 3, "Nourriture +10 %, durablement.", "Éleveurs ruinés : une Colère sociale.", "ecologie"], {'des': 2030, 'unique': true, 'durable': $dico([[RECOLTE, 1.1]]), 'crises': ["colere"], 'condition': ["nourriture", "<", 450]})], ["variole", $creer(Carte, ["Variole éradiquée", "action", 1, "Espérance de vie +10 % pendant 10 ans.", "Plus de bouches à nourrir."], {'unique': true, 'passager': $dico([[VIE, 1.1]]), 'annees': 10, 'condition': ["vie", "<", 70]})], ["hopitaux", $creer(Carte, ["Hôpitaux de campagne", "action", 2, "Espérance de vie +7 % pendant 15 ans.", "Plus de bouches à nourrir."], {'passager': $dico([[VIE, 1.07]]), 'annees': 15})], ["pont", $creer(Carte, ["Pont aérien alimentaire", "action", 1, "Nourriture +10 % pendant 5 ans.", "Ne règle rien ensuite."], {'passager': $dico([[PERTES, 0.05]]), 'condition': ["nourriture", "<", 450]})], ["ecole", $creer(Carte, ["École obligatoire", "action", 2, "Services +14 %.", "Industrie -3 % : des bras en moins."], {'stocks': $dico([["services", 1.14], ["industrie", 0.97]])})], ["planning", $creer(Carte, ["Planning familial", "programme", 2, "Familles : +1 niveau.", ""], {'poids': 7, 'levier': "famille", 'condition': ["population", ">", 4]})], ["filles", $creer(Carte, ["École des filles", "programme", 3, "Familles : +1 niveau. Services +6 %.", "Chère."], {'poids': 6, 'levier': "famille", 'stocks': $dico([["services", 1.06]])})], ["enfant", $creer(Carte, ["Enfant unique", "programme", 1, "Familles : +1 niveau.", "Politique brutale : deux Colères sociales."], {'des': 1980, 'levier': "famille", 'crises': ["colere", "colere"], 'condition': ["population", ">", 5.5]})], ["marshall", $creer(Carte, ["Traité de libre-échange", "investissement", 3, "Industrie +6 %. +2 soutien à chaque tour.", "", "croissance"], {'unique': true, 'poids': 5, 'revenu': 2, 'stocks': $dico([["industrie", 1.06]])})], ["secu", $creer(Carte, ["Sécurité sociale", "investissement", 3, "+2 soutien à chaque tour.", "Services -3 %."], {'des': 1975, 'unique': true, 'poids': 5, 'revenu': 2, 'stocks': $dico([["services", 0.97]])})], ["parcs", $creer(Carte, ["Parcs nationaux", "investissement", 2, "Tourisme : +2 soutien à chaque tour.", "Terres vierges gelées : -5 %.", "ecologie"], {'unique': true, 'poids': 5, 'revenu': 2, 'stocks': $dico([["vierges", 0.95]])})], ["fonds", $creer(Carte, ["Fonds souverain", "investissement", 5, "+3 soutien à chaque tour.", "Très cher."], {'des': 1985, 'unique': true, 'poids': 4, 'revenu': 3})], ["agence", $creer(Carte, ["Agence spatiale", "installation", 3, "Action : 1 soutien, piochez 2 cartes.", ""], {'unique': true, 'poids': 5, 'usage': [1, "Piochez 2 cartes.", "pioche", "piocher 2 cartes"]})], ["bourse", $creer(Carte, ["Bourse du carbone", "installation", 3, "Action : 2 soutien, pollution -10 %.", "", "ecologie"], {'des': 1995, 'unique': true, 'poids': 5, 'usage': [2, "Pollution -10 %.", "pollution", "pollution -10 %"]})], ["silos", $creer(Carte, ["Silos d'État", "installation", 2, "Action : 1 soutien, nourriture +6 % pendant 5 ans.", ""], {'unique': true, 'poids': 5, 'usage': [1, "Nourriture +6 % pendant 5 ans.", "silos", "nourriture +6 %, 5 ans"]})], ["cellule", $creer(Carte, ["Cellule de crise", "installation", 2, "Action : 1 soutien, détruit une crise de votre main.", ""], {'des': 1975, 'unique': true, 'poids': 5, 'usage': [1, "Détruit une crise de votre main.", "crise", "détruire une crise"]})], ["mines", $creer(Carte, ["Compagnie minière", "installation", 3, "Action : +2 soutien, ressources -1 %.", "", "croissance"], {'unique': true, 'poids': 5, 'usage': [0, "+2 soutien, ressources -1 %.", "mines", "+2 soutien, ressources -1 %"]})], ["discours", $creer(Carte, ["Discours radio", "politique", 0, "+2 soutien."], {'poids': 0, 'soutien': 2})], ["rome", $creer(Carte, ["Rapport du Club de Rome", "politique", 1, "Piochez 3 cartes."], {'poids': 0, 'pioche': 3})], ["rio", $creer(Carte, ["Sommet de la Terre", "politique", 1, "Ce tour, les deux camps sont permis. Piochez 2 cartes."], {'des': 1990, 'poids': 6, 'pioche': 2})], ["union", $creer(Carte, ["Union nationale", "politique", 1, "+4 soutien.", "Tour suivant : une Colère sociale."], {'soutien': 4, 'crises': ["colere"]})], ["jeux", $creer(Carte, ["Jeux olympiques", "politique", 2, "+3 soutien. Piochez 2 cartes.", "Ressources -1 %."], {'soutien': 3, 'pioche': 2, 'stocks': $dico([["ressources", 0.99]])})], ["internet", $creer(Carte, ["Internet", "action", 2, "Services +8 %. Piochez 2 cartes.", "Une seule fois."], {'des': 1990, 'unique': true, 'poids': 6, 'pioche': 2, 'stocks': $dico([["services", 1.08]])})], ["dette", $creer(Carte, ["Dette publique", "politique", 0, "+6 soutien.", "-1 soutien à tous les tours suivants."], {'unique': true, 'soutien': 6, 'revenu': (-1)})], ["reforme", $creer(Carte, ["Impôt mondial", "politique", 4, "+2 soutien à tous les tours suivants.", ""], {'unique': true, 'poids': 4, 'revenu': 2})], ["enquete", $creer(Carte, ["Commission d'enquête", "politique", 0, "Détruit la pire crise de votre main. Piochez 1 carte."], {'poids': 6})], ["verite", $creer(Carte, ["Vérité et réconciliation", "politique", 1, "Détruit toutes les crises de votre défausse."], {'des': 1995})], ["smog", $creer(Carte, ["Smog", "crise", 1, "Payer la détruit.", "En main en fin de tour : espérance de vie -4 % pendant 5 ans."], {'poids': 0})], ["penurie", $creer(Carte, ["Pénurie", "crise", 2, "Payer la détruit.", "En main en fin de tour : services -6 %."], {'poids': 0})], ["faim", $creer(Carte, ["Émeutes de la faim", "crise", 2, "Payer la détruit.", "En main en fin de tour : -2 soutien."], {'poids': 0})], ["colere", $creer(Carte, ["Colère sociale", "crise", 1, "Payer la détruit.", "En main en fin de tour : une carte de moins au tour suivant."], {'poids': 0})], ["chomage", $creer(Carte, ["Chômage", "crise", 2, "Payer la détruit.", "En main en fin de tour : -2 soutien."], {'poids': 0})], ["accident", $creer(Carte, ["Accident nucléaire", "crise", 3, "Payer la détruit.", "En main en fin de tour : pollution +15 %, -1 soutien."], {'poids': 0})], ["maree", $creer(Carte, ["Marée noire", "crise", 2, "Payer la détruit.", "En main en fin de tour : nourriture -6 % pendant 5 ans."], {'poids': 0})]]);
let CRISES;
CRISES = $dico([["smog", [0, "pollution six fois celle de 1970"]], ["penurie", [0, "ressources sous 50 % et extraction trop rapide"]], ["faim", [2, "moins de 300 kg de nourriture par habitant"]], ["colere", [0, "le bien-être recule"]], ["chomage", [2, "trois tours sans carte Croissance, relance forcée"]], ["accident", [1, "un réacteur a fondu"]], ["maree", [0, "une plateforme a explosé"]]]);
let DEGATS;
DEGATS = $dico([["smog", ["espérance de vie -4 %", $dico([]), $dico([[VIE, 0.96]])]], ["penurie", ["services -6 %", $dico([["services", 0.94]]), $dico([])]], ["colere", ["une carte de moins au tour suivant", $dico([]), $dico([])]], ["accident", ["pollution +15 %", $dico([["pollution", 1.15]]), $dico([])]], ["maree", ["nourriture -6 %", $dico([]), $dico([[PERTES, 1.54]])]]]);
let REPIT;
REPIT = 3;
let PAQUET;
PAQUET = ["discours", "rome", "charbon", "autoroutes", "barrage", "pont", "ecole", "planning", "filtres", "consigne"];
let RENFORTS;
RENFORTS = $dico([[2000, ["ozone", "verte", "internet"]], [2025, ["ozone", "taxe", "reparation", "agroforesterie", "quatre", "solaire", "rio"]]]);
let PERTE_BIEN_ETRE;
PERTE_BIEN_ETRE = 0.02;
let SEUIL_SMOG;
SEUIL_SMOG = 6;
let EXTRACTION;
EXTRACTION = 0.02;
const texte_condition = $fonction(function (condition) {
  let nom, sens, seuil, unite;
  const $v3 = $deplier(condition, 3);
  nom = $v3[0];
  sens = $v3[1];
  seuil = $v3[2];
  unite = $get($get(GRANDEURS, nom), 2);
  seuil = $m(("" + $format(seuil, ("" + "g"))), 'replace', [".", ","], null);
  return ("" + $format($get(NOMS_GRANDEURS, nom), "") + " " + $format(($egal(sens, ">") ? ">" : "<"), "") + " " + $format(seuil, "") + $format(unite, ""));
  return null;
}, ['condition']);
const suites = $fonction(function (cle) {
  let c, vues;
  c = $get(CARTES, cle);
  vues = $dico((() => { const $r4 = []; for (const $x5 of $iter($attr(c, 'durable'))) { let x; x = $x5; if ($dans(x, VUES_PARAMETRES)) { $r4.push([$get(VUES_PARAMETRES, x), "peu à peu"]); } } return $r4; })());
  vues = $union(vues, $dico((() => { const $r6 = []; for (const $x7 of $iter(["sobre", "propre"])) { let s; s = $x7; if ($dans(s, $attr(c, 'stocks'))) { $r6.push([$get(VUES, s), "peu à peu"]); } } return $r6; })()));
  if (($vrai($attr(c, 'usage')) && $dans($get($attr(c, 'usage'), 2), VUES_ACTIONS))) {
    $set(vues, $get(VUES_ACTIONS, $get($attr(c, 'usage'), 2)), "à l'usage");
  }
  return vues;
  return null;
}, ['cle']);
const releve = $fonction(function (monde) {
  return $dico((() => { const $r8 = []; for (const $x9 of $iter(["human_welfare_index", "fraction_of_resources_remaining"])) { let v; v = $x9; $r8.push([v, $get(monde, v)]); } return $r8; })());
  return null;
}, ['monde']);
const crises_du_monde = $fonction(function (monde, avant) {
  let reste;
  reste = $get(monde, "fraction_of_resources_remaining");
  return (() => { const $r10 = []; for (const $x11 of $iter([["smog", ($get(monde, "persistent_pollution_index") > SEUIL_SMOG)], ["penurie", $et((reste < 0.5), () => ($moins($get(avant, "fraction_of_resources_remaining"), reste) > EXTRACTION))], ["faim", ($get(monde, "food_per_capita") < 300)], ["colere", ($get(monde, "human_welfare_index") < $moins($get(avant, "human_welfare_index"), PERTE_BIEN_ETRE))]])) { let c, vrai; const $v12 = $deplier($x11, 2); c = $v12[0]; vrai = $v12[1]; if ($vrai(vrai)) { $r10.push(c); } } return $r10; })();
  return null;
}, ['monde', 'avant']);
const espacer = $fonction(function (crises, dernieres, tour) {
  let venues;
  venues = (() => { const $r13 = []; for (const $x14 of $iter(crises)) { let c; c = $x14; if (($moins(tour, $m(dernieres, 'get', [c, (-REPIT)], null)) >= REPIT)) { $r13.push(c); } } return $r13; })();
  $m(dernieres, 'update', [$dico((() => { const $r15 = []; for (const $x16 of $iter(venues)) { let c; c = $x16; $r15.push([c, tour]); } return $r15; })())], null);
  return venues;
  return null;
}, ['crises', 'dernieres', 'tour']);
const relance = $fonction(function (attente) {
  let maxi, pas;
  const $v17 = $deplier(RELANCE, 2);
  pas = $v17[0];
  maxi = $v17[1];
  return $py.min(maxi, $mul(pas, $py.max(0, $add($moins(attente, PATIENCE), 1))));
  return null;
}, ['attente']);
const relancer = $fonction(function (monde, part, salissure = 1) {
  let groupe, hausse, s;
  for (const $x18 of $iter([["industrie", part], ["pollution", $mul(salissure, part)]])) {
    const $v19 = $deplier($x18, 2);
    groupe = $v19[0];
    hausse = $v19[1];
    for (const $x20 of $iter($get(STOCKS, groupe))) {
      s = $x20;
      $py.setattr($attr(monde, 'e'), s, $mul($py.getattr($attr(monde, 'e'), s), $add(1, hausse)));
    }
  }
  monde.regler();
  return null;
}, ['monde', 'part', 'salissure']);
const multiplier = $fonction(function (monde, facteurs, inverse = false) {
  monde.regler($dico((() => { const $r21 = []; for (const $x22 of $iter($m(facteurs, 'items', [], null))) { let f, nom; const $v23 = $deplier($x22, 2); nom = $v23[0]; f = $v23[1]; $r21.push([nom, $mul($py.getattr($attr(monde, 'p'), nom), ($vrai(inverse) ? (1 / f) : f))]); } return $r21; })()));
  return null;
}, ['monde', 'facteurs', 'inverse']);
const plafonner = $fonction(function (monde, niveau) {
  if (($vrai(niveau) && ($attr($attr(monde, 'p'), 'industrial_equilibrium_time') > $attr(monde, 't')) && ($get(monde, "industrial_output_per_capita") >= $get(CIBLES, niveau)))) {
    monde.regler($dico([["industrial_equilibrium_time", $attr(monde, 't')]]));
  }
  return null;
}, ['monde', 'niveau']);
class PartieCartes extends Partie {
  __init__(debut = 1970, ressources = 2000000000000.0, graine = null) {
    const self = this;
    $appel(super.__init__, this, [debut, ressources], {'libre': true});
    self.alea = random.Random(graine);
    self.jouees = [];
    const $v24 = $deplier([[], [], $add(PAQUET, $m(RENFORTS, 'get', [debut, []], null))], 3);
    self.pioche = $v24[0];
    self.main = $v24[1];
    self.defausse = $v24[2];
    self.en_jeu = $dico((() => { const $r25 = []; for (const $x26 of $iter($attr(self, 'niveaux'))) { let cle; cle = $x26; $r25.push([cle, []]); } return $r25; })());
    self.possedees = $py.set($attr(self, 'defausse'));
    const $v27 = $deplier([$m(URGENCE, 'get', [debut, 0], null), 0, []], 3);
    self.reformes = $v27[0];
    self.tour = $v27[1];
    self.risques = $v27[2];
    self.attente = 0;
    self.dernieres = $dico([]);
    const $v28 = $deplier([0, 0, 0], 3);
    self.greves = $v28[0];
    self.relances = $v28[1];
    self.subies = $v28[2];
    self.passagers = [];
    const $v29 = $deplier([[], $py.set()], 2);
    self.installees = $v29[0];
    self.servies = $v29[1];
    const $v30 = $deplier([$py.set(), false, false], 3);
    self.atteints = $v30[0];
    self.vendu = $v30[1];
    self.etat_fait = $v30[2];
    const $v31 = $deplier([[], [], null], 3);
    self.offres = $v31[0];
    self.nouvelles_crises = $v31[1];
    self._prevision = $v31[2];
    self.soutien = $m(DEPART, 'get', [debut, 0], null);
    self.tours = $quotient($moins(FIN, debut), 5);
    self._debut_tour();
    return null;
  }
  get revenu() {
    const self = this;
    let faim;
    faim = ((self.valeur("food_per_capita") < 230) ? 2 : 0);
    return $py.max(1, $add($moins($py.round($mul(9, self.valeur("human_welfare_index"))), faim), $attr(self, 'reformes')));
    return null;
  }
  get salissure() {
    const self = this;
    return ($vrai($attr(self, 'expert')) ? 2 : 1);
    return null;
  }
  get entretien() {
    const self = this;
    return $py.sum((() => { const $r32 = []; for (const $x33 of $iter($m($attr(self, 'niveaux'), 'items', [], null))) { let c, n; const $v34 = $deplier($x33, 2); c = $v34[0]; n = $v34[1]; $r32.push($get($get(ENTRETIEN, c), n)); } return $r32; })());
    return null;
  }
  _debut_tour() {
    const self = this;
    let cle;
    self.tour = $iadd($attr(self, 'tour'), 1);
    const $v35 = $deplier(["main", "", false], 3);
    self.phase = $v35[0];
    self.camp = $v35[1];
    self.concorde = $v35[2];
    self.joues = $py.set();
    const $v36 = $deplier([$py.set(), false, false], 3);
    self.servies = $v36[0];
    self.vendu = $v36[1];
    self.etat_fait = $v36[2];
    self.soutien = $moins($add($py.min(RESERVE_MAX, $attr(self, 'soutien')), $attr(self, 'revenu')), $attr(self, 'entretien'));
    while ((($attr(self, 'soutien') < 0) && $vrai($py.any($m($attr(self, 'niveaux'), 'values', [], null))))) {
      cle = self._plus_cher();
      self.soutien = $iadd($attr(self, 'soutien'), $moins($get($get(ENTRETIEN, cle), $get($attr(self, 'niveaux'), cle)), $get($get(ENTRETIEN, cle), $moins($get($attr(self, 'niveaux'), cle), 1))));
      self._abandonner(cle);
      self._ajouter_crise("colere");
      self._dire("grave", "Plus de soutien : un programme recule.");
    }
    self.soutien = $py.max(0, $attr(self, 'soutien'));
    self.avant = releve($attr(self, 'monde'));
    self.piocher($moins(MAIN, $py.min(2, $attr(self, 'greves'))));
    self.greves = 0;
    self._prevision = null;
    return null;
  }
  _plus_cher() {
    const self = this;
    let actifs;
    actifs = (() => { const $r37 = []; for (const $x38 of $iter($m($attr(self, 'niveaux'), 'items', [], null))) { let c, n; const $v39 = $deplier($x38, 2); c = $v39[0]; n = $v39[1]; if ($vrai(n)) { $r37.push(c); } } return $r37; })();
    return $py.max(actifs, new $Cles({'key': $fonction((c) => $moins($get($get(ENTRETIEN, c), $get($attr(self, 'niveaux'), c)), $get($get(ENTRETIEN, c), $moins($get($attr(self, 'niveaux'), c), 1))), ['c'])}));
    return null;
  }
  piocher(n) {
    const self = this;
    let _;
    for (const $x40 of $iter($py.range(n))) {
      _ = $x40;
      if (($py.len($attr(self, 'main')) >= MAIN_MAX)) {
        return null;
      }
      if (!$vrai($attr(self, 'pioche'))) {
        const $v41 = $deplier([$attr(self, 'defausse'), []], 2);
        self.pioche = $v41[0];
        self.defausse = $v41[1];
        $attr(self, 'alea').shuffle($attr(self, 'pioche'));
      }
      if (!$vrai($attr(self, 'pioche'))) {
        return null;
      }
      $m($attr(self, 'main'), 'append', [$m($attr(self, 'pioche'), 'pop', [], null)], null);
    }
    return null;
  }
  _fixer(cle, n) {
    const self = this;
    super._fixer(cle, n);
    if ($egal(cle, "industrie")) {
      $attr(self, 'monde').regler($dico([["industrial_equilibrium_time", JAMAIS]]));
      plafonner($attr(self, 'monde'), n);
    }
    return null;
  }
  grandeur(nom) {
    const self = this;
    let _, facteur, var$;
    const $v42 = $deplier($get(GRANDEURS, nom), 3);
    var$ = $v42[0];
    facteur = $v42[1];
    _ = $v42[2];
    return (self.valeur(var$) / facteur);
    return null;
  }
  remplie(condition) {
    const self = this;
    let nom, sens, seuil, v;
    if (!$vrai(condition)) {
      return true;
    }
    const $v43 = $deplier(condition, 3);
    nom = $v43[0];
    sens = $v43[1];
    seuil = $v43[2];
    v = self.grandeur(nom);
    return ($egal(sens, ">") ? (v > seuil) : (v < seuil));
    return null;
  }
  refus(i) {
    const self = this;
    let c, cle;
    cle = $get($attr(self, 'main'), i);
    c = $get(CARTES, cle);
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours"))) {
      return "Attendez votre tour.";
    }
    if (($vrai($attr(c, 'camp')) && $vrai($attr(self, 'camp')) && !$egal($attr(c, 'camp'), $attr(self, 'camp')) && !$vrai($attr(self, 'concorde')))) {
      return ("" + "Ce tour est au camp " + $format($get(CAMPS, $attr(self, 'camp')), "") + " : un seul camp par tour.");
    }
    if (($attr(c, 'cout') > $attr(self, 'soutien'))) {
      return "Pas assez de soutien.";
    }
    if (!$vrai(self.remplie($attr(c, 'condition')))) {
      return ("" + "Condition non remplie : " + $format(texte_condition($attr(c, 'condition')), "") + ".");
    }
    if (($vrai($attr(c, 'levier')) && ($add($get($attr(self, 'niveaux'), $attr(c, 'levier')), 1) >= $py.len($get(ENTRETIEN, $attr(c, 'levier')))))) {
      return "Déjà au niveau maximal.";
    }
    if (($egal(cle, "enquete") && !$vrai($py.any((() => { const $r46 = []; for (const $x47 of $iter($attr(self, 'main'))) { let x; x = $x47; $r46.push($dans(x, CRISES)); } return $r46; })())))) {
      return "Aucune crise en main.";
    }
    if (($egal(cle, "verite") && !$vrai($py.any((() => { const $r50 = []; for (const $x51 of $iter($attr(self, 'defausse'))) { let x; x = $x51; $r50.push($dans(x, CRISES)); } return $r50; })())))) {
      return "Aucune crise dans la défausse.";
    }
    return "";
    return null;
  }
  jouer(i) {
    const self = this;
    let c, cle, e, facteur, groupe, s, x;
    if ($vrai(self.refus(i))) {
      return false;
    }
    cle = $m($attr(self, 'main'), 'pop', [i], null);
    c = $get(CARTES, cle);
    self.soutien = $iadd($attr(self, 'soutien'), $moins($attr(c, 'soutien'), $attr(c, 'cout')));
    self.reformes = $iadd($attr(self, 'reformes'), $attr(c, 'revenu'));
    self.camp = $ou($attr(self, 'camp'), () => $attr(c, 'camp'));
    if ($vrai($attr(c, 'camp'))) {
      $m($attr(self, 'joues'), 'add', [$attr(c, 'camp')], null);
    }
    if ($vrai($attr(c, 'levier'))) {
      $m($get($attr(self, 'en_jeu'), $attr(c, 'levier')), 'append', [cle], null);
      self._fixer($attr(c, 'levier'), $py.len($get($attr(self, 'en_jeu'), $attr(c, 'levier'))));
    } else if ($vrai($attr(c, 'usage'))) {
      $m($attr(self, 'installees'), 'append', [cle], null);
    } else if ((!$dans(cle, CRISES) && !$vrai($attr(c, 'unique')))) {
      $m($attr(self, 'jouees'), 'append', [cle], null);
    }
    self._dire("decision", (!$dans(cle, CRISES) ? ("" + $format($attr(c, 'nom'), "") + ".") : ("" + $format($attr(c, 'nom'), "") + " : crise réglée.")));
    e = $attr($attr(self, 'monde'), 'e');
    for (const $x52 of $iter($m($attr(c, 'stocks'), 'items', [], null))) {
      const $v53 = $deplier($x52, 2);
      groupe = $v53[0];
      facteur = $v53[1];
      for (const $x54 of $iter($get(STOCKS, groupe))) {
        s = $x54;
        $py.setattr(e, s, $mul($py.getattr(e, s), facteur));
      }
    }
    if ($vrai($attr(c, 'durable'))) {
      multiplier($attr(self, 'monde'), $attr(c, 'durable'));
    }
    if ($vrai($attr(c, 'passager'))) {
      multiplier($attr(self, 'monde'), $attr(c, 'passager'));
      $m($attr(self, 'passagers'), 'append', [[$add($attr(self, 'annee'), $attr(c, 'annees')), $attr(c, 'passager')]], null);
    }
    if ($vrai($attr(c, 'risque'))) {
      $m($attr(self, 'risques'), 'append', [$attr(c, 'risque')], null);
    }
    for (const $x55 of $iter($attr(c, 'crises'))) {
      x = $x55;
      self._ajouter_crise(x);
    }
    if ($egal(cle, "rio")) {
      self.concorde = true;
    } else if ($egal(cle, "enquete")) {
      $m($attr(self, 'main'), 'remove', [$py.max((() => { const $r56 = []; for (const $x57 of $iter($attr(self, 'main'))) { let x; x = $x57; if ($dans(x, CRISES)) { $r56.push(x); } } return $r56; })(), new $Cles({'key': $fonction((x) => [$get($get(CRISES, x), 0), $attr($get(CARTES, x), 'cout')], ['x'])}))], null);
      self.piocher(1);
    } else if ($egal(cle, "verite")) {
      self.defausse = (() => { const $r58 = []; for (const $x59 of $iter($attr(self, 'defausse'))) { let x; x = $x59; if (!$dans(x, CRISES)) { $r58.push(x); } } return $r58; })();
    }
    self.piocher($attr(c, 'pioche'));
    self._actualiser();
    return true;
    return null;
  }
  essayer(cle) {
    const self = this;
    let c, copie;
    const $v60 = $deplier([$get(CARTES, cle), copy.deepcopy(self)], 2);
    c = $v60[0];
    copie = $v60[1];
    if ($dans(cle, $attr(self, 'installees'))) {
      return ($vrai(copie.activer(cle)) ? copie : null);
    }
    if ((($vrai($attr(c, 'levier')) && ($add($get($attr(self, 'niveaux'), $attr(c, 'levier')), 1) >= $py.len($get(ENTRETIEN, $attr(c, 'levier'))))) || ($egal(cle, "enquete") && !$vrai($py.any((() => { const $r63 = []; for (const $x64 of $iter($attr(self, 'main'))) { let x; x = $x64; $r63.push($dans(x, CRISES)); } return $r63; })()))) || ($egal(cle, "verite") && !$vrai($py.any((() => { const $r67 = []; for (const $x68 of $iter($attr(self, 'defausse'))) { let x; x = $x68; $r67.push($dans(x, CRISES)); } return $r67; })()))))) {
      return null;
    }
    copie.refus = $fonction((_i) => "", ['_i']);
    copie.main = $add([cle], (() => { const $r69 = []; for (const $x70 of $iter($attr(self, 'main'))) { let x; x = $x70; if ($dans(x, CRISES)) { $r69.push(x); } } return $r69; })());
    copie.jouer(0);
    return copie;
    return null;
  }
  refus_activer(cle) {
    const self = this;
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours"))) {
      return "Attendez votre tour.";
    }
    if ($dans(cle, $attr(self, 'servies'))) {
      return "Déjà utilisée ce tour.";
    }
    if (($get($attr($get(CARTES, cle), 'usage'), 0) > $attr(self, 'soutien'))) {
      return "Pas assez de soutien.";
    }
    if (($egal($get($attr($get(CARTES, cle), 'usage'), 2), "crise") && !$vrai($py.any((() => { const $r73 = []; for (const $x74 of $iter($attr(self, 'main'))) { let x; x = $x74; $r73.push($dans(x, CRISES)); } return $r73; })())))) {
      return "Aucune crise en main.";
    }
    return "";
    return null;
  }
  activer(cle) {
    const self = this;
    let _, cout, e, effet, s, texte;
    if ((!$dans(cle, $attr(self, 'installees')) || $vrai(self.refus_activer(cle)))) {
      return false;
    }
    const $v75 = $deplier($attr($get(CARTES, cle), 'usage'), 4);
    cout = $v75[0];
    texte = $v75[1];
    effet = $v75[2];
    _ = $v75[3];
    self.soutien = $moins($attr(self, 'soutien'), cout);
    $m($attr(self, 'servies'), 'add', [cle], null);
    e = $attr($attr(self, 'monde'), 'e');
    if ($egal(effet, "pioche")) {
      self.piocher(2);
    } else if ($egal(effet, "pollution")) {
      for (const $x76 of $iter($get(STOCKS, "pollution"))) {
        s = $x76;
        $py.setattr(e, s, $mul($py.getattr(e, s), 0.9));
      }
    } else if ($egal(effet, "silos")) {
      multiplier($attr(self, 'monde'), $dico([[PERTES, 0.46]]));
      $m($attr(self, 'passagers'), 'append', [[$add($attr(self, 'annee'), 5), $dico([[PERTES, 0.46]])]], null);
    } else if ($egal(effet, "crise")) {
      $m($attr(self, 'main'), 'remove', [$py.max((() => { const $r77 = []; for (const $x78 of $iter($attr(self, 'main'))) { let x; x = $x78; if ($dans(x, CRISES)) { $r77.push(x); } } return $r77; })(), new $Cles({'key': $fonction((x) => [$get($get(CRISES, x), 0), $attr($get(CARTES, x), 'cout')], ['x'])}))], null);
    } else if ($egal(effet, "mines")) {
      self.soutien = $iadd($attr(self, 'soutien'), 2);
      for (const $x79 of $iter($get(STOCKS, "ressources"))) {
        s = $x79;
        $py.setattr(e, s, $mul($py.getattr(e, s), 0.99));
      }
    }
    self._dire("decision", ("" + $format($attr($get(CARTES, cle), 'nom'), "") + " : " + $format($m($get(texte, 0), 'lower', [], null), "") + $format($tranche(texte, 1, null, null), "")));
    self._actualiser();
    return true;
    return null;
  }
  refus_etat(levier) {
    const self = this;
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours"))) {
      return "Attendez votre tour.";
    }
    if ($vrai($attr(self, 'etat_fait'))) {
      return "Un seul programme d'État par tour.";
    }
    if ((PROGRAMME_ETAT > $attr(self, 'soutien'))) {
      return ("" + "Il faut " + $format(PROGRAMME_ETAT, "") + " de soutien.");
    }
    if (($add($get($attr(self, 'niveaux'), levier), 1) >= $py.len($get(ENTRETIEN, levier)))) {
      return "Déjà au niveau maximal.";
    }
    return "";
    return null;
  }
  programme_etat(levier) {
    const self = this;
    if ($vrai(self.refus_etat(levier))) {
      return false;
    }
    self.soutien = $moins($attr(self, 'soutien'), PROGRAMME_ETAT);
    self.etat_fait = true;
    $m($get($attr(self, 'en_jeu'), levier), 'append', ["etat"], null);
    self._fixer(levier, $py.len($get($attr(self, 'en_jeu'), levier)));
    self._dire("decision", "Programme d'État.");
    self._actualiser();
    return true;
    return null;
  }
  refus_conseil() {
    const self = this;
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours"))) {
      return "Attendez votre tour.";
    }
    if ((CONSEIL > $attr(self, 'soutien'))) {
      return ("" + "Il faut " + $format(CONSEIL, "") + " de soutien.");
    }
    if ((($py.len($attr(self, 'main')) >= MAIN_MAX) || !($vrai($attr(self, 'pioche')) || $vrai($attr(self, 'defausse'))))) {
      return "Plus rien à piocher.";
    }
    return "";
    return null;
  }
  conseil() {
    const self = this;
    if ($vrai(self.refus_conseil())) {
      return false;
    }
    self.soutien = $moins($attr(self, 'soutien'), CONSEIL);
    self.piocher(1);
    return true;
    return null;
  }
  refus_vendre(i) {
    const self = this;
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours"))) {
      return "Attendez votre tour.";
    }
    if ($vrai($attr(self, 'vendu'))) {
      return "Une seule carte retirée par tour.";
    }
    if ($dans($get($attr(self, 'main'), i), CRISES)) {
      return "Une crise ne se retire pas : il faut la payer.";
    }
    if (($py.len($attr(self, 'toutes')) <= DECK_MIN)) {
      return ("" + "Votre deck doit garder au moins " + $format(DECK_MIN, "") + " cartes.");
    }
    return "";
    return null;
  }
  vendre(i) {
    const self = this;
    let cle;
    if ($vrai(self.refus_vendre(i))) {
      return false;
    }
    cle = $m($attr(self, 'main'), 'pop', [i], null);
    self.soutien = $iadd($attr(self, 'soutien'), 1);
    self.vendu = true;
    self._dire("info", ("" + $format($attr($get(CARTES, cle), 'nom'), "") + " retirée du deck pour de bon : +1 soutien."));
    return true;
    return null;
  }
  _actualiser() {
    const self = this;
    let serie, v;
    $attr(self, 'monde').regler();
    for (const $x80 of $iter($m($attr(self, 'historique'), 'items', [], null))) {
      const $v81 = $deplier($x80, 2);
      v = $v81[0];
      serie = $v81[1];
      $set(serie, (-1), $get($attr(self, 'monde'), v));
    }
    self._prevision = null;
    return null;
  }
  _abandonner(levier) {
    const self = this;
    let cle;
    cle = $m($get($attr(self, 'en_jeu'), levier), 'pop', [], null);
    self._fixer(levier, $py.len($get($attr(self, 'en_jeu'), levier)));
    if ($egal(cle, "etat")) {
      return null;
    }
    if ($vrai($attr($get(CARTES, cle), 'durable'))) {
      $appel(multiplier, null, [$attr(self, 'monde'), $attr($get(CARTES, cle), 'durable')], {'inverse': true});
    }
    $m($attr(self, 'defausse'), 'append', [cle], null);
    return null;
  }
  abandonner(levier) {
    const self = this;
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours") || !$vrai($get($attr(self, 'niveaux'), levier)))) {
      return false;
    }
    self._abandonner(levier);
    self._actualiser();
    return true;
    return null;
  }
  get toutes() {
    const self = this;
    return $add($add($add($attr(self, 'pioche'), $attr(self, 'main')), $attr(self, 'defausse')), $attr(self, 'jouees'));
    return null;
  }
  _ajouter_crise(cle) {
    const self = this;
    if (($m($attr(self, 'toutes'), 'count', [cle], null) >= CRISES_MAX)) {
      return false;
    }
    $m($attr(self, 'defausse'), 'append', [cle], null);
    return true;
    return null;
  }
  finir_tour() {
    const self = this;
    let part, perte;
    if ((!$egal($attr(self, 'phase'), "main") || !$egal($attr(self, 'etat'), "en cours"))) {
      return null;
    }
    self.attente = ($dans("croissance", $attr(self, 'joues')) ? 0 : $add($attr(self, 'attente'), 1));
    part = relance($attr(self, 'attente'));
    if ($vrai(part)) {
      self.relances = $iadd($attr(self, 'relances'), 1);
      relancer($attr(self, 'monde'), part, $attr(self, 'salissure'));
      self._actualiser();
      self._dire("grave", ("" + "Relance forcée par les électeurs : industrie +" + $format($mul(100, part), ("" + ".0f")) + " %, pollution +" + $format($mul($mul(100, part), $attr(self, 'salissure')), ("" + ".0f")) + " %."));
    }
    self._subir((() => { const $r82 = []; for (const $x83 of $iter($attr(self, 'main'))) { let x; x = $x83; if ($dans(x, CRISES)) { $r82.push(x); } } return $r82; })());
    perte = $py.sum((() => { const $r84 = []; for (const $x85 of $iter($attr(self, 'main'))) { let x; x = $x85; if ($dans(x, CRISES)) { $r84.push($get($get(CRISES, x), 0)); } } return $r84; })());
    if ($vrai(perte)) {
      if (((perte > $attr(self, 'soutien')) && $vrai($py.any($m($attr(self, 'niveaux'), 'values', [], null))))) {
        self._abandonner(self._plus_cher());
        self._dire("grave", "Gouvernement renversé : un programme recule.");
      }
      self.soutien = $py.max(0, $moins($attr(self, 'soutien'), perte));
    }
    self.defausse = $iadd($attr(self, 'defausse'), $add($attr(self, 'main'), $attr(self, 'jouees')));
    const $v86 = $deplier([[], [], "monde", 0], 4);
    self.main = $v86[0];
    self.jouees = $v86[1];
    self.phase = $v86[2];
    self.pas = $v86[3];
    return null;
  }
  _subir(crises) {
    const self = this;
    let cle, f, facteurs, groupe, perte, s, stocks, texte;
    for (const $x87 of $iter(crises)) {
      cle = $x87;
      const $v88 = $deplier($m(DEGATS, 'get', [cle, ["", $dico([]), $dico([])]], null), 3);
      texte = $v88[0];
      stocks = $v88[1];
      facteurs = $v88[2];
      for (const $x89 of $iter($m(stocks, 'items', [], null))) {
        const $v90 = $deplier($x89, 2);
        groupe = $v90[0];
        f = $v90[1];
        for (const $x91 of $iter($get(STOCKS, groupe))) {
          s = $x91;
          $py.setattr($attr($attr(self, 'monde'), 'e'), s, $mul($py.getattr($attr($attr(self, 'monde'), 'e'), s), f));
        }
      }
      if ($vrai(facteurs)) {
        multiplier($attr(self, 'monde'), facteurs);
        $m($attr(self, 'passagers'), 'append', [[$add($attr(self, 'annee'), 5), facteurs]], null);
      }
      self.greves = $iadd($attr(self, 'greves'), $egal(cle, "colere"));
      perte = ($vrai($get($get(CRISES, cle), 0)) ? ("" + "-" + $format($get($get(CRISES, cle), 0), "") + " soutien") : "");
      self._dire("attention", ("" + $format($attr($get(CARTES, cle), 'nom'), "") + " : " + $format($m(", ", 'join', [(() => { const $r92 = []; for (const $x93 of $iter([texte, perte])) { let x; x = $x93; if ($vrai(x)) { $r92.push(x); } } return $r92; })()], null), "") + "."));
    }
    if ($vrai(crises)) {
      self.subies = $iadd($attr(self, 'subies'), $py.len(crises));
      self._actualiser();
    }
    return null;
  }
  avancer() {
    const self = this;
    let c, declenchees, n;
    if ((!$egal($attr(self, 'phase'), "monde") || !$egal($attr(self, 'etat'), "en cours"))) {
      return [];
    }
    n = $py.len($attr(self, 'journal'));
    super.avancer();
    plafonner($attr(self, 'monde'), $get($attr(self, 'niveaux'), "industrie"));
    self.passagers = self._expirer($attr(self, 'monde'), $attr(self, 'passagers'));
    self.pas = $iadd($attr(self, 'pas'), 1);
    if (($egal($attr(self, 'etat'), "en cours") && $egal($attr(self, 'pas'), PAS_PAR_TOUR))) {
      declenchees = $add(crises_du_monde($attr(self, 'monde'), $attr(self, 'avant')), (() => { const $r94 = []; for (const $x95 of $iter($attr(self, 'risques'))) { let c, p; const $v96 = $deplier($x95, 2); c = $v96[0]; p = $v96[1]; if (($attr(self, 'alea').random() < p)) { $r94.push(c); } } return $r94; })());
      if (($attr(self, 'attente') >= PATIENCE)) {
        $m(declenchees, 'append', ["chomage"], null);
      }
      self.nouvelles_crises = (() => { const $r97 = []; for (const $x98 of $iter(espacer(declenchees, $attr(self, 'dernieres'), $attr(self, 'tour')))) { let c; c = $x98; if ($vrai(self._ajouter_crise(c))) { $r97.push(c); } } return $r97; })();
      for (const $x99 of $iter($attr(self, 'nouvelles_crises'))) {
        c = $x99;
        self._dire("grave", ("" + "Crise : " + $format($m($attr($get(CARTES, c), 'nom'), 'lower', [], null), "") + " (" + $format($get($get(CRISES, c), 1), "") + ")."));
      }
      self._paliers();
      self.offres = self._tirer_offres();
      const $v100 = $deplier(["choix", null], 2);
      self.phase = $v100[0];
      self._prevision = $v100[1];
    }
    return $tranche($attr(self, 'journal'), n, null, null);
    return null;
  }
  _paliers() {
    const self = this;
    let bonus, des, nom, sens, seuil, titre;
    for (const $x101 of $iter(PALIERS)) {
      const $v102 = $deplier($x101, 6);
      nom = $v102[0];
      sens = $v102[1];
      seuil = $v102[2];
      des = $v102[3];
      bonus = $v102[4];
      titre = $v102[5];
      if ((!$dans(titre, $attr(self, 'atteints')) && ($attr(self, 'annee') >= des) && $vrai(self.remplie([nom, sens, seuil])))) {
        $m($attr(self, 'atteints'), 'add', [titre], null);
        self.soutien = $iadd($attr(self, 'soutien'), bonus);
        self._dire("decision", ("" + "Palier « " + $format(titre, "") + " » : +" + $format(bonus, "") + " soutien."));
      }
    }
    return null;
  }
  _expirer(monde, passagers) {
    let facteurs, fin;
    for (const $x103 of $iter(passagers)) {
      const $v104 = $deplier($x103, 2);
      fin = $v104[0];
      facteurs = $v104[1];
      if (($attr(monde, 't') >= fin)) {
        $appel(multiplier, null, [monde, facteurs], {'inverse': true});
      }
    }
    return (() => { const $r105 = []; for (const $x106 of $iter(passagers)) { let q; q = $x106; if (($attr(monde, 't') < $get(q, 0))) { $r105.push(q); } } return $r105; })();
    return null;
  }
  _utile(cle) {
    const self = this;
    let lv;
    lv = $attr($get(CARTES, cle), 'levier');
    return $ou(!$vrai(lv), () => ($add($py.sum((() => { const $r107 = []; for (const $x108 of $iter($attr(self, 'possedees'))) { let c; c = $x108; $r107.push($egal($attr($get(CARTES, c), 'levier'), lv)); } return $r107; })()), 1) < $py.len($get(ENTRETIEN, lv))));
    return null;
  }
  _tirer_offres() {
    const self = this;
    let candidats, choix, k, libres, reste;
    reste = $dico((() => { const $r109 = []; for (const $x110 of $iter($m(CARTES, 'items', [], null))) { let c, k; const $v111 = $deplier($x110, 2); k = $v111[0]; c = $v111[1]; if (($vrai($attr(c, 'poids')) && !$dans(k, $attr(self, 'possedees')) && ($attr(c, 'des') <= $attr(self, 'annee')) && $vrai(self._utile(k)))) { $r109.push([k, $attr(c, 'poids')]); } } return $r109; })());
    choix = [];
    for (const $x112 of $iter($py.range($py.min(3, $py.len(reste))))) {
      k = $x112;
      libres = (() => { const $r113 = []; for (const $x114 of $iter(reste)) { let c; c = $x114; if (!$dans(c, choix)) { $r113.push(c); } } return $r113; })();
      candidats = $ou((() => { const $r115 = []; for (const $x116 of $iter(libres)) { let c; c = $x116; if (($vrai(k) || $vrai($attr($get(CARTES, c), 'levier')))) { $r115.push(c); } } return $r115; })(), () => libres);
      choix = $iadd(choix, $attr(self, 'alea').choices(candidats, (() => { const $r117 = []; for (const $x118 of $iter(candidats)) { let c; c = $x118; $r117.push($get(reste, c)); } return $r117; })()));
    }
    $attr(self, 'alea').shuffle(choix);
    return choix;
    return null;
  }
  choisir(i = null) {
    const self = this;
    if (!$egal($attr(self, 'phase'), "choix")) {
      return null;
    }
    if ((i == null)) {
      self.soutien = $iadd($attr(self, 'soutien'), 1);
    } else {
      $m($attr(self, 'pioche'), 'append', [$get($attr(self, 'offres'), i)], null);
      $m($attr(self, 'possedees'), 'add', [$get($attr(self, 'offres'), i)], null);
    }
    self.offres = [];
    self._debut_tour();
    return null;
  }
  prevision(tours = 3) {
    const self = this;
    let _, attente, avant, dernieres, monde, passagers, sortie, tour, venues;
    if (($attr(self, '_prevision') == null)) {
      const $v119 = $deplier([copy.deepcopy($attr(self, 'monde')), $py.list($attr(self, 'passagers')), []], 3);
      monde = $v119[0];
      passagers = $v119[1];
      sortie = $v119[2];
      const $v120 = $deplier([$attr(self, 'avant'), ($dans("croissance", $attr(self, 'joues')) ? 0 : $add($attr(self, 'attente'), 1))], 2);
      avant = $v120[0];
      attente = $v120[1];
      if ($egal($attr(self, 'phase'), "choix")) {
        const $v121 = $deplier([releve(monde), $add($attr(self, 'attente'), 1)], 2);
        avant = $v121[0];
        attente = $v121[1];
      }
      const $v122 = $deplier([$py.dict($attr(self, 'dernieres')), $add($attr(self, 'tour'), $egal($attr(self, 'phase'), "choix"))], 2);
      dernieres = $v122[0];
      tour = $v122[1];
      for (const $x123 of $iter($py.range(tours))) {
        _ = $x123;
        if (($attr(monde, 't') >= FIN)) {
          break;
        }
        if ($vrai(relance(attente))) {
          relancer(monde, relance(attente), $attr(self, 'salissure'));
        }
        for (const $x124 of $iter($py.range(PAS_PAR_TOUR))) {
          _ = $x124;
          monde.avancer();
          plafonner(monde, $get($attr(self, 'niveaux'), "industrie"));
          passagers = self._expirer(monde, passagers);
        }
        venues = $add(crises_du_monde(monde, avant), $mul(["chomage"], (attente >= PATIENCE)));
        $m(sortie, 'append', [[$py.int($attr(monde, 't')), espacer(venues, dernieres, tour)]], null);
        tour = $iadd(tour, 1);
        attente = $iadd(attente, 1);
        avant = releve(monde);
      }
      self._prevision = sortie;
    }
    return $attr(self, '_prevision');
    return null;
  }
  _cause(pic) {
    const self = this;
    let h, nom, poids, serie;
    h = $attr(self, 'historique');
    poids = $dico([]);
    for (const $x125 of $iter(["food", "health_services", "persistent_pollution", "crowding"])) {
      nom = $x125;
      serie = $get(h, ("" + "lifetime_multiplier_from_" + $format(nom, "")));
      $set(poids, nom, ($py.sum((() => { const $r126 = []; for (const $x127 of $iter($tranche(serie, pic, null, null))) { let v; v = $x127; $r126.push(math.log(($py.max(v, 1e-06) / $get(serie, pic)))); } return $r126; })()) / $moins($py.len(serie), pic)));
    }
    nom = $py.min(poids, new $Cles({'key': $attr(poids, 'get')}));
    return (($get(poids, nom) < (-0.02)) ? nom : "naissances");
    return null;
  }
  recit() {
    const self = this;
    let an, baisse, bien, dates, faible, h, haut, i, levier, lignes, lv, origine, pese, pic, sale, sommet, texte, vide;
    h = $attr(self, 'historique');
    i = $py.next((() => { const $r128 = []; for (const $x129 of $iter($py.enumerate($attr(self, 'annees')))) { let k, t; const $v130 = $deplier($x129, 2); k = $v130[0]; t = $v130[1]; if ((t >= $attr(self, 'debut'))) { $r128.push(k); } } return $r128; })());
    an = $fonction((k) => $py.int($get($attr(self, 'annees'), k)), ['k']);
    const $v131 = $deplier([(self.valeur("persistent_pollution_index") > 10), (self.valeur("fraction_of_resources_remaining") < 0.3)], 2);
    sale = $v131[0];
    vide = $v131[1];
    origine = (($vrai(sale) && $vrai(vide)) ? "la pollution a empoisonné les terres et les ressources manquaient pour les engrais et les machines" : ($vrai(sale) ? "la pollution a empoisonné les terres" : ($vrai(vide) ? "l'industrie, à court de ressources, ne fournissait plus assez d'engrais ni de machines" : "les terres ne suffisaient plus")));
    levier = ($vrai(sale) ? "pollution" : ($vrai(vide) ? "ressources" : "agriculture"));
    if ($egal($attr(self, 'etat'), "effondrement")) {
      pic = $add(i, $py.max($py.range($moins($py.len($get(h, "population")), i)), new $Cles({'key': $fonction((k) => $get($get(h, "population"), $add(i, k)), ['k'])})));
      texte = $get($dico([["food", ("" + "La faim, surtout : " + $format(origine, "") + ".")], ["health_services", $add("Le manque de soins, surtout : ", ($vrai(vide) ? "l'industrie, à court de ressources, ne finançait plus les services." : "les services se sont dégradés avec l'industrie."))], ["persistent_pollution", "La pollution, surtout : elle a directement raccourci les vies."], ["crowding", "La surpopulation, surtout : la vie en ville s'est dégradée."], ["naissances", "Le manque de naissances, plus que les morts."]]), self._cause(pic));
      lignes = [["Ce qui a tué ce monde", texte]];
    } else {
      faible = $get($py.min($get(self.bilan(), "lignes"), new $Cles({'key': $fonction((q) => ($get(q, 1) / $get(q, 2)), ['q'])})), 0);
      lignes = [["Votre point faible", $get($dico([["Bien-être durant la partie", "Le bien-être pendant votre mandat : trop d'années difficiles."], ["Bien-être légué en 2100", $add("Le bien-être légué en 2100 : le monde tient, mais ", ((self.valeur("human_welfare_index") < 0.6) ? "on y vit mal." : "on pourrait y vivre mieux."))], ["Empreinte écologique", $add("L'empreinte écologique : ", ((self.valeur("human_ecological_footprint") > 1) ? "l'humanité vit encore au-dessus de ses moyens." : "elle tient sur une planète, mais laisse peu de place à la nature."))], ["Ressources laissées", "Les ressources : vous en laissez peu aux suivants."]]), faible)]];
    }
    bien = $get(h, "human_welfare_index");
    sommet = $add(i, $py.max($py.range($moins($py.len(bien), i)), new $Cles({'key': $fonction((k) => $get(bien, $add(i, k)), ['k'])})));
    if (($moins($attr(self, 'annee'), $get($attr(self, 'annees'), sommet)) < 10)) {
      $m(lignes, 'append', [["Le tournant", "Il n'y en a pas eu : le bien-être était au plus haut à la fin."]], null);
    } else {
      baisse = $mul(100, $moins(1, ($get(bien, (-1)) / $get(bien, sommet))));
      $m(lignes, 'append', [["Le tournant", $add(("" + "Le bien-être a culminé en " + $format(an(sommet), "") + ", puis il a perdu " + $format(baisse, ("" + ".0f")) + " %."), ((baisse >= 20) ? " Les causes sont plus anciennes : le monde répond avec une vingtaine d'années de retard." : ""))]], null);
    }
    lv = $py.next((() => { const $r132 = []; for (const $x133 of $iter(LEVIERS)) { let x; x = $x133; if ($egal($attr(x, 'cle'), levier)) { $r132.push(x); } } return $r132; })());
    dates = (() => { const $r134 = []; for (const $x135 of $iter($attr(self, 'decisions'))) { let cle, n, t; const $v136 = $deplier($x135, 3); t = $v136[0]; cle = $v136[1]; n = $v136[2]; if (($egal(cle, levier) && (n >= 2))) { $r134.push(t); } } return $r134; })();
    haut = $py.max((() => { const $r137 = []; for (const $x138 of $iter($attr(self, 'decisions'))) { let _, cle, n; const $v139 = $deplier($x138, 3); _ = $v139[0]; cle = $v139[1]; n = $v139[2]; if ($egal(cle, levier)) { $r137.push(n); } } return $r137; })(), new $Cles({'default': 0}));
    pese = [(!$vrai(dates) ? ("" + $format($attr(lv, 'nom'), "") + " : jamais au-dessus du niveau " + $format(haut, "")) : ("" + $format($attr(lv, 'nom'), "") + " : niveau 2 atteint en " + $format($py.int($get(dates, 0)), "")))];
    if ($vrai($attr(self, 'relances'))) {
      $m(pese, 'append', [("" + $format($attr(self, 'relances'), "") + " relance" + $format((($attr(self, 'relances') > 1) ? "s" : ""), "") + " forcée" + $format((($attr(self, 'relances') > 1) ? "s" : ""), "") + " par les électeurs")], null);
    }
    if ($vrai($attr(self, 'subies'))) {
      $m(pese, 'append', [("" + $format($attr(self, 'subies'), "") + " crise" + $format((($attr(self, 'subies') > 1) ? "s" : ""), "") + " restée" + $format((($attr(self, 'subies') > 1) ? "s" : ""), "") + " sans réponse")], null);
    }
    $m(lignes, 'append', [["Ce qui a pesé", $m(" · ", 'join', [pese], null)]], null);
    return lignes;
    return null;
  }
}
$classe(PartieCartes);
$fonction(PartieCartes.prototype.__init__, ['debut', 'ressources', 'graine']);
$fonction(PartieCartes.prototype._debut_tour, []);
$fonction(PartieCartes.prototype._plus_cher, []);
$fonction(PartieCartes.prototype.piocher, ['n']);
$fonction(PartieCartes.prototype._fixer, ['cle', 'n']);
$fonction(PartieCartes.prototype.grandeur, ['nom']);
$fonction(PartieCartes.prototype.remplie, ['condition']);
$fonction(PartieCartes.prototype.refus, ['i']);
$fonction(PartieCartes.prototype.jouer, ['i']);
$fonction(PartieCartes.prototype.essayer, ['cle']);
$fonction(PartieCartes.prototype.refus_activer, ['cle']);
$fonction(PartieCartes.prototype.activer, ['cle']);
$fonction(PartieCartes.prototype.refus_etat, ['levier']);
$fonction(PartieCartes.prototype.programme_etat, ['levier']);
$fonction(PartieCartes.prototype.refus_conseil, []);
$fonction(PartieCartes.prototype.conseil, []);
$fonction(PartieCartes.prototype.refus_vendre, ['i']);
$fonction(PartieCartes.prototype.vendre, ['i']);
$fonction(PartieCartes.prototype._actualiser, []);
$fonction(PartieCartes.prototype._abandonner, ['levier']);
$fonction(PartieCartes.prototype.abandonner, ['levier']);
$fonction(PartieCartes.prototype._ajouter_crise, ['cle']);
$fonction(PartieCartes.prototype.finir_tour, []);
$fonction(PartieCartes.prototype._subir, ['crises']);
$fonction(PartieCartes.prototype.avancer, []);
$fonction(PartieCartes.prototype._paliers, []);
$fonction(PartieCartes.prototype._expirer, ['monde', 'passagers']);
$fonction(PartieCartes.prototype._utile, ['cle']);
$fonction(PartieCartes.prototype._tirer_offres, []);
$fonction(PartieCartes.prototype.choisir, ['i']);
$fonction(PartieCartes.prototype.prevision, ['tours']);
$fonction(PartieCartes.prototype._cause, ['pic']);
$fonction(PartieCartes.prototype.recit, []);
return {CAMPS, CARTES, CONSEIL, CRISES, CRISES_MAX, Carte, DECK_MIN, DEGATS, DEPART, ENTRETIEN, EROSION, EXTRACTION, GRANDEURS, MAIN, MAIN_MAX, NOMS_GRANDEURS, PALIERS, PAQUET, PAS_PAR_TOUR, PATIENCE, PERTES, PERTE_BIEN_ETRE, PROGRAMME_ETAT, PartieCartes, RECHERCHES, RECOLTE, RELANCE, RENFORTS, REPIT, RESERVE_MAX, SEUIL_SMOG, STOCKS, TOXIQUE, URGENCE, VIE, VUES, VUES_ACTIONS, VUES_LEVIERS, VUES_PARAMETRES, crises_du_monde, espacer, multiplier, plafonner, relance, relancer, releve, suites, texte_condition};
})();

// Le canevas de tkinter, refait sur un <canvas> : objets numérotés, étiquettes, survol et clic.
const POLICES = '"Avenir Next", Avenir, "Nunito Sans", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const DESCENTE = 0.366;  // hauteur des jambages d'Avenir Next, en fraction du corps
const crayon = document.createElement("canvas").getContext("2d");
const largeurs = new Map();

// Les textes ont été réglés pour Avenir Next : une autre police, si elle est plus large, est réduite d'autant.
const reductions = {};
function reduction(gras) {
  if (!(gras in reductions)) {
    crayon.font = `${gras ? 700 : 400} 100px ${POLICES}`;
    reductions[gras] = Math.min(1, (gras ? 1587 : 1467) / crayon.measureText("Protection des sols 0123456789").width);
  }
  return reductions[gras];
}
function fonte([, taille, poids]) {
  const gras = poids === "bold";
  return `${gras ? 700 : 400} ${(taille * reduction(gras)).toFixed(2)}px ${POLICES}`;
}
function mesurer(t, police) {
  const c = police + "\u0000" + t;
  let l = largeurs.get(c);
  if (l === undefined) {
    if (largeurs.size > 6000) largeurs.clear();
    crayon.font = police;
    largeurs.set(c, l = crayon.measureText(t).width);
  }
  return l;
}
function couper(texte, police, largeur) {
  const lignes = [];
  for (const brut of texte.split("\n")) {
    const p = brut.replace(/ (?=[%:;!?»])/g, "\u00a0").replace(/« /g, "«\u00a0");  // espaces insécables
    let l = "";
    for (const mot of p.split(" ")) {
      const essai = l ? l + " " + mot : mot;
      if (largeur && l && mesurer(essai, police) > largeur) { lignes.push(l); l = mot; } else l = essai;
    }
    lignes.push(l);
  }
  return lignes;
}

// Courbe lissée de Tk : des arcs de parabole entre les milieux des segments.
function lisser(c, q, ferme) {
  const n = q.length / 2, X = i => q[2 * (i % n)], Y = i => q[2 * (i % n) + 1];
  if (ferme) {
    c.moveTo((X(n - 1) + X(0)) / 2, (Y(n - 1) + Y(0)) / 2);
    for (let i = 0; i < n; i++) c.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
    c.closePath();
  } else {
    c.moveTo(X(0), Y(0));
    for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(X(i), Y(i), i === n - 2 ? X(n - 1) : (X(i) + X(i + 1)) / 2, i === n - 2 ? Y(n - 1) : (Y(i) + Y(i + 1)) / 2);
    if (n === 2) c.lineTo(X(1), Y(1));
  }
}

class Toile {
  constructor(element, largeur, hauteur) {
    this.el = element; this.c = element.getContext("2d");
    this.l = largeur; this.h = hauteur; this.k = 1; this.dx = this.dy = 0;
    this.objets = new Map(); this.ordre = []; this.liens = new Map(); this.suivant = 1;
    this.souris = null; this.dessus = null; this.sale = false; this.repointer = false; this.vue = null; this.surApercu = () => {};
    const lieu = e => { const r = element.getBoundingClientRect(), d = element.width / r.width; return [((e.clientX - r.left) * d - this.dx) / this.k, ((e.clientY - r.top) * d - this.dy) / this.k]; };
    element.addEventListener("pointermove", e => { this.souris = lieu(e); this.pointer(); });
    element.addEventListener("pointerleave", e => { if (e.pointerType === "touch") return; this.souris = null; this.pointer(); });
    element.addEventListener("pointerdown", e => {
      if (e.button) return;
      this.souris = lieu(e); this.pointer();
      const o = this.dessus;
      if (!o) { this.vue = null; return; }
      if (e.pointerType === "touch") {  // au doigt, pas de survol : le premier appui annonce l'effet de la carte, le second la joue
        const carte = [...o.tags].find(t => /^(main|offre)\d/.test(t)) || null;
        if (carte && carte !== this.vue) { this.vue = carte; this.surApercu(); return; }
        this.vue = null; this.souris = null;
      }
      this.lancer(o, "<Button-1>", null);
    });
  }

  // --- Taille ---
  ajuster(large, haut) {
    const d = window.devicePixelRatio || 1, W = Math.round(large * d), H = Math.round(haut * d);
    if (W === this.el.width && H === this.el.height) return false;
    this.el.width = W; this.el.height = H;
    this.k = Math.max(0.1, Math.min(W / this.l, H / this.h));
    this.dx = (W - this.k * this.l) / 2; this.dy = (H - this.k * this.h) / 2;
    this.salir();
    return true;
  }

  // --- Objets ---
  creer(genre, args) {
    const o = $motscles(args), q = args.flat(Infinity), t = o.tags;
    const x = { id: this.suivant++, genre, q, o, tags: new Set(t == null || t === "" ? [] : typeof t === "string" ? t.split(" ") : t) };
    this.objets.set(x.id, x); this.ordre.push(x);
    this.salir(true);
    return x.id;
  }
  create_rectangle(...a) { return this.creer("rectangle", a); }
  create_oval(...a) { return this.creer("ovale", a); }
  create_line(...a) { return this.creer("ligne", a); }
  create_polygon(...a) { return this.creer("polygone", a); }
  create_arc(...a) { return this.creer("arc", a); }
  create_text(...a) { return this.creer("texte", a); }
  create_image(...a) { return this.creer("image", a); }
  trouver(t) {
    if (typeof t === "number") { const x = this.objets.get(t); return x ? [x] : []; }
    return t === "all" ? [...this.ordre] : this.ordre.filter(x => x.tags.has(t));
  }
  find_all() { return this.ordre.map(x => x.id); }
  find_withtag(t) { return this.trouver(t).map(x => x.id); }
  addtag_withtag(nouveau, t) { for (const x of this.trouver(t)) x.tags.add(nouveau); return null; }
  delete(...ts) {
    for (const t of ts) {
      const morts = new Set(this.trouver(t));
      if (!morts.size) continue;
      for (const x of morts) { this.objets.delete(x.id); this.liens.delete(x.id); }
      this.ordre = this.ordre.filter(x => !morts.has(x));
    }
    this.salir(true);
    return null;
  }
  itemconfig(t, options) {
    const o = { ...options };
    for (const x of this.trouver(t)) {
      if ("tags" in o) x.tags = new Set(typeof o.tags === "string" ? o.tags.split(" ") : o.tags);
      Object.assign(x.o, o);
      x.trace = x.lignes = null;
    }
    this.salir();
    return null;
  }
  coords(t, ...q) { const x = this.trouver(t)[0]; if (!q.length) return x.q; x.q = q.flat(Infinity); x.trace = null; this.salir(); return null; }
  move(t, dx, dy) { for (const x of this.trouver(t)) { x.q = x.q.map((v, i) => v + (i % 2 ? dy : dx)); x.trace = null; } this.salir(); return null; }
  deplacer(t, repere, apres) {
    const pris = this.trouver(t);
    if (!pris.length) return null;
    const s = new Set(pris), reste = this.ordre.filter(x => !s.has(x));
    let i = apres ? reste.length : 0;
    if (repere !== undefined) {
      const r = this.trouver(repere).filter(x => !s.has(x));
      if (r.length) i = apres ? reste.indexOf(r[r.length - 1]) + 1 : reste.indexOf(r[0]);
    }
    reste.splice(i, 0, ...pris);
    this.ordre = reste;
    this.salir();
    return null;
  }
  tag_raise(t, repere) { return this.deplacer(t, repere, true); }
  tag_lower(t, repere) { return this.deplacer(t, repere, false); }
  tag_bind(t, evenement, f) {
    if (!this.liens.has(t)) this.liens.set(t, {});
    this.liens.get(t)[evenement] = f;
    return null;
  }

  // --- Mesures ---
  poser(x) {  // texte : lignes, taille et coin haut gauche
    if (x.lignes) return x;
    const [, taille] = x.o.font, police = fonte(x.o.font), pas = taille * (1 + DESCENTE);
    x.police = police; x.pas = pas;
    x.lignes = couper($texte(x.o.text), police, x.o.width || 0);
    x.w = Math.max(...x.lignes.map(l => mesurer(l, police))); x.hh = pas * x.lignes.length;
    const a = (x.o.anchor || "center").replace("center", "");
    x.x = x.q[0] - (a.includes("w") ? 0 : a.includes("e") ? x.w : x.w / 2);
    x.y = x.q[1] - (a.startsWith("n") ? 0 : a.startsWith("s") ? x.hh : x.hh / 2);
    return x;
  }
  cadre(x) {
    if (x.genre === "texte") { this.poser(x); return [x.x, x.y, x.x + x.w, x.y + x.hh]; }
    if (x.genre === "image") return [x.q[0], x.q[1], x.q[0] + x.o.image.l / this.k, x.q[1] + x.o.image.h / this.k];
    const X = x.q.filter((_, i) => i % 2 === 0), Y = x.q.filter((_, i) => i % 2), m = x.o.outline || x.genre === "ligne" ? (x.o.width ?? 1) / 2 : 0;
    return [Math.min(...X) - m, Math.min(...Y) - m, Math.max(...X) + m, Math.max(...Y) + m];
  }
  bbox(...ts) {
    const c = ts.flatMap(t => this.trouver(t)).map(x => this.cadre(x));
    return c.length ? [Math.min(...c.map(b => b[0])), Math.min(...c.map(b => b[1])), Math.max(...c.map(b => b[2])), Math.max(...c.map(b => b[3]))] : null;
  }

  // --- Souris ---
  contient(x, [a, b]) {
    if (x.o.state === "hidden") return false;
    if (x.genre === "texte" || x.genre === "image" || x.genre === "rectangle") {
      const c = this.cadre(x);
      if (a < c[0] || a > c[2] || b < c[1] || b > c[3]) return false;
      return x.genre !== "rectangle" || !!x.o.fill;
    }
    const t = this.tracer(x), c = this.c;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    let r;
    if (x.genre === "ligne" || x.genre === "arc" || !x.o.fill && x.genre === "ovale") { c.lineWidth = Math.max(2, x.o.width ?? 1); r = c.isPointInStroke(t, a, b); }
    else r = c.isPointInPath(t, a, b);
    c.restore();
    return r;
  }
  etiquettes(x) { return x ? [x.id, ...x.tags].filter(t => this.liens.has(t)) : []; }
  lancer(x, evenement, sauf) {
    for (const t of this.etiquettes(x)) {
      if (sauf && sauf.includes(t)) continue;
      const f = this.liens.get(t)?.[evenement];
      if (f) f({});
    }
  }
  pointer() {
    this.repointer = false;
    let x = null;
    if (this.souris) for (let i = this.ordre.length - 1; i >= 0; i--) if (this.contient(this.ordre[i], this.souris)) { x = this.ordre[i]; break; }
    const avant = this.dessus;
    if (x === avant) return;
    this.dessus = x;
    const vivant = avant && this.objets.has(avant.id), a = vivant ? this.etiquettes(avant) : [], n = this.etiquettes(x);
    if (vivant) this.lancer(avant, "<Leave>", n);
    if (x && this.objets.has(x.id)) this.lancer(x, "<Enter>", a);
    this.el.style.cursor = n.some(t => this.liens.get(t)?.["<Button-1>"]) ? "pointer" : "default";
  }

  // --- Dessin ---
  salir(repointer) {
    if (repointer) this.repointer = true;
    if (this.sale) return;
    this.sale = true;
    requestAnimationFrame(() => {
      if (this.repointer) this.pointer();
      this.sale = false;
      this.peindre();
    });
  }
  tracer(x) {
    if (x.trace) return x.trace;
    const p = x.trace = new Path2D(), q = x.q;
    if (x.genre === "rectangle") p.rect(Math.min(q[0], q[2]), Math.min(q[1], q[3]), Math.abs(q[2] - q[0]), Math.abs(q[3] - q[1]));
    else if (x.genre === "ovale") p.ellipse((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, Math.abs(q[2] - q[0]) / 2, Math.abs(q[3] - q[1]) / 2, 0, 0, 2 * Math.PI);
    else if (x.genre === "arc") {
      const a = -x.o.start * Math.PI / 180, b = a - x.o.extent * Math.PI / 180;
      p.ellipse((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, Math.abs(q[2] - q[0]) / 2, Math.abs(q[3] - q[1]) / 2, 0, a, b, x.o.extent > 0);
    } else {
      const n = q.length, boucle = q[0] === q[n - 2] && q[1] === q[n - 1];
      if (x.o.smooth && n > 4) lisser(p, x.genre === "ligne" && boucle ? q.slice(0, n - 2) : q, x.genre === "polygone" || boucle);
      else {
        p.moveTo(q[0], q[1]);
        for (let i = 2; i < n; i += 2) p.lineTo(q[i], q[i + 1]);
        if (x.genre === "polygone") p.closePath();
      }
    }
    return p;
  }
  peindre() {
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#0b1119"; c.fillRect(0, 0, this.el.width, this.el.height);
    c.setTransform(this.k, 0, 0, this.k, this.dx, this.dy);
    for (const x of this.ordre) {
      const o = x.o;
      if (o.state === "hidden") continue;
      if (x.genre === "texte") {
        this.poser(x);
        if (!o.fill) continue;
        c.font = x.police; c.fillStyle = o.fill; c.textBaseline = "alphabetic";
        x.lignes.forEach((l, i) => {
          const d = o.justify === "center" ? (x.w - mesurer(l, x.police)) / 2 : 0;
          c.fillText(l, x.x + d, x.y + i * x.pas + o.font[1]);
        });
      } else if (x.genre === "image") {
        c.drawImage(o.image.toile, x.q[0], x.q[1], o.image.l / this.k, o.image.h / this.k);
      } else {
        const p = this.tracer(x), ligne = x.genre === "ligne", trait = ligne ? o.fill ?? "#000" : o.outline ?? "#000";
        if (o.fill && !ligne && x.genre !== "arc") { c.fillStyle = o.fill; c.fill(p); }
        if (trait && (o.width ?? 1) > 0) {
          c.strokeStyle = trait; c.lineWidth = o.width ?? 1;
          c.lineCap = ligne && o.capstyle === "round" ? "round" : "butt";
          c.lineJoin = ligne && !o.joinstyle || o.joinstyle === "round" ? "round" : "miter";
          c.setLineDash(o.dash ? [...$iter(o.dash)] : []);
          c.stroke(p);
        }
      }
    }
    c.setLineDash([]);
  }
}
const tkfont = { Font: cles => ({ metrics: m => (m === "ascent" ? cles.size : Math.round(cles.size * DESCENTE)) }) };

// Photos des cartes et panorama : recadrés, teintés et voilés dans des canevas hors écran.
const chargees = new Map();  // chemin -> image prête, ou null tant qu'elle charge
let surPhoto = () => {};     // appelé quand une photo attendue arrive
function photo(chemin) {
  if (!chargees.has(chemin)) {
    chargees.set(chemin, null);
    const im = new Image();
    im.onload = () => { chargees.set(chemin, im); surPhoto(); };
    im.onerror = () => chargees.set(chemin, null);
    im.src = chemin;
  }
  return chargees.get(chemin);
}
function feuille(l, h) {
  const t = document.createElement("canvas");
  t.width = l; t.height = h;
  return { toile: t, l, h, c: t.getContext("2d") };
}
function remplir(f, couleur, alpha = 1, mode = "source-over") {
  f.c.globalAlpha = alpha; f.c.globalCompositeOperation = mode; f.c.fillStyle = couleur;
  f.c.fillRect(0, 0, f.l, f.h);
  f.c.globalAlpha = 1; f.c.globalCompositeOperation = "source-over";
}
function cadrer(f, im, cy = 0.5) {  // remplit la feuille en gardant les proportions
  const k = Math.max(f.l / im.naturalWidth, f.h / im.naturalHeight), w = f.l / k, h = f.h / k;
  f.c.imageSmoothingQuality = "high";
  f.c.drawImage(im, (im.naturalWidth - w) / 2, (im.naturalHeight - h) * cy, w, h, 0, 0, f.l, f.h);
}

class Photos {
  constructor() { this.images = $dico(); }
  image(cle, largeur, hauteur, rayon, couleur, fond, active) {
    const l = Math.round(largeur), h = Math.round(hauteur), q = [cle, l, h, active];
    if (!this.images.has(q)) {
      const im = photo(`photos/${cle}.jpg`);
      if (!im) return null;
      const f = feuille(l, h);
      f.c.beginPath(); f.c.roundRect ? f.c.roundRect(0, 0, l, h, rayon) : f.c.rect(0, 0, l, h); f.c.clip();
      cadrer(f, im);
      remplir(f, couleur, 0.10);
      if (!active) { remplir(f, "#808080", 1, "saturation"); remplir(f, fond, 0.6); }
      this.images.set(q, f);
    }
    return this.images.get(q);
  }
}

class Panorama {
  constructor(cv) { this.cv = cv; this.oublier(); this.arrivee = this.vue = null; }
  oublier() { this.nom = null; this.cle = null; this.depart = null; this.fondu = 1; return null; }
  dessiner(boite, etat, options) {
    const [x0, y0, x1, y1] = boite, ombre = options ? options.ombre ?? true : true, k = this.cv.k;
    const nom = $modules["jeu.panorama"].lieu(etat, this.nom), im = photo(`photos/paysages/${nom}.jpg`);
    if (!im) {  // la photo arrive : fond uni en attendant
      this.cv.create_rectangle(x0, y0, x1, y1, new $Cles({ fill: "#22303c", outline: "", tags: "paysage" }));
      return null;
    }
    const l = Math.max(1, Math.round((x1 - x0) * k) + 1), h = Math.max(1, Math.round((y1 - y0) * k) + 1);
    const deux = v => Math.round(v * 100) / 100;
    const voile = deux(0.4 * Math.min(1, Math.max(0, etat.get("pollution") - 2) / 20)), sec = deux(0.6 * Math.min(1, Math.max(0, 330 - etat.get("nourriture")) / 200));
    const cle = [nom, l, h, voile, sec, ombre].join();
    if (cle !== this.cle) {
      const f = this.regler(im, l, h, voile, sec, ombre);
      if (this.nom && this.nom !== nom && this.vue && this.vue.l === l && this.vue.h === h) {
        this.depart = feuille(l, h); this.depart.c.drawImage(this.vue.toile, 0, 0); this.fondu = 0;  // changement de lieu : fondu enchaîné
      }
      this.arrivee = f; this.cle = cle; this.nom = nom;
      this.vue = feuille(l, h);
      this.melanger();
    }
    this.cv.create_image(x0, y0, new $Cles({ image: this.vue, anchor: "nw", tags: "paysage" }));
    return null;
  }
  regler(im, l, h, voile, sec, ombre) {
    const f = feuille(l, h);
    cadrer(f, im, 0.4);
    if (sec) {  // sépia : du brun sombre au sable
      const s = feuille(l, h);
      s.c.drawImage(f.toile, 0, 0);
      remplir(s, "#808080", 1, "saturation"); remplir(s, "#d0c3a1", 1, "multiply"); remplir(s, "#1c130b", 1, "lighter");
      f.c.globalAlpha = sec; f.c.drawImage(s.toile, 0, 0); f.c.globalAlpha = 1;
    }
    if (voile) remplir(f, "#9c8258", voile);
    if (ombre) {  // clair en haut, sombre en bas, pour lire les courbes
      const g = f.c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgba(12,7,22,0.098)"); g.addColorStop(1, "rgba(12,7,22,0.548)");
      f.c.fillStyle = g; f.c.fillRect(0, 0, l, h);
    }
    return f;
  }
  melanger() {
    const c = this.vue.c;
    if (this.fondu < 1 && this.depart && this.depart.l === this.vue.l && this.depart.h === this.vue.h) {
      c.drawImage(this.depart.toile, 0, 0); c.globalAlpha = this.fondu; c.drawImage(this.arrivee.toile, 0, 0); c.globalAlpha = 1;
    } else c.drawImage(this.arrivee.toile, 0, 0);
  }
  animer(dt) {
    if (this.fondu < 1 && this.vue) { this.fondu = Math.min(1, this.fondu + dt / 1.2); this.melanger(); this.cv.salir(); }
    return null;
  }
}

// La version web n'a pas de son : sans MODES, l'écran ne montre pas de bouton audio.
class Son {
  constructor() { this.mode = 0; this.danger = 0; }
  jouer() { return null; }
}
$modules["jeu.photos"] = { Photos };
$modules["jeu.son"] = { MODES: [], Son };
$modules["jeu.toile"] = { Toile };

$modules['jeu.styles'] = (() => {
let CLASSIQUE;
CLASSIQUE = $dico([["nom", "Classique"], ["FOND", "#0b1119"], ["PANNEAU", "#17212c"], ["PANNEAU2", "#24323f"], ["BORD", "#2f4050"], ["TEXTE", "#eaf0f5"], ["DOUX", "#93a4b4"], ["GRIS", "#6d7d8c"], ["BLEU", "#4c9bf0"], ["VERT", "#3fb573"], ["JAUNE", "#f0b429"], ["ROUGE", "#ee6055"], ["ORANGE", "#f08a3c"], ["POLICE", "Avenir Next"], ["TITRE", "Avenir Next"], ["FIN_OK", ""], ["FIN_KO", ""], ["encre", null], ["ciel", ["#2b78c2", "#87b7e0", "#d3ebf7"]], ["ciel_sale", ["#5d5349", "#948060", "#c2a678"]], ["soleil", [0.8, 58, 17, "#fff1b8", "#d9853f"]], ["bandes", false], ["nuage", ["#ffffff", "#8d8273"]], ["montagne", ["#86a9c6", "#97866d"]], ["neige", ["#ffffff", "#b5a78f"]], ["collines", ["#79a98c", "#5c9668"]], ["arbre", "sapin"], ["feuilles", ["#2f6b45", "#3f8152"]], ["murs", ["#33475c", "#48617a", "#5b4a5e", "#3d5a5c"]], ["fond_ville", "#8ea6bb"], ["reflet", ["#000000", 0.22]], ["enseignes", []], ["sol", "#6fa544"], ["trottoir", "#8c9299"], ["cultures", ["#8dc04b", "#e0c257", "#6fae3e", "#b5cf5a", "#d9b44a", "#7dba4c", "#9cc654"]], ["eau", "#4aa3d8"], ["terre", ["#3a2c22", "#2e231b"]], ["premier_plan", null]]);
let STYLES;
STYLES = [CLASSIQUE];
return {CLASSIQUE, STYLES};
})();

$modules['jeu.francais'] = (() => {
let _TEXTE;
_TEXTE = "\nresource_technology_change_rate_multiplier: Rythme du progrès : économies de ressources\nresource_technology_change_rate_multiplier_1: Rythme du progrès : économies de ressources (avant)\nresource_technology_change_rate_multiplier_2: Rythme du progrès : économies de ressources (après)\nland_yield_technology_change_rate_multiplier: Rythme du progrès : rendements agricoles\nland_yield_technology_change_rate_multiplier_1: Rythme du progrès : rendements agricoles (avant)\nland_yield_technology_change_rate_multiplier_2: Rythme du progrès : rendements agricoles (après)\npersistent_pollution_technology_change_multiplier: Rythme du progrès : dépollution\npersistent_pollution_technology_change_multiplier_1: Rythme du progrès : dépollution (avant)\npersistent_pollution_technology_change_multiplier_2: Rythme du progrès : dépollution (après)\nabsorption_land_gha: Surface nécessaire pour absorber la pollution\narable_land_in_gigahectares_gha: Terres cultivées (en milliards d'hectares)\neducation_index: Indice d'éducation\ngdp_index: Indice de revenu\ngdp_per_capita: Revenu par habitant (PIB)\nhuman_ecological_footprint: Empreinte écologique (en planètes)\nhuman_welfare_index: Indice de bien-être humain\nlife_expectancy_index: Indice d'espérance de vie\nurban_land_gha: Terres urbanisées (en milliards d'hectares)\narable_land: Terres cultivées\ndevelopment_cost_per_hectare: Coût de mise en culture d'un hectare\nfood: Production de nourriture\nfood_per_capita: Nourriture par habitant\nland_development_rate: Terres mises en culture par an\nland_fr_cult: Part des terres cultivables déjà cultivées\nfraction_of_industrial_output_allocated_to_agriculture_1: Part de l'industrie allouée à l'agriculture (avant)\nfraction_of_industrial_output_allocated_to_agriculture_2: Part de l'industrie allouée à l'agriculture (après)\nindicated_food_per_capita_1: Nourriture souhaitée par habitant (avant)\nindicated_food_per_capita_2: Nourriture souhaitée par habitant (après)\npotentially_arable_land: Terres encore cultivables\nfraction_of_industrial_output_allocated_to_agriculture: Part de l'industrie allouée à l'agriculture\nindicated_food_per_capita: Nourriture souhaitée par habitant\ntotal_agricultural_investment: Investissement agricole total\nland_yield_technology_change_rate: Progrès technique annuel : rendements agricoles\nagricultural_inputs: Intrants agricoles\naverage_life_agricultural_inputs: Durée de vie des intrants agricoles\nagricultural_input_per_hectare: Intrants agricoles par hectare\ncurrent_agricultural_inputs: Intrants agricoles de l'année\nland_yield: Rendement des terres\nland_yield_multiplier_from_capital: Effet des intrants sur le rendement\nland_yield_factor_2: Technologie de rendement en service\nland_yield_multipler_from_air_pollution_1: Effet de la pollution de l'air sur le rendement (avant)\nland_yield_multiplier_from_air_pollution_2: Effet de la pollution de l'air sur le rendement (après)\nland_yield_multiplier_from_technology: Effet de la technologie sur le rendement\nland_yield_multiplier_from_air_pollution: Effet de la pollution de l'air sur le rendement\nland_yield_technology: Technologie de rendement mise au point\naverage_life_of_land: Durée de vie moyenne des sols\nland_erosion_rate: Terres perdues par érosion\nland_removal_for_urban_and_industrial_use: Terres agricoles urbanisées par an\nland_life_multiplier_from_land_yield_1: Effet du rendement sur la durée de vie des sols (avant)\nland_life_multiplier_from_land_yield_2: Effet du rendement sur la durée de vie des sols (après)\nland_life_multiplier_from_land_yield: Effet du rendement sur la durée de vie des sols\nurban_and_industrial_land_required_per_capita: Besoin de terres urbaines par habitant\nurban_and_industrial_land_required: Besoin de terres urbaines et industrielles\nurban_and_industrial_land: Terres urbaines et industrielles\nland_fertility_degredation: Perte de fertilité des sols\nland_fertility_degredation_rate: Taux de perte de fertilité\nland_fertility: Fertilité des sols\nland_fertility_regeneration: Régénération de la fertilité\nland_fertility_regeneration_time: Temps de régénération des sols\nperceived_food_ratio: Suffisance alimentaire perçue\nfood_ratio: Suffisance alimentaire (1 = minimum vital)\nfraction_of_agricultural_inputs_for_land_maintenance: Part des intrants pour l'entretien des sols\nfraction_of_agricultural_inputs_allocated_to_land_development: Part de l'investissement agricole pour de nouvelles terres\nmarginal_land_yield_multiplier_from_capital: Effet d'un intrant supplémentaire sur le rendement\nmarginal_productivity_of_agricultural_inputs: Productivité marginale des intrants agricoles\nmarginal_productivity_of_land_development: Productivité marginale des nouvelles terres\nindustrial_capital_output_ratio_multiplier_from_resource_conservation_technology: Surcoût en capital : économies de ressources\nindustrial_capital_output_ratio_multiplier_from_pollution_technology: Surcoût en capital : dépollution\nindustrial_capital_output_ratio_multiplier_from_land_yield_technology: Surcoût en capital : rendements agricoles\nfraction_of_industrial_output_allocated_to_investment: Part de l'industrie réinvestie\nindustrial_capital_depreciation: Usure du capital industriel\nindustrial_capital_investment: Investissement industriel\nindustrial_output_per_capita: Production industrielle par habitant\nindustrial_capital: Capital industriel\nindustrial_output: Production industrielle\nfraction_of_industrial_output_allocated_to_consumption_constant: Part de l'industrie consommée (valeur fixe)\nfraction_of_industrial_output_allocated_to_consumption_variable: Part de l'industrie consommée (selon la cible)\nindustrial_capital_output_ratio_2: Capital nécessaire par unité produite, industrie (après)\naverage_life_of_industrial_capital: Durée de vie du capital industriel\nfraction_of_industrial_output_allocated_to_consumption: Part de l'industrie consommée\nindustrial_capital_output_ratio: Capital nécessaire par unité produite, industrie\ndelayed_labor_utilization_fraction: Taux d'emploi (lissé)\ncapacity_utilization_fraction: Taux d'utilisation du capital\njobs: Emplois\njobs_per_hectare: Emplois agricoles par hectare\njobs_per_industrial_capital_unit: Emplois par dollar de capital industriel\njobs_per_service_capital_unit: Emplois par dollar de capital des services\nlabor_force: Population active\nlabor_utilization_fraction: Taux d'emploi\npotential_jobs_agricultural_sector: Emplois possibles dans l'agriculture\npotential_jobs_industrial_sector: Emplois possibles dans l'industrie\npotential_jobs_service_sector: Emplois possibles dans les services\nfraction_of_industrial_output_allocated_to_services_1: Part de l'industrie allouée aux services (avant)\nfraction_of_industrial_output_allocated_to_services_2: Part de l'industrie allouée aux services (après)\nindicated_services_output_per_capita_1: Services souhaités par habitant (avant)\nindicated_services_output_per_capita_2: Services souhaités par habitant (après)\naverage_life_of_service_capital: Durée de vie du capital des services\nfraction_of_industrial_output_allocated_to_services: Part de l'industrie allouée aux services\nindicated_services_output_per_capita: Services souhaités par habitant\nservice_capital_output_ratio: Capital nécessaire par unité produite, services\nservice_capital_depreciation: Usure du capital des services\nservice_capital_investment: Investissement dans les services\nservice_output_per_capita: Services par habitant\nservice_capital: Capital des services\nservice_output: Production de services\npersistent_pollution_technology_change_rate: Progrès technique annuel : dépollution\nassimilation_half_life: Demi-vie d'assimilation de la pollution\nassimilation_half_life_multiplier: Effet de la pollution sur son assimilation\npersistent_pollution_generation_factor_2: Technologie antipollution en service\npersistent_pollution: Pollution persistante\npersistent_pollution_generation_industry: Pollution émise par l'industrie\npersistent_pollution_generation_agriculture: Pollution émise par l'agriculture\npersistent_pollution_generation_rate: Pollution émise au total\npersistent_pollution_appearance_rate: Pollution qui atteint l'environnement\npersistent_pollution_assimilation_rate: Pollution assimilée par la nature\npersistent_pollution_index: Indice de pollution (1970 = 1)\npersistent_pollution_technology: Technologie antipollution mise au point\npersistent_pollution_generation_factor: Émissions restantes grâce à la technologie\ndeaths_0_to_14: Décès de 0 à 14 ans\ndeaths_15_to_44: Décès de 15 à 44 ans\ndeaths_45_to_64: Décès de 45 à 64 ans\ndeaths_65_plus: Décès à 65 ans et plus\nmaturation_14_to_15: Passage à 15 ans\nmaturation_44_to_45: Passage à 45 ans\nmaturation_64_to_65: Passage à 65 ans\nmortality_45_to_64: Mortalité de 45 à 64 ans\nmortality_65_plus: Mortalité à 65 ans et plus\nmortality_0_to_14: Mortalité de 0 à 14 ans\nmortality_15_to_44: Mortalité de 15 à 44 ans\npopulation_0_to_14: Population de 0 à 14 ans\npopulation_15_to_44: Population de 15 à 44 ans\npopulation_45_to_64: Population de 45 à 64 ans\npopulation_65_plus: Population de 65 ans et plus\npopulation: Population\naverage_industrial_output_per_capita: Production industrielle par habitant (moyenne récente)\nbirth_rate: Taux de natalité\nbirths: Naissances\ncompleted_multiplier_from_perceived_lifetime: Effet de l'espérance de vie perçue sur les naissances voulues\ndelayed_industrial_output_per_capita: Production industrielle par habitant (retardée)\ndesired_completed_family_size: Taille de famille souhaitée\ndesired_total_fertility: Fécondité souhaitée\nfamily_income_expectation: Attente de revenu des familles\nfamily_response_to_social_norm: Réaction des familles à la norme sociale\nfecundity_multiplier: Effet de la santé sur la fécondité\nfertility_control_allocation_per_capita: Dépenses de contraception par habitant\nfertility_control_effectiveness: Efficacité de la contraception\nfertility_control_facilities_per_capita: Services de contraception par habitant\nfraction_services_allocated_to_fertility_control: Part des services pour la contraception\nmaximum_total_fertility: Fécondité maximale\nneed_for_fertility_control: Besoin de contraception\nperceived_life_expectancy: Espérance de vie perçue\nsocial_family_size_normal: Effet du niveau de vie sur la taille de famille\ntotal_fertility: Fécondité (enfants par femme)\ncrowding_multiplier_from_industry: Effet de l'industrie sur la surpopulation\ndeath_rate: Taux de mortalité\ndeaths: Décès\neffective_health_services_per_capita: Services de santé effectifs par habitant\nfraction_of_population_urban: Part de la population urbaine\nhealth_services_per_capita: Services de santé par habitant\nlife_expectancy: Espérance de vie\nlifetime_multiplier_from_crowding: Effet de la surpopulation sur l'espérance de vie\nlifetime_multiplier_from_food: Effet de la nourriture sur l'espérance de vie\nlifetime_multiplier_from_health_services: Effet de la santé sur l'espérance de vie\nlifetime_multiplier_from_health_services_1: Effet de la santé sur l'espérance de vie (jusqu'en 1940)\nlifetime_multiplier_from_health_services_2: Effet de la santé sur l'espérance de vie (après 1940)\nlifetime_multiplier_from_persistent_pollution: Effet de la pollution sur l'espérance de vie\nresource_technology_change_rate: Progrès technique annuel : économies de ressources\nfraction_of_resources_remaining: Part des ressources restantes\nresource_usage_rate: Ressources consommées par an\nnonrenewable_resources: Ressources non renouvelables\nfraction_of_capital_allocated_to_obtaining_resources_1: Part du capital pour extraire les ressources (avant)\nfraction_of_capital_allocated_to_obtaining_resources_2: Part du capital pour extraire les ressources (après)\nresource_use_fact_2: Technologie d'économie de ressources en service\nper_capita_resource_use_multiplier: Ressources utilisées par habitant (sans progrès technique)\nresource_conservation_technology: Technologie d'économie de ressources mise au point\nfraction_of_industrial_capital_allocated_to_obtaining_resources: Part du capital pour extraire les ressources\nresource_use_factor: Consommation restante grâce à la technologie\nconsumed_industrial_output: Biens de consommation\nconsumed_industrial_output_per_capita: Biens de consommation par habitant\nfraction_of_output_in_agriculture: Part de l'agriculture dans l'économie\nfraction_of_output_in_industry: Part de l'industrie dans l'économie\nfraction_of_output_in_services: Part des services dans l'économie\npersistent_pollution_intensity_industry: Pollution par dollar produit\nresource_use_intensity: Ressources par dollar produit\n";
let NOMS;
NOMS = $py.dict((() => { const $r1 = []; for (const $x2 of $iter($m($m(_TEXTE, 'strip', [], null), 'splitlines', [], null))) { let ligne; ligne = $x2; $r1.push($m(ligne, 'split', [": ", 1], null)); } return $r1; })());
let UNITES;
UNITES = $dico([["$", "$"], ["$/(Person*year)", "$/hab./an"], ["$/(year*Person)", "$/hab./an"], ["$/(year*hectare)", "$/ha/an"], ["$/hectare", "$/ha"], ["$/year", "$/an"], ["1/year", "par an"], ["C/year", "pour 1000 hab./an"], ["Dmnl", ""], ["Ghectares", "milliards d'ha"], ["Person", "personnes"], ["Person/$", "personnes/$"], ["Person/hectare", "personnes/ha"], ["Person/year", "personnes/an"], ["Pollution units", "unités de pollution"], ["Pollution units/$", "unités de pollution/$"], ["Pollution units/year", "unités de pollution/an"], ["Resource unit/(Person*year)", "unités de ressources/hab./an"], ["Resource units", "unités de ressources"], ["Resource units/$", "unités de ressources/$"], ["Resource units/year", "unités de ressources/an"], ["Veg equiv kg/$", "kg éq. végétal/$"], ["Veg equiv kg/(Person*year)", "kg éq. végétal/hab./an"], ["Veg equiv kg/(year*hectare)", "kg éq. végétal/ha/an"], ["Veg equiv kg/(year*year*hectare)", "kg éq. végétal/ha/an²"], ["Veg equiv kg/year", "kg éq. végétal/an"], ["hectare", "ha"], ["hectare/$", "ha/$"], ["hectare/Person", "ha/hab."], ["hectare/year", "ha/an"], ["year", "ans"]]);
return {NOMS, UNITES, _TEXTE};
})();

$modules['jeu.dessins'] = (() => {
let PARENTS;
PARENTS = $dico([["marshall", "usines"], ["secu", "hopitaux"], ["parcs", "haies"], ["fonds", "dette"], ["agence", "fusee"], ["bourse", "taxe"], ["silos", "verte"], ["cellule", "enquete"], ["mines", "charbon"]]);
const dessiner = $fonction(function (cv, cle, x, y, k, c, fond, tags) {
  let a, a2, b, b2, bloc, d, depart, disque, f, forme, h, i, n, na, nb, personne, pts, q, r, t, ta, tb, trait, u, v;
  cle = $m(PARENTS, 'get', [cle, cle], null);
  pts = $fonction((q) => (() => { const $r1 = []; for (const $x2 of $iter($py.enumerate(q))) { let i, v; const $v3 = $deplier($x2, 2); i = $v3[0]; v = $v3[1]; $r1.push($add($mul(v, k), ($vrai($modulo(i, 2)) ? y : x))); } return $r1; })(), ['q']);
  forme = $fonction(function (...$a) {
    const $k = $motscles($a);
    let q = $a.slice(0);
    let f = $prendre($k, 'f', () => c);
    $methode(cv, 'create_polygon', [...$iter(pts(q))], {'fill': f, 'outline': "", 'tags': tags});
    return null;
  }, null);
  bloc = $fonction(function (a, b, a2, b2, f = c) {
    $methode(cv, 'create_rectangle', [...$iter(pts([a, b, a2, b2]))], {'fill': f, 'outline': "", 'tags': tags});
    return null;
  }, ['a', 'b', 'a2', 'b2', 'f']);
  disque = $fonction(function (a, b, r, f = c, ry = null) {
    ry = $ou(ry, () => r);
    $methode(cv, 'create_oval', [...$iter(pts([$moins(a, r), $moins(b, ry), $add(a, r), $add(b, ry)]))], {'fill': f, 'outline': "", 'tags': tags});
    return null;
  }, ['a', 'b', 'r', 'f', 'ry']);
  trait = $fonction(function (...$a) {
    const $k = $motscles($a);
    let q = $a.slice(0);
    let f = $prendre($k, 'f', () => c);
    let w = $prendre($k, 'w', () => 3);
    let options = $dico(Object.entries($k));
    $methode(cv, 'create_line', [...$iter(pts(q))], {'fill': f, 'width': $mul(w, k), 'capstyle': "round", 'joinstyle': "round", 'tags': tags, ...$objet(options)});
    return null;
  }, null);
  personne = $fonction(function (a, b, t = 1.0, f = c) {
    disque(a, $moins(b, $mul(8, t)), $mul(4.5, t), f);
    $appel(forme, null, [$moins(a, $mul(6, t)), $add(b, $mul(8, t)), $moins(a, $mul(5, t)), $moins(b, $mul(2, t)), $add(a, $mul(5, t)), $moins(b, $mul(2, t)), $add(a, $mul(6, t)), $add(b, $mul(8, t))], {'f': f});
    return null;
  }, ['a', 'b', 't', 'f']);
  if ($egal(cle, "discours")) {
    forme((-14), (-5), (-4), (-5), 10, (-15), 10, 13, (-4), 5, (-14), 5);
    bloc((-11), 5, (-6), 15);
    trait(15, (-7), 19, (-10));
    trait(16, 0, 21, 0);
    trait(15, 7, 19, 10);
  } else if ($egal(cle, "union")) {
    for (const $x8 of $iter([[(-13), 6], [0, 10], [13, 6]])) {
      const $v9 = $deplier($x8, 2);
      a = $v9[0];
      b = $v9[1];
      personne(a, b);
    }
    trait((-13), (-10), 0, (-15), 13, (-10));
  } else if ($egal(cle, "rio")) {
    disque(0, 0, 17);
    disque(0, 0, 14, fond);
    for (const $x10 of $iter([6, 14])) {
      r = $x10;
      $methode(cv, 'create_oval', [...$iter(pts([(-r), (-14.5), r, 14.5]))], {'outline': c, 'width': $mul(2, k), 'tags': tags});
    }
    $appel(trait, null, [(-15), 0, 15, 0], {'w': 2});
    $appel(trait, null, [(-12), (-8), 12, (-8)], {'w': 2});
    $appel(trait, null, [(-12), 8, 12, 8], {'w': 2});
  } else if ($egal(cle, "enquete")) {
    disque((-4), (-4), 13);
    disque((-4), (-4), 9, fond);
    $appel(trait, null, [6, 6, 16, 16], {'w': 5});
    $appel(trait, null, [(-8), (-3), (-5), 1, 1, (-7)], {'w': 2.5});
  } else if ($egal(cle, "reforme")) {
    forme((-18), (-6), 0, (-17), 18, (-6));
    for (const $x12 of $iter([(-13), (-4), 5])) {
      a = $x12;
      bloc(a, (-3), $add(a, 5), 10);
    }
    bloc((-17), 12, 17, 16);
  } else if ($egal(cle, "verite")) {
    $appel(trait, null, [12, (-16), 0, 4], {'w': 3.5});
    forme((-14), 15, (-6), 0, 4, 5, 2, 17);
    disque(12, 12, 2.5);
    disque(18, 7, 1.8);
  } else if ($egal(cle, "variole")) {
    forme((-13), 7, 5, (-11), 11, (-5), (-7), 13);
    $appel(trait, null, [8, (-8), 14, (-14)], {'w': 3});
    $appel(trait, null, [10, (-17), 17, (-10)], {'w': 3});
    $appel(trait, null, [(-10), 10, (-18), 18], {'w': 2});
    $appel(trait, null, [(-4), 0, 0, 4], {'f': fond, 'w': 2});
    $appel(trait, null, [1, (-5), 5, (-1)], {'f': fond, 'w': 2});
  } else if ($egal(cle, "hopitaux")) {
    bloc((-17), (-5), 17, 16);
    forme((-9), (-5), 0, (-16), 9, (-5));
    bloc((-2), 0, 2, 12, fond);
    bloc((-6), 4, 6, 8, fond);
  } else if ($egal(cle, "agroforesterie")) {
    $appel(disque, null, [0, 14, 18], {'ry': 5});
    $appel(trait, null, [0, 13, 0, (-4)], {'w': 3});
    forme(0, 0, (-14), (-4), (-13), (-13), (-3), (-10));
    forme(0, (-4), 14, (-8), 12, (-17), 3, (-13));
  } else if ($egal(cle, "fleuves")) {
    $methode(cv, 'create_line', [...$iter(pts([(-18), 6, (-9), (-1), 0, 6, 9, 13, 18, 6]))], {'smooth': true, 'fill': c, 'width': $mul(4, k), 'tags': tags});
    $methode(cv, 'create_line', [...$iter(pts([(-18), 15, (-9), 8, 0, 15, 9, 22, 18, 15]))], {'smooth': true, 'fill': c, 'width': $mul(3, k), 'tags': tags});
    for (const $x15 of $iter([[(-6), (-9), 4], [7, (-8), 6], [(-13), (-15), 2.5]])) {
      const $v16 = $deplier($x15, 3);
      a = $v16[0];
      b = $v16[1];
      r = $v16[2];
      forme(a, $moins(b, $mul(r, 1.6)), $add(a, $mul(r, 0.4)), $moins(b, $mul(r, 0.4)), $add(a, $mul(r, 1.6)), b, $add(a, $mul(r, 0.4)), $add(b, $mul(r, 0.4)), a, $add(b, $mul(r, 1.6)), $moins(a, $mul(r, 0.4)), $add(b, $mul(r, 0.4)), $moins(a, $mul(r, 1.6)), b, $moins(a, $mul(r, 0.4)), $moins(b, $mul(r, 0.4)));
    }
  } else if ($egal(cle, "planning")) {
    personne((-10), 5, 1.15);
    personne(10, 5, 1.15);
    personne(0, 9, 0.75);
  } else if ($egal(cle, "haies")) {
    for (const $x17 of $iter([[(-12), 2, 7], [0, (-4), 9], [12, 2, 7]])) {
      const $v18 = $deplier($x17, 3);
      a = $v18[0];
      b = $v18[1];
      r = $v18[2];
      disque(a, b, r);
      bloc($moins(a, 1.5), b, $add(a, 1.5), 13);
    }
    bloc((-18), 13, 18, 17);
  } else if ($egal(cle, "consigne")) {
    for (const $x19 of $iter([100, 220, 340])) {
      depart = $x19;
      $methode(cv, 'create_arc', [...$iter(pts([(-13), (-13), 13, 13]))], {'start': depart, 'extent': 85, 'style': "arc", 'outline': c, 'width': $mul(5, k), 'tags': tags});
      f = math.radians(depart);
      const $v21 = $deplier([$mul(13, math.cos(f)), $mul((-13), math.sin(f)), math.sin(f), math.cos(f), math.cos(f), (-math.sin(f))], 6);
      a = $v21[0];
      b = $v21[1];
      ta = $v21[2];
      tb = $v21[3];
      na = $v21[4];
      nb = $v21[5];
      forme($add(a, $mul(7, na)), $add(b, $mul(7, nb)), $moins(a, $mul(7, na)), $moins(b, $mul(7, nb)), $add(a, $mul(9, ta)), $add(b, $mul(9, tb)));
    }
  } else if ($egal(cle, "filtres")) {
    forme((-16), 16, (-13), (-10), (-5), (-10), (-2), 16);
    bloc((-14), (-5), (-4), 0, fond);
    forme(2, (-9), 18, (-9), 12, 2, 12, 14, 8, 11, 8, 2);
  } else if ($egal(cle, "verte")) {
    $appel(trait, null, [0, 17, 0, (-8)], {'w': 3});
    for (const $x22 of $iter([(-8), 0, 8])) {
      b = $x22;
      forme(0, $add(b, 6), (-11), $add(b, 1), (-11), $moins(b, 7), 0, b);
      forme(0, $add(b, 6), 11, $add(b, 1), 11, $moins(b, 7), 0, b);
    }
    disque(0, (-14), 4);
  } else if ($egal(cle, "smog")) {
    for (const $x23 of $iter([[(-10), (-3), 8], [1, (-8), 10], [12, (-2), 7]])) {
      const $v24 = $deplier($x23, 3);
      a = $v24[0];
      b = $v24[1];
      r = $v24[2];
      disque(a, b, r);
    }
    bloc((-12), (-4), 13, 5);
    $appel(trait, null, [(-15), 11, 9, 11], {'w': 3});
    $appel(trait, null, [(-7), 17, 16, 17], {'w': 3});
  } else if ($egal(cle, "penurie")) {
    bloc((-11), (-15), 11, 16);
    bloc((-7), (-11), 7, 12, fond);
    bloc((-7), 7, 7, 12);
    $appel(trait, null, [(-17), 17, 17, (-17)], {'w': 3.5});
  } else if ($egal(cle, "faim")) {
    forme(...$iter((() => { const $r25 = []; for (const $x27 of $iter($py.range(13))) { let i; i = $x27; for (const $x26 of $iter([$mul(16, math.cos(($mul(i, math.pi) / 12))), $add(2, $mul(14, math.sin(($mul(i, math.pi) / 12))))])) { let v; v = $x26; $r25.push(v); } } return $r25; })()));
    $appel(trait, null, [(-6), (-4), (-10), (-15)], {'w': 2.5});
    $appel(trait, null, [4, (-4), 9, (-15)], {'w': 2.5});
    $appel(trait, null, [(-4), 8, 4, 8], {'f': fond, 'w': 2});
  } else if ($egal(cle, "colere")) {
    forme(0, (-18), 6, (-7), 17, (-10), 11, 1, 17, 11, 5, 8, 0, 18, (-6), 8, (-17), 11, (-11), 1, (-17), (-10), (-6), (-7));
    bloc((-2), (-9), 2, 3, fond);
    disque(0, 7, 2.3, fond);
  } else if ($egal(cle, "autoroutes")) {
    forme((-18), 17, (-4), (-16), 4, (-16), 18, 17);
    for (const $x28 of $iter([[(-13), (-9)], [(-5), 1], [6, 15]])) {
      const $v29 = $deplier($x28, 2);
      b = $v29[0];
      b2 = $v29[1];
      $appel(trait, null, [0, b, 0, b2], {'f': fond, 'w': 2});
    }
  } else if ($egal(cle, "barrage")) {
    forme((-19), (-12), 19, (-12), 12, 9, (-12), 9);
    for (const $x30 of $iter([(-9), 0, 9])) {
      a = $x30;
      bloc($moins(a, 1.5), (-6), $add(a, 1.5), 4, fond);
    }
    $methode(cv, 'create_line', [...$iter(pts([(-19), 14, (-10), 10, 0, 15, 10, 10, 19, 14]))], {'smooth': true, 'fill': c, 'width': $mul(3, k), 'tags': tags});
  } else if ($egal(cle, "tgv")) {
    forme((-19), 7, (-19), (-8), 2, (-8), 13, (-3), 19, 7);
    bloc((-15), (-4), (-9), 0, fond);
    bloc((-6), (-4), 0, 0, fond);
    $appel(forme, null, [4, (-4), 9, (-2), 11, 1, 4, 1], {'f': fond});
    $appel(trait, null, [(-19), 12, 19, 12], {'w': 2.5});
  } else if ($egal(cle, "canal")) {
    forme((-18), 4, 18, 4, 12, 13, (-13), 13);
    for (const $x32 of $iter([[(-12), (-3)], [(-4), (-3)], [4, (-3)], [(-8), (-10)], [0, (-10)]])) {
      const $v33 = $deplier($x32, 2);
      a = $v33[0];
      b = $v33[1];
      bloc(a, b, $add(a, 7), $add(b, 6));
    }
    $appel(trait, null, [(-18), 17, 18, 17], {'w': 2.5});
  } else if ($egal(cle, "ville")) {
    for (const $x34 of $iter([[(-17), 14], [(-9), 26], [(-1), 19], [7, 31]])) {
      const $v35 = $deplier($x34, 2);
      a = $v35[0];
      h = $v35[1];
      bloc(a, $moins(15, h), $add(a, 7), 15);
      for (const $x36 of $iter($py.range(1, $quotient(h, 6)))) {
        b = $x36;
        bloc($add(a, 2.5), $moins($add($moins(15, h), $mul(6, b)), 3), $add(a, 4.5), $moins($add($moins(15, h), $mul(6, b)), 1), fond);
      }
    }
  } else if ($egal(cle, "nucleaire")) {
    for (const $x37 of $iter([[(-9), 1.0], [10, 0.8]])) {
      const $v38 = $deplier($x37, 2);
      a = $v38[0];
      t = $v38[1];
      forme($moins(a, $mul(9, t)), 16, $moins(a, $mul(5, t)), 2, $moins(a, $mul(6.5, t)), $mul((-8), t), $add(a, $mul(6.5, t)), $mul((-8), t), $add(a, $mul(5, t)), 2, $add(a, $mul(9, t)), 16);
    }
    for (const $x39 of $iter([[(-9), (-13), 4], [(-4), (-16), 5], [10, (-12), 3.5], [14, (-15), 4]])) {
      const $v40 = $deplier($x39, 3);
      a = $v40[0];
      b = $v40[1];
      q = $v40[2];
      disque(a, b, q);
    }
  } else if ($egal(cle, "charbon")) {
    forme((-15), (-2), 15, (-2), 10, 10, (-10), 10);
    for (const $x41 of $iter([[(-8), (-5), 5], [1, (-8), 6], [9, (-5), 4.5]])) {
      const $v42 = $deplier($x41, 3);
      a = $v42[0];
      b = $v42[1];
      q = $v42[2];
      disque(a, b, q);
    }
    for (const $x43 of $iter([(-6), 6])) {
      a = $x43;
      disque(a, 13, 4);
      disque(a, 13, 1.5, fond);
    }
  } else if ($egal(cle, "offshore")) {
    bloc((-16), (-1), 16, 4);
    for (const $x44 of $iter([(-11), 8])) {
      a = $x44;
      bloc(a, 4, $add(a, 3), 16);
    }
    $appel(trait, null, [(-4), (-1), 0, (-17), 4, (-1)], {'w': 2.5});
    $appel(trait, null, [(-2.5), (-8), 2.5, (-8)], {'w': 2});
    disque(12, (-10), 3);
    $appel(trait, null, [12, (-7), 12, (-1)], {'w': 2});
    $appel(trait, null, [(-19), 17, 19, 17], {'w': 2.5});
  } else if ($egal(cle, "front")) {
    $appel(trait, null, [(-11), 16, 8, (-10)], {'w': 4});
    forme(2, (-16), 17, (-9), 12, 3, 4, (-3));
    bloc(9, 8, 17, 16);
    $appel(disque, null, [13, 8, 4], {'ry': 1.8});
    $appel(disque, null, [13, 8, 2, fond], {'ry': 0.9});
  } else if ($egal(cle, "usines")) {
    for (const $x45 of $iter([(-14), (-5), 4])) {
      b = $x45;
      for (const $x46 of $iter([(-17), (-5), 7])) {
        a = $x46;
        if (((b < 4) || !$egal(a, 7))) {
          bloc(a, b, $add(a, 10), $add(b, 7));
        }
      }
    }
    $appel(trait, null, [12, 6, 12, 15], {'w': 3});
    forme(6, 12, 18, 12, 12, 18);
  } else if ($egal(cle, "irrigation")) {
    forme(0, (-17), 8, (-4), (-8), (-4));
    disque(0, (-2), 8.5);
    for (const $x47 of $iter([(-15), 0, 15])) {
      a = $x47;
      $appel(trait, null, [a, 11, $moins(a, 3), 17], {'w': 2});
      $appel(trait, null, [a, 11, $add(a, 3), 17], {'w': 2});
    }
    $appel(trait, null, [(-18), 10, 18, 10], {'w': 2});
  } else if ($egal(cle, "pesticides")) {
    forme((-18), (-3), 2, (-3), 12, (-8), 14, 0, 2, 4, (-14), 4);
    bloc((-8), (-11), 4, (-8));
    bloc((-3), (-11), (-1), 0);
    for (const $x48 of $iter([[(-12), 9], [(-5), 12], [2, 9], [(-9), 16], [(-1), 17], [7, 14]])) {
      const $v49 = $deplier($x48, 2);
      a = $v49[0];
      b = $v49[1];
      disque(a, b, 1.7);
    }
  } else if ($egal(cle, "ogm")) {
    for (const $x50 of $iter($py.range(9))) {
      i = $x50;
      b = $add((-16), $mul(4, i));
      a = $mul(9, math.sin($mul(i, 0.8)));
      $appel(trait, null, [(-a), b, a, b], {'w': 1.8});
      disque((-a), b, 2.3);
      disque(a, b, 2.3);
    }
  } else if ($egal(cle, "fusee")) {
    forme(0, (-19), 6, (-9), 6, 7, (-6), 7, (-6), (-9));
    disque(0, (-6), 2.8, fond);
    forme((-6), 0, (-12), 9, (-6), 7);
    forme(6, 0, 12, 9, 6, 7);
    forme((-4), 9, 4, 9, 0, 18);
  } else if ($egal(cle, "ia")) {
    bloc((-11), (-11), 11, 11);
    bloc((-6), (-6), 6, 6, fond);
    disque(0, 0, 3);
    for (const $x51 of $iter([(-7), 0, 7])) {
      v = $x51;
      for (const $x52 of $iter([[v, (-17), v, (-11)], [v, 11, v, 17], [(-17), v, (-11), v], [11, v, 17, v]])) {
        const $v53 = $deplier($x52, 4);
        a = $v53[0];
        b = $v53[1];
        a2 = $v53[2];
        b2 = $v53[3];
        $appel(trait, null, [a, b, a2, b2], {'w': 2});
      }
    }
  } else if ($egal(cle, "fusion")) {
    disque(0, 0, 5);
    for (const $x54 of $iter([0, 60, 120])) {
      t = $x54;
      f = math.radians(t);
      q = [];
      for (const $x55 of $iter($py.range(25))) {
        i = $x55;
        u = ($mul(i, math.pi) / 12);
        q = $iadd(q, [$moins($mul($mul(17, math.cos(u)), math.cos(f)), $mul($mul(6, math.sin(u)), math.sin(f))), $add($mul($mul(17, math.cos(u)), math.sin(f)), $mul($mul(6, math.sin(u)), math.cos(f)))]);
      }
      $appel(trait, null, [...$iter(q)], {'w': 2});
    }
  } else if ($egal(cle, "ozone")) {
    disque(0, 6, 9);
    for (const $x56 of $iter([13, 18])) {
      q = $x56;
      $methode(cv, 'create_arc', [...$iter(pts([(-q), $moins(6, q), q, $add(6, q)]))], {'start': 20, 'extent': 140, 'style': "arc", 'outline': c, 'width': $mul(3, k), 'tags': tags});
    }
  } else if ($egal(cle, "taxe")) {
    disque((-6), 2, 11);
    disque(6, 2, 11);
    disque(0, (-5), 11);
    $appel(trait, null, [5, (-5), 1, (-7), (-4), (-3), (-4), 3, 1, 7, 5, 5], {'f': fond, 'w': 2.5});
    $appel(trait, null, [(-7), (-1.5), 2, (-1.5)], {'f': fond, 'w': 2});
    $appel(trait, null, [(-7), 2.5, 2, 2.5], {'f': fond, 'w': 2});
  } else if ($egal(cle, "reparation")) {
    $appel(trait, null, [(-11), 13, 7, (-5)], {'w': 6});
    disque(9, (-7), 8);
    $appel(forme, null, [8, (-8), 12, (-19), 21, (-10)], {'f': fond});
    disque((-11), 13, 1.8, fond);
  } else if ($egal(cle, "circulaire")) {
    for (const $x58 of $iter([0, 180])) {
      d = $x58;
      $methode(cv, 'create_arc', [...$iter(pts([(-14), (-14), 14, 14]))], {'start': $add(d, 25), 'extent': 135, 'style': "arc", 'outline': c, 'width': $mul(5, k), 'tags': tags});
    }
    forme(14, 3, 6, (-6), 20, (-7));
    forme((-14), (-3), (-6), 6, (-20), 7);
    disque(0, 0, 4);
  } else if ($egal(cle, "rationnement")) {
    forme((-17), (-10), 17, (-10), 17, (-3), 14, 0, 17, 3, 17, 10, (-17), 10, (-17), 3, (-14), 0, (-17), (-3));
    $appel(trait, null, [5, (-7), 5, 7], {'f': fond, 'w': 1.5, 'dash': [2, 3]});
    for (const $x60 of $iter([(-4), 0, 4])) {
      b = $x60;
      $appel(trait, null, [(-9), b, 0, b], {'f': fond, 'w': 1.8});
    }
  } else if ($egal(cle, "quatre")) {
    bloc((-15), (-12), 15, 15);
    bloc((-12), (-5), 12, 12, fond);
    for (const $x61 of $iter([(-8), 8])) {
      a = $x61;
      $appel(trait, null, [a, (-16), a, (-10)], {'w': 3});
    }
    $appel(trait, null, [3, 10, 3, (-3), (-5), 6, 7, 6], {'w': 2.5});
  } else if ($egal(cle, "publicite")) {
    bloc((-15), (-13), 15, 6);
    bloc((-11), (-9), 11, 2, fond);
    for (const $x62 of $iter([(-8), 8])) {
      a = $x62;
      bloc($moins(a, 1.5), 6, $add(a, 1.5), 16);
    }
    $appel(trait, null, [(-17), 9, 17, (-16)], {'w': 3.5});
  } else if ($egal(cle, "bio")) {
    forme((-13), 11, (-14), (-4), (-4), (-14), 15, (-15), 13, 4, 3, 12);
    $appel(trait, null, [(-17), 16, 8, (-8)], {'f': fond, 'w': 2.2});
    $appel(trait, null, [(-17), 16, (-12), 11], {'w': 2.5});
  } else if ($egal(cle, "muraille")) {
    for (const $x63 of $iter([[(-15), 9], [(-8), 13], [0, 17], [8, 13], [15, 9]])) {
      const $v64 = $deplier($x63, 2);
      a = $v64[0];
      h = $v64[1];
      forme(a, $moins($moins(9, h), 8), $add(a, 5), 9, $moins(a, 5), 9);
      bloc($moins(a, 1), 8, $add(a, 1), 13);
    }
    $appel(trait, null, [(-19), 15, 19, 15], {'w': 3});
  } else if ($egal(cle, "metro")) {
    forme((-12), 10, (-12), (-11), (-7), (-16), 7, (-16), 12, (-11), 12, 10);
    bloc((-8), (-10), 8, 0, fond);
    disque((-6), 5, 2, fond);
    disque(6, 5, 2, fond);
    $appel(trait, null, [(-8), 11, (-13), 17], {'w': 2.5});
    $appel(trait, null, [8, 11, 13, 17], {'w': 2.5});
  } else if ($egal(cle, "solaire")) {
    disque(10, (-11), 5);
    for (const $x65 of $iter([150, 180, 210, 90, 120])) {
      t = $x65;
      f = math.radians(t);
      $appel(trait, null, [$add(10, $mul(7.5, math.cos(f))), $add((-11), $mul(7.5, math.sin(f))), $add(10, $mul(10.5, math.cos(f))), $add((-11), $mul(10.5, math.sin(f)))], {'w': 1.8});
    }
    forme((-12), (-4), 10, 1, 7, 15, (-19), 9);
    $appel(trait, null, [(-14), 0, 9, 6], {'f': fond, 'w': 1.3});
    $appel(trait, null, [(-17), 5, 8, 11], {'f': fond, 'w': 1.3});
    $appel(trait, null, [(-5), (-2), (-10), 11], {'f': fond, 'w': 1.3});
    $appel(trait, null, [3, 0, (-1), 13], {'f': fond, 'w': 1.3});
  } else if ($egal(cle, "captage")) {
    for (const $x66 of $iter([[(-9), (-9), 6], [0, (-12), 7], [9, (-9), 6]])) {
      const $v67 = $deplier($x66, 3);
      a = $v67[0];
      b = $v67[1];
      q = $v67[2];
      disque(a, b, q);
    }
    bloc((-10), (-10), 10, (-4));
    $appel(trait, null, [0, (-1), 0, 8], {'w': 3.5});
    forme((-6), 6, 6, 6, 0, 13);
    $appel(trait, null, [(-17), 16, 17, 16], {'w': 3});
  } else if ($egal(cle, "steak")) {
    $appel(disque, null, [(-4), (-4), 12], {'ry': 9});
    disque((-7), (-5), 3, fond);
    $appel(trait, null, [4, 1, 14, 9], {'w': 5});
    disque(15, 8, 3);
    disque(12, 12, 3);
    $appel(trait, null, [(-15), 15, 4, 15], {'w': 2});
  } else if ($egal(cle, "pont")) {
    $methode(cv, 'create_arc', [...$iter(pts([(-15), (-18), 15, 12]))], {'start': 0, 'extent': 180, 'style': "arc", 'outline': c, 'width': $mul(3, k), 'tags': tags});
    forme(...$iter((() => { const $r69 = []; for (const $x71 of $iter($py.range(13))) { let i; i = $x71; for (const $x70 of $iter([$mul(15, math.cos($add(math.pi, ($mul(i, math.pi) / 12)))), $add((-3), $mul(15, math.sin($add(math.pi, ($mul(i, math.pi) / 12)))))])) { let v; v = $x70; $r69.push(v); } } return $r69; })()));
    for (const $x72 of $iter([(-14), 0, 14])) {
      a = $x72;
      $appel(trait, null, [a, (-3), $mul(a, 0.35), 7], {'w': 1.5});
    }
    bloc((-7), 7, 7, 17);
  } else if ($egal(cle, "ecole")) {
    forme(0, (-4), (-18), (-9), (-18), 11, 0, 16);
    forme(0, (-4), 18, (-9), 18, 11, 0, 16);
    $appel(trait, null, [0, (-4), 0, 16], {'f': fond, 'w': 2});
    for (const $x73 of $iter([(-1), 4])) {
      b = $x73;
      $appel(trait, null, [(-14), $moins(b, 1.5), (-4), $add(b, 1.5)], {'f': fond, 'w': 1.5});
      $appel(trait, null, [14, $moins(b, 1.5), 4, $add(b, 1.5)], {'f': fond, 'w': 1.5});
    }
  } else if ($egal(cle, "filles")) {
    forme(0, (-17), 19, (-9), 0, (-1), (-19), (-9));
    forme((-10), (-3), 0, 2, 10, (-3), 10, 6, 0, 11, (-10), 6);
    $appel(trait, null, [16, (-9), 16, 5], {'w': 2});
    disque(16, 7, 2.5);
  } else if ($egal(cle, "enfant")) {
    personne((-11), 3, 1.2);
    personne(11, 3, 1.2);
    personne(0, 10, 0.65);
    $appel(trait, null, [(-6), (-15), 0, (-18), 0, (-8)], {'w': 2.5});
  } else if ($egal(cle, "rome")) {
    bloc((-12), (-16), 12, 16);
    $appel(trait, null, [(-7), 9, (-3), 3, 2, (-6), 5, (-9), 8, 7], {'f': fond, 'w': 2.2});
    $appel(trait, null, [(-8), (-12), 3, (-12)], {'f': fond, 'w': 2});
    $appel(trait, null, [(-8), 12, 8, 12], {'f': fond, 'w': 1.5});
  } else if ($egal(cle, "jeux")) {
    bloc((-18), 6, (-6), 16);
    bloc((-6), (-1), 6, 16);
    bloc(6, 9, 18, 16);
    personne(0, (-9), 0.9);
    $appel(trait, null, [(-1), 5, 1, 3, 1, 12], {'f': fond, 'w': 2});
  } else if ($egal(cle, "internet")) {
    q = [[0, 0], [(-13), (-9)], [12, (-11)], [(-14), 9], [13, 9], [0, (-15)], [0, 15]];
    for (const $x74 of $iter($tranche(q, 1, null, null))) {
      const $v75 = $deplier($x74, 2);
      a = $v75[0];
      b = $v75[1];
      $appel(trait, null, [0, 0, a, b], {'w': 1.8});
    }
    $appel(trait, null, [(-13), (-9), 0, (-15), 12, (-11), 13, 9, 0, 15, (-14), 9, (-13), (-9)], {'w': 1.3});
    for (const $x76 of $iter($py.enumerate(q))) {
      const $v77 = $deplier($x76, 2);
      i = $v77[0];
      const $v78 = $deplier($v77[1], 2);
      a = $v78[0];
      b = $v78[1];
      disque(a, b, ($vrai(i) ? 3.2 : 5));
    }
  } else if ($egal(cle, "dette")) {
    for (const $x79 of $iter([[(-10), 5], [2, 3], [13, 1]])) {
      const $v80 = $deplier($x79, 2);
      a = $v80[0];
      n = $v80[1];
      for (const $x81 of $iter($py.range(n))) {
        i = $x81;
        $appel(disque, null, [a, $moins(13, $mul(5.5, i)), 6], {'ry': 2.7});
        $appel(disque, null, [a, $moins(12, $mul(5.5, i)), 4, fond], {'ry': 1.2});
      }
    }
    $appel(trait, null, [2, (-13), 8, (-6), 16, (-2)], {'w': 2});
  } else if ($egal(cle, "chomage")) {
    personne((-7), 1, 1.4);
    $appel(trait, null, [6, (-10), 18, 6], {'w': 3});
    $appel(trait, null, [18, (-10), 6, 6], {'w': 3});
  } else if ($egal(cle, "accident")) {
    disque(0, 0, 17);
    for (const $x82 of $iter([90, 210, 330])) {
      t = $x82;
      q = [0, 0];
      for (const $x83 of $iter($py.range((-3), 4))) {
        i = $x83;
        f = math.radians($add(t, $mul(i, 10)));
        q = $iadd(q, [$mul(14, math.cos(f)), $mul((-14), math.sin(f))]);
      }
      $appel(forme, null, [...$iter(q)], {'f': fond});
    }
    disque(0, 0, 4.5);
    disque(0, 0, 2.8, fond);
  } else if ($egal(cle, "maree")) {
    forme((-17), (-4), 13, (-4), 8, 5, (-12), 5);
    bloc(4, (-12), 9, (-4));
    $methode(cv, 'create_line', [...$iter(pts([(-19), 10, (-9), 7, 0, 11, 9, 7, 19, 10]))], {'smooth': true, 'fill': c, 'width': $mul(3, k), 'tags': tags});
    $appel(disque, null, [(-4), 15, 11], {'ry': 2.5});
    $appel(disque, null, [11, 16, 5], {'ry': 1.7});
  }
  return null;
}, ['cv', 'cle', 'x', 'y', 'k', 'c', 'fond', 'tags']);
return {PARENTS, dessiner};
})();

$modules['jeu.paysage'] = (() => {
const melange = $fonction(function (c1, c2, x) {
  let a, b;
  x = $py.max(0.0, $py.min(1.0, x));
  const $v5 = $deplier((() => { const $r3 = []; for (const $x4 of $iter([c1, c2])) { let c; c = $x4; $r3.push($py.tuple((() => { const $r1 = []; for (const $x2 of $iter([1, 3, 5])) { let i; i = $x2; $r1.push($py.int($tranche(c, i, $add(i, 2), null), 16)); } return $r1; })())); } return $r3; })(), 2);
  a = $v5[0];
  b = $v5[1];
  return $modulo("#%02x%02x%02x", $py.tuple((() => { const $r6 = []; for (const $x7 of $iter($py.zip(a, b))) { let u, v; const $v8 = $deplier($x7, 2); u = $v8[0]; v = $v8[1]; $r6.push($py.round($add(u, $mul($moins(v, u), x)))); } return $r6; })()));
  return null;
}, ['c1', 'c2', 'x']);
const etat_du_monde = $fonction(function (valeur, leviers = null) {
  let noms;
  noms = $dico([["pollution", "persistent_pollution_index"], ["services", "service_output"], ["services_hab", "service_output_per_capita"], ["industrie", "industrial_output"], ["nourriture", "food_per_capita"], ["population", "population"], ["industrie_hab", "industrial_output_per_capita"], ["ressources", "fraction_of_resources_remaining"], ["vierges", "potentially_arable_land"]]);
  return $dico([...$paires($dico((() => { const $r9 = []; for (const $x10 of $iter($m(noms, 'items', [], null))) { let k, v; const $v11 = $deplier($x10, 2); k = $v11[0]; v = $v11[1]; $r9.push([k, valeur(v)]); } return $r9; })())), ["leviers", $ou(leviers, () => $dico([]))]]);
  return null;
}, ['valeur', 'leviers']);
return {etat_du_monde, melange};
})();

$modules['jeu.panorama'] = (() => {
const Paysage = $modules['jeu.paysage'].Paysage;
const etat_du_monde = $modules['jeu.paysage'].etat_du_monde;
const DOSSIER = $modules['jeu.photos'].DOSSIER;
const Image = $modules['jeu.photos'].Image;
const ImageOps = $modules['jeu.photos'].ImageOps;
const ImageTk = $modules['jeu.photos'].ImageTk;
let FONDU;
FONDU = 1.2;
const lieu = $fonction(function (etat, avant = null) {
  let s;
  s = $fonction((nom, seuil) => $mul(seuil, ($egal(nom, avant) ? 0.92 : 1)), ['nom', 'seuil']);
  if (($get(etat, "nourriture") < ($egal(avant, "desert") ? 245 : 230))) {
    return "desert";
  }
  if (($get(etat, "pollution") > s("smog", 10))) {
    return "smog";
  }
  if (($get(etat, "pollution") > s("usines", 4))) {
    return "usines";
  }
  if (($py.sum($m($get(etat, "leviers"), 'values', [], null)) >= 5)) {
    return "durable";
  }
  return (($get(etat, "industrie_hab") > s("ville", 230)) ? "ville" : "campagne");
  return null;
}, ['etat', 'avant']);
return {FONDU, lieu};
})();

$modules['jeu.tutoriel'] = (() => {
const CARTES = $modules['jeu.cartes'].CARTES;
const PartieCartes = $modules['jeu.cartes'].PartieCartes;
let SCENE;
SCENE = [262, 76, 900, 470];
let INDICATEURS;
INDICATEURS = [912, 76, 1268, 403];
let SOUTIEN;
SOUTIEN = [258, 6, 690, 58];
let CAMP;
CAMP = [698, 6, 930, 58];
let LEVIERS;
LEVIERS = [12, 76, 250, 558];
let MAIN;
MAIN = [128, 576, 1150, 774];
let FIN;
FIN = [1154, 690, 1272, 772];
let MENACES;
MENACES = [262, 478, 652, 558];
let TOUJOURS;
TOUJOURS = [652, 478, 900, 558];
let PLUS;
PLUS = [213, 80, 246, 556];
let DROITE;
DROITE = [912, 410, 1268, 558];
let RECOMPENSE;
RECOMPENSE = [128, 583, 1146, 772];
let PAQUET;
PAQUET = [8, 738, 122, 772];
const donner = $fonction(function (p, cle) {
  let pile;
  if ($dans(cle, $attr(p, 'main'))) {
    return null;
  }
  for (const $x1 of $iter([$attr(p, 'pioche'), $attr(p, 'defausse')])) {
    pile = $x1;
    if ($dans(cle, pile)) {
      $m(pile, 'remove', [cle], null);
      break;
    }
  }
  $m($attr(p, 'main'), 'append', [cle], null);
  return null;
}, ['p', 'cle']);
const main_de_depart = $fonction(function (p) {
  let cle;
  p.pioche = $iadd($attr(p, 'pioche'), $attr(p, 'main'));
  p.main = [];
  for (const $x2 of $iter(["discours", "consigne", "filtres", "autoroutes", "ecole"])) {
    cle = $x2;
    donner(p, cle);
  }
  p.soutien = $py.max($attr(p, 'soutien'), 5);
  return null;
}, ['p']);
const offrir = $fonction(function (p, cle, soutien) {
  donner(p, cle);
  p.soutien = $py.max($attr(p, 'soutien'), soutien);
  return null;
}, ['p', 'cle', 'soutien']);
let ETAPES;
ETAPES = [$py.dict(new $Cles({'titre': "Bienvenue", 'bulle': [400, 200], 'largeur': 480, 'texte': "Vous gouvernez le monde de 1970 à 2100. Votre but : arriver en 2100 sans effondrement, avec des habitants qui vivent bien et longtemps.\n\nCe monde n'est pas un décor : il est calculé, tour après tour, par un vrai modèle scientifique, World3. Ce tutoriel joue avec vous les premiers tours.", 'preparer': main_de_depart})), $py.dict(new $Cles({'titre': "Un modèle, un livre", 'bulle': [400, 170], 'largeur': 480, 'texte': "World3 a été construit au MIT pour le Club de Rome. Ses résultats ont fait le tour du monde avec un livre :\n\nDonella Meadows, Dennis Meadows, Jørgen Randers et William Behrens, « The Limits to Growth », 1972 (en français : « Halte à la croissance ? »).\n\nSa question : que devient une croissance sans fin sur une planète finie ? Population, industrie, nourriture, ressources et pollution y agissent les unes sur les autres, souvent avec des décennies de retard. Le jeu utilise la version de 2004 du modèle."})), $py.dict(new $Cles({'titre': "Ce qui est calculé, ce qui est joué", 'bulle': [400, 190], 'largeur': 480, 'texte': "Le modèle calcule les courbes : vos cartes changent ses réglages ou ses stocks, et il en tire les conséquences. Rien n'est écrit d'avance.\n\nLe soutien politique, les deux camps, les crises et le score sont des règles du jeu, inventées pour vous donner des choix.\n\nEt ce n'est pas une prévision : World3 traite le monde comme un seul bloc, sans pays ni inégalités. Il sert à comprendre des mécanismes, pas à annoncer une date."})), $py.dict(new $Cles({'titre': "Le monde", 'zones': [SCENE], 'bulle': [440, 584], 'texte': "Au centre, la photo montre l'état du monde : elle change quand il prospère, se pollue ou manque de nourriture.\nLes cinq courbes racontent le siècle : population, nourriture, industrie, ressources, pollution."})), $py.dict(new $Cles({'titre': "Les indicateurs", 'zones': [INDICATEURS], 'bulle': [470, 584], 'texte': "À droite, les chiffres clés. Vert : ça va. Orange : attention. Rouge et encadré : danger.\nCliquez sur un indicateur pour voir sa courbe, comparée au monde où personne n'agit ; la touche C ramène ensuite au paysage."})), $py.dict(new $Cles({'titre': "Le soutien politique", 'zones': [SOUTIEN], 'bulle': [262, 80], 'texte': "Le soutien politique, c'est le crédit que vous accordent les électeurs : chaque carte coûte le chiffre écrit dans son rond jaune.\nÀ chaque tour, vous recevez du soutien, d'autant plus que le bien-être est élevé, et vous payez l'entretien de vos programmes. On ne garde que 5 points d'un tour à l'autre : inutile d'économiser."})), $py.dict(new $Cles({'titre': "Voir avant de jouer", 'zones': [MAIN, INDICATEURS], 'bulle': [470, 230], 'texte': "Passez la souris sur « École obligatoire », sans cliquer. Le jeu essaie la carte dans World3 et montre tout ce qu'elle changerait.\nVert, c'est mieux ; rouge, c'est pire ; bleu, cela dépend de votre situation. L'écart de soutien s'affiche en haut, à gauche du rond jaune.\nLa carte dit services et industrie, mais d'autres valeurs bougent aussi : dans ce monde, tout se tient."})), $py.dict(new $Cles({'titre': "Jouer une carte", 'zones': [MAIN], 'bulle': [440, 300], 'seule': "discours", 'attendre': $fonction((ui, p) => !$dans("discours", $attr(p, 'main')), ['ui', 'p']), 'texte': "Voici votre main. Jouez « Discours radio » : elle ne coûte rien et rapporte 2 soutien.\nCliquez sur la carte, ou tapez son numéro (en haut à droite de la carte). Ce qui a changé reste encadré un instant."})), $py.dict(new $Cles({'titre': "Les leviers", 'zones': [LEVIERS, MAIN], 'bulle': [470, 250], 'seule': "consigne", 'attendre': $fonction((ui, p) => ($py.sum($m($attr(p, 'niveaux'), 'values', [], null)) > 0), ['ui', 'p']), 'texte': "À gauche, les six leviers d'action sur le monde. Jouez « Tri et consigne » : le Recyclage monte d'un cran. Son effet sur les ressources est lent : l'écran l'annonce par « peu à peu ».\nAttention, un cran se paie aussi à chaque tour (« −1/tour ») : on ne peut pas tout financer."})), $py.dict(new $Cles({'titre': "Deux camps", 'zones': [CAMP, MAIN], 'bulle': [470, 250], 'texte': "Chaque tour, la première carte Croissance ou Écologie fixe le camp du tour. Vous avez joué une carte Écologie, alors les cartes Croissance (comme « Autoroutes ») sont grisées jusqu'au tour prochain.\nAttention, sans Croissance pendant 3 tours, les électeurs se fâchent : le chômage arrive dans votre deck, et ils imposent une relance qui pollue de plus en plus. Mieux vaut choisir sa croissance, la moins polluante possible, que la subir."})), $py.dict(new $Cles({'titre': "Finir le tour", 'zones': [FIN], 'bulle': [740, 330], 'attendre': $fonction((ui, p) => !$egal($attr(p, 'phase'), "main"), ['ui', 'p']), 'texte': "Vous pouvez encore jouer « Filtres industriels » (Dépollution) si votre soutien suffit.\nPuis cliquez sur FIN DU TOUR (ou Espace). Les cartes non jouées vont à la défausse ; vous en piocherez 5 nouvelles."})), $py.dict(new $Cles({'titre': "Le temps passe", 'zones': [SCENE], 'bulle': [470, 584], 'attendre': $fonction((ui, p) => !$egal($attr(p, 'phase'), "monde"), ['ui', 'p']), 'texte': "Cinq ans passent sous vos yeux. Espace accélère.\nSi le monde va mal pendant ces années (famine, smog, pénurie…), il glisse des crises dans votre paquet."})), $py.dict(new $Cles({'titre': "Renforcer son paquet", 'zones': [RECOMPENSE, INDICATEURS], 'bulle': [440, 250], 'attendre': $fonction((ui, p) => $egal($attr(p, 'phase'), "main"), ['ui', 'p']), 'texte': "Choisissez une carte : vous l'aurez en main dès le prochain tour, puis elle reviendra avec votre paquet. Prenez le temps de regarder l'état du monde : survolez une carte, et l'écran montre ce qu'elle changerait. Vous pouvez aussi ne rien prendre (+1 soutien) : un paquet court ramène plus souvent vos meilleures cartes."})), $py.dict(new $Cles({'titre': "Prévoir les crises", 'zones': [MENACES], 'bulle': [440, 230], 'texte': "« Si rien ne change » : les crises que World3 prévoit pour les trois prochains tours. Passez la souris sur une case pour lire les crises prévues et leur cause.\nUne crise piochée se paie avec du soutien ; sinon, elle frappe en fin de tour, chacune à sa façon."})), $py.dict(new $Cles({'titre': "Les conditions", 'zones': [MAIN], 'bulle': [440, 250], 'preparer': $fonction((p) => donner(p, "captage"), ['p']), 'texte': "Certaines cartes ne se jouent que dans un certain état du monde : regardez le bandeau « Si … » sur leur photo. Vert, la condition est remplie ; rouge, pas encore.\nLe Captage du carbone, par exemple, ne sert que si la pollution est déjà forte."})), $py.dict(new $Cles({'titre': "Toujours possible", 'zones': [TOUJOURS, PLUS], 'bulle': [300, 230], 'texte': "Même sans la bonne carte, vous pouvez toujours :\n• piocher une carte, pour 2 soutien ;\n• retirer de votre deck une carte inutile, pour de bon, contre +1 soutien (une fois par tour) ;\n• faire monter un levier sans carte : cliquez le petit « + » à droite de son nom, dans la colonne de gauche. C'est cher : 8 soutien, une fois par tour."})), $py.dict(new $Cles({'titre': "Les installations", 'zones': [MAIN], 'bulle': [440, 250], 'attendre': $fonction((ui, p) => $dans("agence", $attr(p, 'installees')), ['ui', 'p']), 'preparer': $fonction((p) => offrir(p, "agence", 6), ['p']), 'texte': "Le tutoriel vous offre une Agence spatiale, et le soutien pour la jouer.\nUne installation reste en jeu et sert une fois par chaque tour, quel que soit le camp. Jouez-la."})), $py.dict(new $Cles({'titre': "Agir", 'zones': [DROITE], 'bulle': [470, 250], 'attendre': $fonction((ui, p) => $dans("agence", $attr(p, 'servies')), ['ui', 'p']), 'texte': "Elle apparaît à droite, au-dessus du journal, avec son prix et ce qu'elle rapporte. Cliquez-la : pour 1 soutien, vous piochez 2 cartes.\nElle resservira à chaque tour."})), $py.dict(new $Cles({'titre': "Les investissements", 'zones': [MAIN], 'bulle': [440, 250], 'preparer': $fonction((p) => donner(p, "secu"), ['p']), 'texte': "Le tutoriel vous montre une Sécurité sociale, à droite de votre main : c'est un investissement, comme le Traité de libre-échange, les Parcs nationaux ou le Fonds souverain.\nCes cartes se paient une fois, puis rapportent 2 ou 3 soutien à chaque tour, jusqu'à la fin. Jouez-les tôt : c'est ce qui paiera vos programmes plus tard."})), $py.dict(new $Cles({'titre': "Les paliers", 'zones': [PAQUET], 'bulle': [140, 520], 'attendre': $fonction((ui, p) => $attr(ui, 'voir_paquet'), ['ui', 'p']), 'texte': "Cliquez sur « Paquet » (ou appuyez sur P) : vous verrez toutes vos cartes, et en bas les paliers.\nLe premier passage d'un palier (vivre 70 ans, une seule planète…) donne un bonus de soutien."})), $py.dict(new $Cles({'titre': "Trois conseils", 'bulle': [270, 584], 'largeur': 740, 'texte': "Ils viennent de milliers de parties simulées.\n• Dosez : sans Écologie, aucune n'a atteint 2100 ; une Croissance peu polluante de temps en temps évite la relance.\n• Agissez tôt : le monde répond avec une vingtaine d'années de retard.\n• Gardez un cap : une ligne claire compte plus que la carte parfaite."})), $py.dict(new $Cles({'titre': "À vous de jouer", 'bulle': [270, 588], 'largeur': 740, 'fin': true, 'texte': "Fermez le paquet avec P. Vous connaissez l'essentiel : continuez cette partie jusqu'en 2100. La touche H rouvre l'aide à tout moment. Bonne chance !"}))];
class Tutoriel extends $Objet {
  __init__() {
    const self = this;
    const $v3 = $deplier([0, (-1)], 2);
    self.etape = $v3[0];
    self.entree = $v3[1];
    return null;
  }
  nouvelle_partie() {
    return $creer(PartieCartes, [1970, 2000000000000.0], {'graine': 7});
    return null;
  }
  get courante() {
    const self = this;
    return $get(ETAPES, $attr(self, 'etape'));
    return null;
  }
  get fin_permise() {
    const self = this;
    return ($attr(self, 'etape') >= $py.next((() => { const $r4 = []; for (const $x5 of $iter($py.enumerate(ETAPES))) { let e, i; const $v6 = $deplier($x5, 2); i = $v6[0]; e = $v6[1]; if ($egal($get(e, "titre"), "Finir le tour")) { $r4.push(i); } } return $r4; })()));
    return null;
  }
  refus_carte(cle) {
    const self = this;
    let seule;
    seule = $m($attr(self, 'courante'), 'get', ["seule"], null);
    if (($vrai(seule) && !$egal(cle, seule))) {
      return ("" + "Le tutoriel attend « " + $format($attr($get(CARTES, seule), 'nom'), "") + " ».");
    }
    if ((!$vrai($attr(self, 'fin_permise')) && $egal($attr($get(CARTES, cle), 'camp'), "croissance"))) {
      return "Pour ce premier tour, le tutoriel vous fait jouer Écologie.";
    }
    return "";
    return null;
  }
  verifier(ui, p) {
    const self = this;
    let e;
    while (true) {
      e = $attr(self, 'courante');
      if (!$egal($attr(self, 'entree'), $attr(self, 'etape'))) {
        self.entree = $attr(self, 'etape');
        if (($vrai($m(e, 'get', ["preparer"], null)) && $egal($attr(p, 'phase'), "main"))) {
          $get(e, "preparer")(p);
        }
      }
      if (($vrai($m(e, 'get', ["attendre"], null)) && $vrai($get(e, "attendre")(ui, p)) && ($attr(self, 'etape') < $moins($py.len(ETAPES), 1)))) {
        self.etape = $iadd($attr(self, 'etape'), 1);
        continue;
      }
      return null;
    }
    return null;
  }
  suivant() {
    const self = this;
    self.etape = $py.min($add($attr(self, 'etape'), 1), $moins($py.len(ETAPES), 1));
    return null;
  }
  dessiner(ui) {
    const self = this;
    let bas, corps, cv, debut, e, fond, i, ombre, r, rang, titre, tour, w, x, x0, x1, y, y0, y1;
    const $v7 = $deplier([$attr(ui, 'cv'), $attr(self, 'courante')], 2);
    cv = $v7[0];
    e = $v7[1];
    for (const $x8 of $iter($m(e, 'get', ["zones", []], null))) {
      const $v9 = $deplier($x8, 4);
      x0 = $v9[0];
      y0 = $v9[1];
      x1 = $v9[2];
      y1 = $v9[3];
      const $v10 = $deplier([$moins(x0, 3), $moins(y0, 3), $add(x1, 3), $add(y1, 3), 16], 5);
      x0 = $v10[0];
      y0 = $v10[1];
      x1 = $v10[2];
      y1 = $v10[3];
      r = $v10[4];
      tour = [$add(x0, r), y0, $moins(x1, r), y0, x1, y0, x1, $add(y0, r), x1, $moins(y1, r), x1, y1, $moins(x1, r), y1, $add(x0, r), y1, x0, y1, x0, $moins(y1, r), x0, $add(y0, r), x0, y0, $add(x0, r), y0];
      $methode(cv, 'create_line', [...$iter(tour)], {'smooth': true, 'width': 6, 'fill': $get($attr(ui, 'couleurs'), "sombre"), 'tags': "tuto"});
      $methode(cv, 'create_line', [...$iter(tour)], {'smooth': true, 'width': 3, 'fill': $get($attr(ui, 'couleurs'), "accent"), 'tags': ["tuto", "tuto_cadre"]});
    }
    debut = $get($ou(cv.find_all(), () => [0]), (-1));
    const $v13 = $deplier($get(e, "bulle"), 2);
    x = $v13[0];
    y = $v13[1];
    w = $m(e, 'get', ["largeur", 400], null);
    titre = $methode(ui, 'titre', [$add(x, 18), $add(y, 22), $get(e, "titre"), 20, $get($attr(ui, 'couleurs'), "accent")], {'ancre': "w"});
    rang = $methode(ui, 'texte', [$moins($add(x, w), 16), $add(y, 22), ("" + $format($add($attr(self, 'etape'), 1), "") + " / " + $format($py.len(ETAPES), "")), 11, $get($attr(ui, 'couleurs'), "doux")], {'ancre': "e"});
    corps = $methode(ui, 'texte', [$add(x, 18), $add(y, 42), $get(e, "texte"), 13], {'largeur': $moins(w, 36)});
    bas = $add($get(cv.bbox(corps), 3), 14);
    if ($vrai($m(e, 'get', ["attendre"], null))) {
      ui.texte($add(x, 18), $add(bas, 15), "À vous : faites-le pour continuer.", 12, $get($attr(ui, 'couleurs'), "accent"), true, "w");
      $methode(ui, 'bouton', [$moins($add(x, w), 150), bas, $moins($add(x, w), 16), $add(bas, 30), "Quitter le tutoriel", $attr(ui, 'fin_tutoriel')], {'taille': 10});
    } else {
      $methode(ui, 'bouton', [$moins($add(x, w), 140), bas, $moins($add(x, w), 16), $add(bas, 30), ($vrai($m(e, 'get', ["fin"], null)) ? "Terminer" : "Suivant →"), ($vrai($m(e, 'get', ["fin"], null)) ? $attr(ui, 'fin_tutoriel') : $attr(ui, 'tutoriel_suivant'))], {'plein': true, 'taille': 12, 'couleur': $get($attr(ui, 'couleurs'), "vert")});
      if (!$vrai($m(e, 'get', ["fin"], null))) {
        $methode(ui, 'bouton', [$add(x, 18), bas, $add(x, 152), $add(bas, 30), "Quitter le tutoriel", $attr(ui, 'fin_tutoriel')], {'taille': 10});
      }
    }
    fond = $methode(ui, 'arrondi', [x, y, $add(x, w), $add(bas, 44), 16], {'fill': $get($attr(ui, 'couleurs'), "panneau"), 'outline': $get($attr(ui, 'couleurs'), "accent"), 'width': 2});
    ombre = $methode(ui, 'arrondi', [$add(x, 6), $add(y, 8), $add($add(x, w), 6), $add(bas, 52), 16], {'fill': $get($attr(ui, 'couleurs'), "fond"), 'outline': ""});
    for (const $x22 of $iter([fond, ombre])) {
      i = $x22;
      $methode(cv, 'itemconfig', [i], {'tags': "tuto"});
    }
    cv.tag_lower(fond, titre);
    cv.tag_lower(ombre, fond);
    for (const $x24 of $iter(cv.find_all())) {
      i = $x24;
      if ((i > debut)) {
        cv.addtag_withtag("tuto", i);
      }
    }
    return null;
  }
}
$classe(Tutoriel);
$fonction(Tutoriel.prototype.__init__, []);
$fonction(Tutoriel.prototype.nouvelle_partie, []);
$fonction(Tutoriel.prototype.refus_carte, ['cle']);
$fonction(Tutoriel.prototype.verifier, ['ui', 'p']);
$fonction(Tutoriel.prototype.suivant, []);
$fonction(Tutoriel.prototype.dessiner, ['ui']);
return {CAMP, DROITE, ETAPES, FIN, INDICATEURS, LEVIERS, MAIN, MENACES, PAQUET, PLUS, RECOMPENSE, SCENE, SOUTIEN, TOUJOURS, Tutoriel, donner, main_de_depart, offrir};
})();

$modules['jeu.interface'] = (() => {
const FOND = '#0b1119';
const PANNEAU = '#17212c';
const PANNEAU2 = '#24323f';
const BORD = '#2f4050';
const TEXTE = '#eaf0f5';
const DOUX = '#93a4b4';
const GRIS = '#6d7d8c';
const BLEU = '#4c9bf0';
const VERT = '#3fb573';
const JAUNE = '#f0b429';
const ROUGE = '#ee6055';
const ORANGE = '#f08a3c';
const POLICE = 'Avenir Next';
const TITRE = 'Avenir Next';
const FIN_OK = '';
const FIN_KO = '';
const COULEURS = $dico([['info', DOUX], ['decision', BLEU], ['attention', ORANGE], ['grave', ROUGE]]);
const VARIABLES = $modules['world3'].VARIABLES;
const simuler = $modules['world3'].simuler;
const VUES_LEVIERS = $modules['jeu.cartes'].VUES_LEVIERS;
const CAMPS = $modules['jeu.cartes'].CAMPS;
const CARTES = $modules['jeu.cartes'].CARTES;
const CONSEIL = $modules['jeu.cartes'].CONSEIL;
const CRISES = $modules['jeu.cartes'].CRISES;
const ENTRETIEN = $modules['jeu.cartes'].ENTRETIEN;
const PALIERS = $modules['jeu.cartes'].PALIERS;
const PATIENCE = $modules['jeu.cartes'].PATIENCE;
const PROGRAMME_ETAT = $modules['jeu.cartes'].PROGRAMME_ETAT;
const RECHERCHES = $modules['jeu.cartes'].RECHERCHES;
const RESERVE_MAX = $modules['jeu.cartes'].RESERVE_MAX;
const PartieCartes = $modules['jeu.cartes'].PartieCartes;
const relance = $modules['jeu.cartes'].relance;
const suites = $modules['jeu.cartes'].suites;
const texte_condition = $modules['jeu.cartes'].texte_condition;
const illustrer = $modules['jeu.dessins'].dessiner;
const NOMS = $modules['jeu.francais'].NOMS;
const UNITES = $modules['jeu.francais'].UNITES;
const Photos = $modules['jeu.photos'].Photos;
const Tutoriel = $modules['jeu.tutoriel'].Tutoriel;
const Panorama = $modules['jeu.panorama'].Panorama;
const etat_du_monde = $modules['jeu.paysage'].etat_du_monde;
const melange = $modules['jeu.paysage'].melange;
const MODES = $modules['jeu.son'].MODES;
const Son = $modules['jeu.son'].Son;
const STYLES = $modules['jeu.styles'].STYLES;
const Toile = $modules['jeu.toile'].Toile;
const EPOQUES = $modules['jeu.regles'].EPOQUES;
const FIN = $modules['jeu.regles'].FIN;
const LEVIERS = $modules['jeu.regles'].LEVIERS;
const RESSOURCES = $modules['jeu.regles'].RESSOURCES;
let H, L;
const $v1 = $deplier([1280, 780], 2);
L = $v1[0];
H = $v1[1];
let SIGNES;
SIGNES = $dico([["info", "·"], ["decision", "✓"], ["attention", "!"], ["grave", "‼"]]);
let FAMILLES;
FAMILLES = $dico([["croissance", "#ff9142"], ["ecologie", "#4ade94"], ["societe", "#45b8ff"], ["politique", "#b48cff"], ["crise", "#ff4d5e"]]);
const alleger = $fonction(function (texte) {
  return $m(re.sub("\\.\\s+", "\n", $m(texte, 'strip', [], null)), 'rstrip', ["."], null);
  return null;
}, ['texte']);
const famille = $fonction(function (carte) {
  return $ou($attr(carte, 'camp'), () => ($dans($attr(carte, 'genre'), FAMILLES) ? $attr(carte, 'genre') : "societe"));
  return null;
}, ['carte']);
let SOMBRE;
SOMBRE = "#140c1e";
let INDICATEURS;
INDICATEURS = [["population", "Population", 1000000000.0, 2, "milliards", null, 0], ["human_welfare_index", "Bien-être humain", 1, 2, "/ 1", [0.65, 0.5], (-1)], ["life_expectancy", "Espérance de vie", 1, 0, "ans", [60, 45], (-1)], ["food_per_capita", "Nourriture / hab.", 1, 0, "kg/an", [300, 230], (-1)], ["industrial_output_per_capita", "Industrie / hab.", 1, 0, "$/an", null, 0], ["service_output_per_capita", "Services / hab.", 1, 0, "$/an", null, 0], ["arable_land", "Terres cultivées", 1000000000.0, 2, "Md ha", null, 0], ["potentially_arable_land", "Terres vierges", 1000000000.0, 2, "Md ha", null, 0], ["fraction_of_resources_remaining", "Ressources restantes", 0.01, 0, "%", [50, 30], (-1)], ["persistent_pollution_index", "Pollution (1970 = 1)", 1, 1, "", [5, 15], 1], ["human_ecological_footprint", "Empreinte écologique", 1, 2, "planètes", [1, 2], 1]];
let MAJEURES;
MAJEURES = [["population", "Population", "#338ced", 10000000000.0, 1000000000.0, 1, "Md"], ["industrial_output", "Industrie", "#e76624", 5000000000000.0, 1000000000000.0, 1, "000 Md$"], ["nonrenewable_resources", "Ressources", "#00a888", null, null, 0, "%"], ["food", "Nourriture", "#d28e05", 6000000000000.0, 1000000000000.0, 1, "Md t"], ["persistent_pollution_index", "Pollution", "#e24d8b", 20, 1, 1, "× 1970"]];
let AIDE;
AIDE = [[["Le but", "Vous gouvernez le monde de votre année de départ jusqu'en 2100. Votre but est d'éviter l'effondrement : la partie s'arrête si la population tombe 40 % sous son maximum. Le score récompense un monde où l'on vit bien et longtemps, sans épuiser la planète."], ["Un tour dure cinq ans", "Au début du tour, vous recevez du soutien politique et piochez cinq cartes. Vous jouez celles que vous voulez, puis vous cliquez sur « Fin du tour » : le monde avance de cinq ans sous vos yeux. Vous choisissez ensuite une carte, en main dès le tour suivant, ou 1 point de soutien à la place. Survolez une carte : l'écran montre ce qu'elle changerait, en vert si c'est mieux, en rouge si c'est pire."], ["Le soutien politique", "Le soutien politique, celui des électeurs, est la seule monnaie du jeu. On l'abrège en « soutien ». Chaque carte coûte le nombre écrit dans son rond jaune. Votre revenu grandit avec le bien-être, mais chaque cran de levier se paie à chaque tour. Vous ne gardez que 5 points d'un tour à l'autre : inutile d'économiser."], ["Croissance ou Écologie", "À chaque tour, vous ne jouez que les cartes d'un seul camp, fixé par la première que vous posez. Les cartes Croissance (orange) donnent du soutien et du confort tout de suite, mais abîment le monde à terme. Les cartes Écologie (vertes) évitent l'effondrement, mais freinent l'économie. Après trois tours sans Croissance, les électeurs envoient une crise Chômage et imposent une relance : industrie et pollution montent de 3 %, puis de plus en plus à chaque tour, jusqu'à 12 % (le double pour la pollution en mode expert). Mieux vaut choisir sa croissance que la subir. La ligne rose d'une carte annonce sa contrepartie ; en bleu, elle freine l'industrie, ce qui a aussi du bon."], ["Les leviers", "Les six leviers, à gauche, agissent sur le monde tant qu'ils restent en place. Une carte « +1 niveau » fait monter un levier d'un cran, et chaque cran coûte du soutien à chaque tour. Le bouton « − » rend le dernier cran. Les recherches mettent une vingtaine d'années à agir : commencez avant 2010."]], [["Les crises", "Quand le monde va mal (famine, smog, pénurie…), des crises entrent dans votre paquet. Une crise piochée se paie avec du soutien ; sinon, elle frappe en fin de tour, chacune à sa façon : vies plus courtes, services en baisse, carte en moins, soutien perdu… Une même crise du monde ne revient pas avant trois tours. Le cadre « Si rien ne change » annonce celles que World3 prévoit pour les trois prochains tours."], ["Les cartes spéciales", "Une carte qui porte un bandeau « Si … » ne se joue que dans cet état du monde. Un investissement se paie une fois, puis rapporte du soutien à chaque tour. Une installation reste en jeu : cliquez-la, à droite, pour agir une fois par tour, quel que soit le camp."], ["Toujours possible", "Sans la bonne carte, vous pouvez toujours piocher une carte pour 2 points de soutien, ou retirer de votre deck une carte inutile, pour de bon, en gagnant 1 point (une fois par tour). Le petit bouton « + » à droite d'un levier lui ajoute un cran sans carte, pour 8 points, une fois par tour."], ["Les paliers", "La première fois que le monde atteint certains seuils (vivre 70 ans, une seule planète…), vous gagnez un bonus de soutien. La touche P les affiche, avec votre paquet."], ["Les commandes", $add("Les touches 1 à 9 jouent ou choisissent une carte. Espace termine le tour, puis accélère le temps. C quitte la courbe d'un indicateur, P montre le paquet, G ouvre l'explorateur de graphiques et H cette aide. F passe en plein écran, Échap en sort", ($vrai(MODES) ? ", M règle le son." : "."))], ["Le modèle", "Le monde est calculé par World3-03, le modèle du livre de Meadows et al., « The Limits to Growth » (1972), mis à jour en 2004. Les cartes modifient ses paramètres ou ses stocks ; le soutien, les crises et le score sont des règles du jeu. World3 explore des dynamiques possibles : ce n'est pas une prévision."]]];
let PUISSANCES;
PUISSANCES = $dico([[(-6), "millionièmes"], [6, "millions"], [9, "milliards"], [12, "milliers de milliards"]]);
let DUREE_ECLAT, MINI_ECLAT;
const $v2 = $deplier([2.5, 1.2], 2);
DUREE_ECLAT = $v2[0];
MINI_ECLAT = $v2[1];
const sans_accent = $fonction(function (t) {
  return $m("", 'join', [(() => { const $r3 = []; for (const $x4 of $iter(unicodedata.normalize("NFD", $m(t, 'lower', [], null)))) { let c; c = $x4; if (!$vrai(unicodedata.combining(c))) { $r3.push(c); } } return $r3; })()], null);
  return null;
}, ['t']);
const nombre = $fonction(function (x, d) {
  return $m(("" + $format(x, ("" + "." + $format(d, "") + "f"))), 'replace', [".", ","], null);
  return null;
}, ['x', 'd']);
const tracer = $fonction(function (cv, boite, annees, serie, fantome, facteur = 1, unite = "", decimales = 2, titre = "", decisions = []) {
  let X, Y, bas, base, brut, c, couleur, dec, gx0, gx1, gy0, gy1, haut, k, larg, nom, pas, pts, t, v, valeurs, vus, x, x0, x1, y0, y1;
  const $v5 = $deplier(boite, 4);
  x0 = $v5[0];
  y0 = $v5[1];
  x1 = $v5[2];
  y1 = $v5[3];
  $methode(cv, 'create_text', [x0, y0], {'text': titre, 'anchor': "nw", 'fill': TEXTE, 'font': [POLICE, 14, "bold"]});
  const $v7 = $deplier([$add(x0, 48), $add(y0, 44), $moins(x1, 14), $moins(y1, 22)], 4);
  gx0 = $v7[0];
  gy0 = $v7[1];
  gx1 = $v7[2];
  gy1 = $v7[3];
  vus = (() => { const $r8 = []; for (const $x9 of $iter($add($py.list(serie), $py.list($tranche(fantome, null, $py.len(serie), null))))) { let v; v = $x9; $r8.push((v / facteur)); } return $r8; })();
  const $v10 = $deplier([$py.max(vus), $py.min(0, $py.min(vus))], 2);
  haut = $v10[0];
  bas = $v10[1];
  haut = ((haut > bas) ? $mul(haut, 1.08) : $add(bas, 1));
  X = $fonction((t) => $add(gx0, $mul(($moins(t, 1900) / 200), $moins(gx1, gx0))), ['t']);
  Y = $fonction((v) => $moins(gy1, $mul(($moins(v, bas) / $moins(haut, bas)), $moins(gy1, gy0))), ['v']);
  brut = ($moins(haut, bas) / 4);
  base = $puissance(10, math.floor(math.log10(brut)));
  pas = $py.next((() => { const $r11 = []; for (const $x12 of $iter([1, 2, 5, 10])) { let m; m = $x12; if (($mul(m, base) >= $mul(brut, 0.8))) { $r11.push($mul(m, base)); } } return $r11; })());
  dec = $py.max(0, (-math.floor($add(math.log10(pas), 1e-09))));
  k = math.ceil((bas / pas));
  while (($mul(k, pas) <= haut)) {
    $methode(cv, 'create_line', [gx0, Y($mul(k, pas)), gx1, Y($mul(k, pas))], {'fill': BORD});
    $methode(cv, 'create_text', [$moins(gx0, 6), Y($mul(k, pas))], {'text': nombre($mul(k, pas), dec), 'anchor': "e", 'fill': DOUX, 'font': [POLICE, 10]});
    k = $iadd(k, 1);
  }
  for (const $x15 of $iter([1900, 1950, 2000, 2050, 2100])) {
    t = $x15;
    $methode(cv, 'create_text', [X(t), $add(gy1, 11)], {'text': t, 'fill': DOUX, 'font': [POLICE, 10]});
  }
  for (const $x17 of $iter($py.sorted($ens((() => { const $r18 = []; for (const $x19 of $iter(decisions)) { let d; d = $x19; $r18.push($get(d, 0)); } return $r18; })())))) {
    t = $x17;
    $methode(cv, 'create_polygon', [X(t), $moins(gy1, 7), $moins(X(t), 4), gy1, $add(X(t), 4), gy1], {'fill': TEXTE, 'outline': ""});
  }
  for (const $x21 of $iter([[$tranche(fantome, null, $py.len(serie), null), GRIS, 2], [serie, BLEU, 3]])) {
    const $v22 = $deplier($x21, 3);
    valeurs = $v22[0];
    couleur = $v22[1];
    larg = $v22[2];
    pts = (() => { const $r23 = []; for (const $x25 of $iter($py.zip(annees, valeurs))) { let t, v; const $v26 = $deplier($x25, 2); t = $v26[0]; v = $v26[1]; for (const $x24 of $iter([X(t), Y((v / facteur))])) { let c; c = $x24; $r23.push(c); } } return $r23; })();
    if (($py.len(pts) >= 4)) {
      $methode(cv, 'create_line', [...$iter(pts)], {'fill': couleur, 'width': larg});
    }
  }
  v = ($get(serie, (-1)) / facteur);
  $methode(cv, 'create_oval', [$moins(X($get(annees, (-1))), 4), $moins(Y(v), 4), $add(X($get(annees, (-1))), 4), $add(Y(v), 4)], {'fill': BLEU, 'outline': PANNEAU, 'width': 2});
  $methode(cv, 'create_text', [x1, y0], {'text': ("" + $format(nombre(v, decimales), "") + " " + $format(unite, "")), 'anchor': "ne", 'fill': TEXTE, 'font': [POLICE, 14, "bold"]});
  for (const $x30 of $iter([[x0, BLEU, "Votre monde"], [$add(x0, 104), GRIS, "Sans action"], [$add(x0, 206), TEXTE, "Vos décisions"]])) {
    const $v31 = $deplier($x30, 3);
    x = $v31[0];
    c = $v31[1];
    nom = $v31[2];
    $methode(cv, 'create_line', [x, $add(y0, 29), $add(x, 14), $add(y0, 29)], {'fill': c, 'width': 3});
    $methode(cv, 'create_text', [$add(x, 19), $add(y0, 29)], {'text': nom, 'anchor': "w", 'fill': DOUX, 'font': [POLICE, 11]});
  }
  return null;
}, ['cv', 'boite', 'annees', 'serie', 'fantome', 'facteur', 'unite', 'decimales', 'titre', 'decisions']);
class Jeu extends $Objet {
  __init__() {
    const self = this;
    let action, k, touche;
    self.racine = tk.Tk();
    $m($attr(self, 'racine'), 'title', ["World3 : le siècle"], null);
    $methode($attr(self, 'racine'), 'configure', [], {'bg': FOND});
    $attr(self, 'racine').minsize(900, 550);
    self.cv = $creer(Toile, [$attr(self, 'racine'), L, H], {'bg': FOND});
    self.photos = $creer(Photos, [], null);
    $methode($attr(self, 'cv'), 'pack', [], {'fill': "both", 'expand': true});
    $attr(self, 'cv').bind("<Configure>", $attr(self, 'redimensionner'));
    self.partie = null;
    const $v36 = $deplier([null, false, false, false], 4);
    self.choisi = $v36[0];
    self.courbes = $v36[1];
    self.voir_paquet = $v36[2];
    self.ecarter = $v36[3];
    const $v37 = $deplier([1970, 2000000000000.0], 2);
    self.epoque = $v37[0];
    self.ressources = $v37[1];
    const $v38 = $deplier([false, 0.0, null, false, $dico([])], 5);
    self.presse = $v38[0];
    self.retard = $v38[1];
    self.explorateur = $v38[2];
    self.voir_aide = $v38[3];
    self._decalages = $v38[4];
    self.son = $creer(Son, [], null);
    self.style = $get(STYLES, 0);
    self.paysage = $creer(Panorama, [$attr(self, 'cv'), $attr(self, 'style')], null);
    self.passe = $appel(simuler, null, [2], {'sorties': $py.list(VARIABLES)});
    for (const $x39 of $iter($m($dico([["<space>", $attr(self, 'espace')], ["c", $attr(self, 'basculer_courbes')], ["p", $attr(self, 'basculer_paquet')], ["g", $attr(self, 'ouvrir_explorateur')], ["h", $attr(self, 'ouvrir_aide')], ["f", $attr(self, 'plein_ecran')], ["<Escape>", $attr(self, 'quitter_plein_ecran')], ["m", $attr(self, 'changer_son')]]), 'items', [], null))) {
      const $v40 = $deplier($x39, 2);
      touche = $v40[0];
      action = $v40[1];
      $attr(self, 'racine').bind(touche, (($d41) => $fonction((_e, a = $d41) => a(), ['_e', 'a']))(action));
    }
    for (const $x42 of $iter($py.range(1, 10))) {
      k = $x42;
      $attr(self, 'racine').bind($py.str(k), (($d43) => $fonction((_e, k = $d43) => self.numero($moins(k, 1)), ['_e', 'k']))(k));
    }
    $attr(self, 'racine').protocol("WM_DELETE_WINDOW", $attr(self, 'quitter'));
    if ($egal($attr($attr(self, 'racine'), 'tk').call("tk", "windowingsystem"), "aqua")) {
      $attr(self, 'racine').createcommand("::tk::mac::Quit", $attr(self, 'quitter'));
    }
    self.accueil();
    const $v44 = $deplier([null, 0.0, null], 3);
    self.eclats = $v44[0];
    self.age = $v44[1];
    self.survol = $v44[2];
    $attr(self, 'racine').after(40, $attr(self, 'tic'));
    return null;
  }
  redimensionner(evt) {
    const self = this;
    if ($vrai($attr(self, 'cv').ajuster($attr(evt, 'width'), $attr(evt, 'height')))) {
      $m($attr($attr(self, 'photos'), 'images'), 'clear', [], null);
      self.redessiner();
    }
    return null;
  }
  redessiner() {
    const self = this;
    ($vrai($attr(self, 'partie')) ? self.dessiner() : self.accueil());
    return null;
  }
  plein_ecran() {
    const self = this;
    $attr(self, 'racine').attributes("-fullscreen", !$vrai($attr(self, 'racine').attributes("-fullscreen")));
    return null;
  }
  quitter_plein_ecran() {
    const self = this;
    if ($vrai($attr(self, 'racine').attributes("-fullscreen"))) {
      $attr(self, 'racine').attributes("-fullscreen", false);
    }
    return null;
  }
  changer_son() {
    const self = this;
    $attr(self, 'son').changer_mode();
    self.redessiner();
    return null;
  }
  quitter() {
    const self = this;
    $attr(self, 'son').fermer();
    $attr(self, 'racine').destroy();
    return null;
  }
  marges() {
    const self = this;
    let m, q;
    m = 3000;
    for (const $x45 of $iter([[(-m), (-m), 0, m], [L, (-m), m, m], [(-m), (-m), m, 0], [(-m), H, m, m]])) {
      q = $x45;
      $methode($attr(self, 'cv'), 'create_rectangle', [...$iter(q)], {'fill': FOND, 'outline': ""});
    }
    return null;
  }
  arrondi(...$a) {
    const $k = $motscles($a);
    let x0 = $a.length > 0 ? $a[0] : $prendre($k, 'x0', null);
    let y0 = $a.length > 1 ? $a[1] : $prendre($k, 'y0', null);
    let x1 = $a.length > 2 ? $a[2] : $prendre($k, 'x1', null);
    let y1 = $a.length > 3 ? $a[3] : $prendre($k, 'y1', null);
    let r = $a.length > 4 ? $a[4] : $prendre($k, 'r', () => 10);
    let options = $dico(Object.entries($k));
    const self = this;
    r = $py.min($mul(1.7, r), ($moins(x1, x0) / 2), ($moins(y1, y0) / 2));
    return $methode($attr(self, 'cv'), 'create_polygon', [$add(x0, r), y0, $add(x0, r), y0, $moins(x1, r), y0, $moins(x1, r), y0, x1, y0, x1, $add(y0, r), x1, $add(y0, r), x1, $moins(y1, r), x1, $moins(y1, r), x1, y1, $moins(x1, r), y1, $moins(x1, r), y1, $add(x0, r), y1, $add(x0, r), y1, x0, y1, x0, $moins(y1, r), x0, $moins(y1, r), x0, $add(y0, r), x0, $add(y0, r), x0, y0], {'smooth': true, ...$objet(options)});
    return null;
  }
  bouton(x0, y0, x1, y1, texte, action, actif = true, plein = false, taille = 13, couleur = null) {
    const self = this;
    let fond, i, r, t;
    couleur = $ou(couleur, () => BLEU);
    fond = (($vrai(plein) && $vrai(actif)) ? couleur : PANNEAU2);
    r = $methode(self, 'arrondi', [x0, y0, x1, y1, 9], {'fill': fond, 'outline': ($vrai(actif) ? couleur : BORD)});
    t = $methode($attr(self, 'cv'), 'create_text', [($add(x0, x1) / 2), ($add(y0, y1) / 2)], {'text': texte, 'font': [POLICE, taille, "bold"], 'fill': ($vrai(actif) ? ($vrai(plein) ? FOND : TEXTE) : GRIS)});
    if ($vrai(actif)) {
      for (const $x50 of $iter([r, t])) {
        i = $x50;
        $attr(self, 'cv').tag_bind(i, "<Button-1>", $fonction((_e) => [$attr(self, 'son').jouer("clic"), action()], ['_e']));
        $attr(self, 'cv').tag_bind(i, "<Enter>", $fonction((_e) => $methode($attr(self, 'cv'), 'itemconfig', [r], {'outline': TEXTE}), ['_e']));
        $attr(self, 'cv').tag_bind(i, "<Leave>", $fonction((_e) => $methode($attr(self, 'cv'), 'itemconfig', [r], {'outline': couleur}), ['_e']));
      }
    }
    return null;
  }
  texte(x, y, t, taille = 12, couleur = null, gras = false, ancre = "nw", largeur = 0) {
    const self = this;
    return $methode($attr(self, 'cv'), 'create_text', [x, y], {'text': t, 'anchor': ancre, 'fill': $ou(couleur, () => TEXTE), 'width': largeur, 'font': [POLICE, taille, ($vrai(gras) ? "bold" : "normal")]});
    return null;
  }
  chiffre(x, y, n, taille, couleur, k = 1.0, tags = []) {
    const self = this;
    let bas, f, haut;
    if (!$dans(taille, $attr(self, '_decalages'))) {
      f = tkfont.Font({'family': POLICE, 'size': taille, 'weight': "bold"});
      const $v54 = $deplier([f.metrics("ascent"), f.metrics("descent")], 2);
      haut = $v54[0];
      bas = $v54[1];
      $set($attr(self, '_decalages'), taille, $add(($moins(bas, haut) / 2), $mul(0.355, taille)));
    }
    return $methode($attr(self, 'cv'), 'create_text', [x, $add(y, $mul($get($attr(self, '_decalages'), taille), k))], {'text': n, 'anchor': "center", 'fill': couleur, 'font': [POLICE, $py.int($mul(taille, k)), "bold"], 'tags': tags});
    return null;
  }
  titre(x, y, t, taille, couleur = null, ancre = "center", contour = 0) {
    const self = this;
    let a, i, police;
    police = [TITRE, taille, ($egal(TITRE, POLICE) ? "bold" : "normal")];
    if ($vrai(contour)) {
      for (const $x56 of $iter($py.range(12))) {
        i = $x56;
        a = ($mul(i, math.pi) / 6);
        $methode($attr(self, 'cv'), 'create_text', [$add(x, $mul(contour, math.cos(a))), $add(y, $mul(contour, math.sin(a)))], {'text': t, 'anchor': ancre, 'fill': "#0b0612", 'font': police});
      }
    }
    return $methode($attr(self, 'cv'), 'create_text', [x, y], {'text': t, 'anchor': ancre, 'fill': $ou(couleur, () => TEXTE), 'font': police});
    return null;
  }
  panneau(x0, y0, x1, y1) {
    const self = this;
    $methode(self, 'arrondi', [x0, y0, x1, y1, 12], {'fill': PANNEAU, 'outline': BORD});
    return null;
  }
  accueil() {
    const self = this;
    let action, an, audio, boutons, choix, i, menu, nom, pas;
    $attr(self, 'paysage').oublier();
    const $v60 = $deplier([null, 0, null], 3);
    self.partie = $v60[0];
    $attr(self, 'son').danger = $v60[1];
    self.tuto = $v60[2];
    self.fermer_explorateur();
    $attr(self, 'cv').delete("all");
    an = $get($attr($attr(self, 'passe'), 'loc'), $attr(self, 'epoque'));
    $methode($attr(self, 'paysage'), 'dessiner', [[0, 0, L, H], etat_du_monde($fonction((v) => $get(an, v), ['v']))], {'ombre': false});
    menu = $methode(self, 'arrondi', [270, 176, 1010, 700, 22], {'fill': PANNEAU, 'outline': BORD});
    $methode($attr(self, 'cv'), 'itemconfig', [menu], {'tags': "menu"});
    $methode(self, 'titre', [(L / 2), 70, "WORLD3 : LES LIMITES À LA CROISSANCE", 46, "#ffffff"], {'contour': 3});
    $methode(self, 'arrondi', [350, 118, 930, 154, 16], {'fill': PANNEAU, 'outline': ""});
    $methode(self, 'texte', [(L / 2), 136, "Gouvernez le monde jusqu'en 2100 pour éviter l'effondrement.", 16], {'ancre': "center"});
    choix = $fonction(function (y, titre, options, courant, poser) {
      let detail, fond, i, larg, nom, pris, t1, t2, valeur, x;
      self.texte((L / 2), y, titre, 12, DOUX, true, "center");
      larg = 214;
      x = $moins((L / 2), ($moins($mul($py.len(options), $add(larg, 14)), 14) / 2));
      for (const $x67 of $iter(options)) {
        const $v68 = $deplier($x67, 3);
        valeur = $v68[0];
        nom = $v68[1];
        detail = $v68[2];
        pris = $egal(valeur, courant);
        fond = $methode(self, 'arrondi', [x, $add(y, 16), $add(x, larg), $add(y, 76), 12], {'fill': ($vrai(pris) ? BLEU : PANNEAU2), 'outline': ($vrai(pris) ? BLEU : BORD)});
        t1 = self.texte($add(x, (larg / 2)), $add(y, 36), nom, 17, ($vrai(pris) ? FOND : TEXTE), true, "center");
        t2 = $methode(self, 'texte', [$add(x, (larg / 2)), $add(y, 58), detail, 12, ($vrai(pris) ? FOND : DOUX)], {'ancre': "center"});
        for (const $x71 of $iter([fond, t1, t2])) {
          i = $x71;
          $attr(self, 'cv').tag_bind(i, "<Button-1>", (($d72) => $fonction((_e, v = $d72) => [$attr(self, 'son').jouer("clic"), poser(v), self.accueil()], ['_e', 'v']))(valeur));
          $attr(self, 'cv').tag_bind(i, "<Enter>", (($d73) => $fonction((_e, f = $d73) => $methode($attr(self, 'cv'), 'itemconfig', [f], {'outline': TEXTE}), ['_e', 'f']))(fond));
          $attr(self, 'cv').tag_bind(i, "<Leave>", (($d75, $d76) => $fonction((_e, f = $d75, c = $d76) => $methode($attr(self, 'cv'), 'itemconfig', [f], {'outline': c}), ['_e', 'f', 'c']))(fond, ($vrai(pris) ? BLEU : BORD)));
        }
        x = $iadd(x, $add(larg, 14));
      }
      return null;
    }, ['y', 'titre', 'options', 'courant', 'poser']);
    choix(204, "QUAND COMMENCER ?", (() => { const $r78 = []; for (const $x79 of $iter($m(EPOQUES, 'items', [], null))) { let a, d; const $v80 = $deplier($x79, 2); a = $v80[0]; d = $v80[1]; $r78.push([a, $py.str(a), d]); } return $r78; })(), $attr(self, 'epoque'), $fonction((v) => $py.setattr(self, "epoque", v), ['v']));
    choix(310, "RESSOURCES NON RENOUVELABLES", (() => { const $r81 = []; for (const $x82 of $iter($m(RESSOURCES, 'items', [], null))) { let n, q; const $v83 = $deplier($x82, 2); q = $v83[0]; n = $v83[1]; $r81.push([q, n, ((q > 1000000000000.0) ? "mode normal, scénarios 2 à 10" : "mode expert, scénario 1")]); } return $r81; })(), $attr(self, 'ressources'), $fonction((v) => $py.setattr(self, "ressources", v), ['v']));
    $methode(self, 'texte', [(L / 2), 446, "Jouez des cartes, piochez… ou pas, renforcez votre deck.", 15, DOUX], {'ancre': "center"});
    if (($attr(self, 'ressources') < 2000000000000.0)) {
      self.texte((L / 2), 474, "Mode expert : dans ce monde-là, la plupart des parties finissent par un effondrement.", 14, ORANGE, true, "center");
    }
    $methode(self, 'bouton', [$moins((L / 2), 310), 510, $moins((L / 2), 10), 574, "COMMENCER", $attr(self, 'commencer')], {'plein': true, 'taille': 22, 'couleur': VERT});
    $methode(self, 'bouton', [$add((L / 2), 10), 510, $add((L / 2), 310), 574, "APPRENDRE À JOUER", $attr(self, 'tutoriel')], {'plein': true, 'taille': 19, 'couleur': BLEU});
    audio = ($vrai(MODES) ? [[$add("Audio : ", $m($get(MODES, $attr($attr(self, 'son'), 'mode')), 'lower', [], null)), $attr(self, 'changer_son')]] : []);
    boutons = [["Plein écran", $attr(self, 'plein_ecran')], ...$iter(audio), ["Aide", $attr(self, 'ouvrir_aide')], ["Crédits", $attr(self, 'ouvrir_credits')]];
    pas = (680 / $py.len(boutons));
    for (const $x87 of $iter($py.enumerate(boutons))) {
      const $v88 = $deplier($x87, 2);
      i = $v88[0];
      const $v89 = $deplier($v88[1], 2);
      nom = $v89[0];
      action = $v89[1];
      self.bouton($add($moins((L / 2), 335), $mul(pas, i)), 622, $add($moins((L / 2), 345), $mul(pas, $add(i, 1))), 656, nom, action);
    }
    self.marges();
    self.aide();
    return null;
  }
  commencer(tuto = null) {
    const self = this;
    $attr(self, 'paysage').oublier();
    const $v90 = $deplier([null, tuto], 2);
    self.eclats = $v90[0];
    self.tuto = $v90[1];
    self.partie = ($vrai(tuto) ? tuto.nouvelle_partie() : $creer(PartieCartes, [$attr(self, 'epoque'), $attr(self, 'ressources')], null));
    const $v91 = $deplier([false, 0.0], 2);
    self.presse = $v91[0];
    self.retard = $v91[1];
    const $v92 = $deplier([null, false, false, false], 4);
    self.choisi = $v92[0];
    self.courbes = $v92[1];
    self.voir_paquet = $v92[2];
    self.ecarter = $v92[3];
    $attr(self, 'son').jouer("depart");
    self.dessiner();
    return null;
  }
  tutoriel() {
    const self = this;
    self.commencer($creer(Tutoriel, [], null));
    return null;
  }
  tutoriel_suivant() {
    const self = this;
    $attr(self, 'tuto').suivant();
    self.dessiner();
    return null;
  }
  fin_tutoriel() {
    const self = this;
    self.tuto = null;
    self.dessiner();
    return null;
  }
  get couleurs() {
    const self = this;
    return $py.dict(new $Cles({'accent': BLEU, 'vert': VERT, 'doux': DOUX, 'sombre': SOMBRE, 'panneau': PANNEAU, 'fond': FOND}));
    return null;
  }
  tic() {
    const self = this;
    let p;
    p = $attr(self, 'partie');
    if (($vrai(p) && $egal($attr(p, 'phase'), "monde") && $egal($attr(p, 'etat'), "en cours"))) {
      self.retard = $iadd($attr(self, 'retard'), 0.04);
      if (($attr(self, 'retard') >= ($vrai($attr(self, 'presse')) ? 0.04 : 0.2))) {
        self.retard = 0.0;
        self.sonner(p.avancer());
        if (!$egal($attr(p, 'etat'), "en cours")) {
          $attr(self, 'son').jouer(($egal($attr(p, 'etat'), "terminee") ? "victoire" : "echec"));
        } else if ($egal($attr(p, 'phase'), "choix")) {
          self.presse = false;
        }
        self.dessiner();
      }
    }
    if ($vrai($attr(self, 'eclats'))) {
      self.age = $iadd($attr(self, 'age'), 0.04);
      if (($attr(self, 'age') > ($vrai($attr(self, 'survol')) ? MINI_ECLAT : DUREE_ECLAT))) {
        self.eclats = null;
        $attr(self, 'cv').delete("eclat");
        self.montrer_survol();
      }
    }
    if (($vrai($attr(self, 'tuto')) && $vrai(p))) {
      self.battement = $modulo($add($py.getattr(self, "battement", 0), 1), 30);
      if ($dans($attr(self, 'battement'), [0, 18])) {
        $methode($attr(self, 'cv'), 'itemconfig', ["tuto_cadre"], {'fill': ($egal($attr(self, 'battement'), 0) ? BLEU : TEXTE)});
      }
    }
    if ((!$vrai(p) || ($egal($attr(p, 'etat'), "en cours") && !$vrai($attr(self, 'courbes')) && !$vrai($attr(self, 'choisi'))))) {
      $attr(self, 'paysage').animer(0.04);
      if (($vrai($attr(self, 'cv').find_withtag("menu")) && $vrai($attr(self, 'cv').find_withtag("fumee")))) {
        $attr(self, 'cv').tag_lower("fumee", "menu");
      }
    }
    $attr(self, 'racine').after(40, $attr(self, 'tic'));
    return null;
  }
  espace() {
    const self = this;
    let p;
    p = $attr(self, 'partie');
    if ($vrai($attr(self, 'voir_aide'))) {
      return null;
    }
    if (($vrai(p) && $egal($attr(p, 'etat'), "en cours") && !$vrai($attr(self, 'voir_paquet')))) {
      if ($egal($attr(p, 'phase'), "monde")) {
        self.presse = true;
      } else if ($egal($attr(p, 'phase'), "main")) {
        self.finir_tour();
      }
    }
    return null;
  }
  finir_tour() {
    const self = this;
    if (($vrai($attr(self, 'tuto')) && !$vrai($attr($attr(self, 'tuto'), 'fin_permise')))) {
      $attr(self, 'son').jouer("refus");
      $methode($attr(self, 'cv'), 'itemconfig', ["consigne"], {'text': "Suivez d'abord le tutoriel : le tour se finira bientôt.", 'fill': ROUGE});
      return null;
    }
    const $v95 = $deplier([false, null], 2);
    self.ecarter = $v95[0];
    self.eclats = $v95[1];
    $attr(self, 'partie').finir_tour();
    const $v96 = $deplier([false, 0.0], 2);
    self.presse = $v96[0];
    self.retard = $v96[1];
    $attr(self, 'son').jouer("tour");
    self.dessiner();
    return null;
  }
  numero(i) {
    const self = this;
    let p;
    p = $attr(self, 'partie');
    if ($vrai($attr(self, 'voir_aide'))) {
      return null;
    }
    if ((!$vrai(p) || !$egal($attr(p, 'etat'), "en cours") || ($vrai($attr(self, 'voir_paquet')) && !$egal($attr(p, 'phase'), "choix")))) {
      return null;
    }
    if (($egal($attr(p, 'phase'), "main") && (i < $py.len($attr(p, 'main'))))) {
      self.jouer(i);
    } else if (($egal($attr(p, 'phase'), "choix") && (i < $py.len($attr(p, 'offres'))))) {
      self.recompense(i);
    }
    return null;
  }
  jouer(i) {
    const self = this;
    let carte, p, raison;
    p = $attr(self, 'partie');
    if ($vrai($attr(self, 'ecarter'))) {
      self.ecarter = false;
      raison = p.refus_vendre(i);
      if ($vrai(raison)) {
        $attr(self, 'son').jouer("refus");
        $methode($attr(self, 'cv'), 'itemconfig', ["consigne"], {'text': raison, 'fill': ROUGE});
      } else {
        self.comparer($fonction(() => p.vendre(i), []));
        $attr(self, 'son').jouer("clic");
        self.dessiner();
      }
      return null;
    }
    const $v98 = $deplier([$ou(p.refus(i), () => ($vrai($attr(self, 'tuto')) ? $attr(self, 'tuto').refus_carte($get($attr(p, 'main'), i)) : "")), $get(CARTES, $get($attr(p, 'main'), i))], 2);
    raison = $v98[0];
    carte = $v98[1];
    if ($vrai(raison)) {
      $attr(self, 'son').jouer("refus");
      $methode($attr(self, 'cv'), 'itemconfig', ["consigne"], {'text': raison, 'fill': ROUGE});
      return null;
    }
    self.comparer($fonction(() => p.jouer(i), []), $get($attr(p, 'main'), i));
    $attr(self, 'son').jouer(($vrai($attr(carte, 'levier')) ? ("" + "cran" + $format($get($attr(p, 'niveaux'), $attr(carte, 'levier')), "")) : "carte"));
    self.dessiner();
    return null;
  }
  action(faire, raison, son = "carte") {
    const self = this;
    if ($vrai(raison)) {
      $attr(self, 'son').jouer("refus");
      $methode($attr(self, 'cv'), 'itemconfig', ["consigne"], {'text': raison, 'fill': ROUGE});
      return null;
    }
    self.comparer(faire);
    $attr(self, 'son').jouer(son);
    self.dessiner();
    return null;
  }
  photo(p) {
    return [$dico((() => { const $r101 = []; for (const $x102 of $iter(INDICATEURS)) { let i; i = $x102; $r101.push([$get(i, 0), p.valeur($get(i, 0))]); } return $r101; })()), $py.dict($attr(p, 'niveaux')), $attr(p, 'soutien'), $moins($attr(p, 'revenu'), $attr(p, 'entretien')), $py.list($attr(p, 'installees'))];
    return null;
  }
  changements(avant, apres, plus_tard = []) {
    let ecarts, leviers, suite;
    ecarts = $dico((() => { const $r103 = []; for (const $x104 of $iter($m($get(avant, 0), 'items', [], null))) { let v, x; const $v105 = $deplier($x104, 2); v = $v105[0]; x = $v105[1]; if (($vrai(x) && ($py.abs($moins(($get($get(apres, 0), v) / x), 1)) >= 0.005))) { $r103.push([v, $mul(100, $moins(($get($get(apres, 0), v) / x), 1))]); } } return $r103; })());
    leviers = (() => { const $r106 = []; for (const $x107 of $iter($m($get(apres, 1), 'items', [], null))) { let k, n; const $v108 = $deplier($x107, 2); k = $v108[0]; n = $v108[1]; if (!$egal(n, $get($get(avant, 1), k))) { $r106.push(k); } } return $r106; })();
    suite = $union($dico((() => { const $r109 = []; for (const $x110 of $iter(leviers)) { let k; k = $x110; $r109.push([$get(VUES_LEVIERS, k), "peu à peu"]); } return $r109; })()), $py.dict(plus_tard));
    return $py.dict(new $Cles({'ecarts': $union($dico((() => { const $r111 = []; for (const $x112 of $iter($m(suite, 'items', [], null))) { let v, x; const $v113 = $deplier($x112, 2); v = $v113[0]; x = $v113[1]; if (!$dans(v, ecarts)) { $r111.push([v, x]); } } return $r111; })()), ecarts), 'leviers': leviers, 'soutien': $moins($get(apres, 2), $get(avant, 2)), 'revenu': $moins($get(apres, 3), $get(avant, 3)), 'installees': (() => { const $r114 = []; for (const $x115 of $iter($get(apres, 4))) { let k; k = $x115; if (!$dans(k, $get(avant, 4))) { $r114.push(k); } } return $r114; })()}));
    return null;
  }
  comparer(faire, cle = null) {
    const self = this;
    let avant, resultat;
    const $v116 = $deplier([self.photo($attr(self, 'partie')), faire()], 2);
    avant = $v116[0];
    resultat = $v116[1];
    const $v117 = $deplier([self.changements(avant, self.photo($attr(self, 'partie')), ($vrai(cle) ? suites(cle) : [])), 0.0], 2);
    self.eclats = $v117[0];
    self.age = $v117[1];
    return resultat;
    return null;
  }
  survoler(cle) {
    const self = this;
    self.survol = cle;
    if ((!$vrai($attr(self, 'eclats')) || ($attr(self, 'age') > MINI_ECLAT))) {
      self.eclats = null;
      $attr(self, 'cv').delete("eclat");
      self.montrer_survol();
    }
    return null;
  }
  montrer_survol() {
    const self = this;
    let c, copie, p;
    p = $attr(self, 'partie');
    if ((!$vrai($attr(self, 'survol')) || !$vrai(p) || !$egal($attr(p, 'etat'), "en cours") || $vrai($attr(self, 'ecarter')))) {
      return null;
    }
    copie = p.essayer($attr(self, 'survol'));
    if ($vrai(copie)) {
      c = self.changements(self.photo(p), self.photo(copie), (!$dans($attr(self, 'survol'), $attr(p, 'installees')) ? suites($attr(self, 'survol')) : []));
      if ($egal($attr(p, 'phase'), "choix")) {
        const $v118 = 0;
        $set(c, "soutien", $v118);
        $set(c, "revenu", $v118);
      }
      self.dessiner_eclats(c, "apercu", 1.5);
    }
    return null;
  }
  quitter_survol() {
    const self = this;
    self.survol = null;
    $attr(self, 'cv').delete("apercu");
    return null;
  }
  dessiner_eclats(e, genre = "eclat", trait = 3) {
    const self = this;
    let _, c, cadre, cv, ecart, i, k, lv, sens, signe, t, tag, tard, var$, x, y;
    cv = $attr(self, 'cv');
    cadre = $fonction(function (x0, y0, x1, y1, c, r = 8) {
      $methode(cv, 'create_line', [$add(x0, r), y0, $moins(x1, r), y0, x1, y0, x1, $add(y0, r), x1, $moins(y1, r), x1, y1, $moins(x1, r), y1, $add(x0, r), y1, x0, y1, x0, $moins(y1, r), x0, $add(y0, r), x0, y0, $add(x0, r), y0], {'smooth': true, 'width': trait, 'fill': c, 'tags': genre});
      return null;
    }, ['x0', 'y0', 'x1', 'y1', 'c', 'r']);
    for (const $x120 of $iter($py.enumerate(INDICATEURS))) {
      const $v121 = $deplier($x120, 2);
      i = $v121[0];
      const $v122 = $deplier($v121[1], 1, 1);
      var$ = $v122[0];
      _ = $v122[1];
      sens = $v122[2];
      if (!$dans(var$, $get(e, "ecarts"))) {
        continue;
      }
      const $v123 = $deplier([$get($get(e, "ecarts"), var$), $add(76, $mul(i, 30)), ("" + "ind" + $format(i, ""))], 3);
      x = $v123[0];
      y = $v123[1];
      tag = $v123[2];
      tard = $py.isinstance(x, str);
      c = (($vrai(tard) || !$vrai(sens)) ? BLEU : ($egal((x > 0), (sens < 0)) ? VERT : ROUGE));
      $methode(cv, 'create_rectangle', [1197, $add(y, 2), 1265, $add(y, 25)], {'fill': melange(PANNEAU, c, 0.25), 'outline': "", 'tags': [genre, tag]});
      ecart = ($vrai(tard) ? x : ("" + $format(((x > 0) ? "+" : "−"), "") + $format(nombre($py.abs(x), (($py.abs(x) >= 10) ? 0 : 1)), "") + " %"));
      t = self.texte(1231, $add(y, 13.5), ecart, ($vrai(tard) ? 11 : 12), c, true, "center");
      $methode(cv, 'itemconfig', [t], {'tags': [genre, tag]});
      cadre(912, y, 1268, $add(y, 27), c);
    }
    for (const $x126 of $iter($py.enumerate(LEVIERS))) {
      const $v127 = $deplier($x126, 2);
      i = $v127[0];
      lv = $v127[1];
      if ($dans($attr(lv, 'cle'), $get(e, "leviers"))) {
        cadre(12, $add(76, $mul(i, 81)), 250, $add(153, $mul(i, 81)), (!$dans($attr(lv, 'cle'), RECHERCHES) ? VERT : BLEU));
      }
    }
    for (const $x128 of $iter($py.enumerate($attr($attr(self, 'partie'), 'installees')))) {
      const $v129 = $deplier($x128, 2);
      i = $v129[0];
      k = $v129[1];
      if (($dans(k, $get(e, "installees")) && $egal(genre, "eclat"))) {
        cadre(922, $add(431, $mul(i, 25)), 1258, $add(453, $mul(i, 25)), TEXTE);
      }
    }
    signe = $fonction((n) => ("" + $format(((n > 0) ? "+" : "−"), "") + $format($py.abs(n), "")), ['n']);
    if ($vrai($get(e, "soutien"))) {
      $methode(cv, 'create_oval', [259, 7, 309, 57], {'outline': TEXTE, 'width': trait, 'tags': genre});
      $methode(cv, 'itemconfig', [self.texte(254, 32, signe($get(e, "soutien")), 17, JAUNE, true, "e")], {'tags': genre});
    }
    if ($vrai($get(e, "revenu"))) {
      $methode(cv, 'itemconfig', [self.texte(460, 22, ("" + $format(signe($get(e, "revenu")), "") + " par tour"), 13, (($get(e, "revenu") > 0) ? VERT : ORANGE), true, "w")], {'tags': genre});
    }
    return null;
  }
  basculer_ecarter() {
    const self = this;
    let p;
    p = $attr(self, 'partie');
    if ($vrai($attr(p, 'vendu'))) {
      return self.action(null, "Une seule carte retirée par tour.");
    }
    self.ecarter = !$vrai($attr(self, 'ecarter'));
    self.dessiner();
    return null;
  }
  recompense(i) {
    const self = this;
    self.comparer($fonction(() => $attr(self, 'partie').choisir(i), []));
    self.voir_paquet = false;
    $attr(self, 'son').jouer(((i != null) ? "carte" : "clic"));
    self.dessiner();
    return null;
  }
  abandonner(levier) {
    const self = this;
    if ($vrai(self.comparer($fonction(() => $attr(self, 'partie').abandonner(levier), [])))) {
      $attr(self, 'son').jouer("baisse");
      self.dessiner();
    }
    return null;
  }
  basculer_courbes() {
    const self = this;
    if ($vrai($attr(self, 'partie'))) {
      const $v133 = $deplier([false, null], 2);
      self.courbes = $v133[0];
      self.choisi = $v133[1];
      self.dessiner();
    }
    return null;
  }
  basculer_paquet() {
    const self = this;
    if (($vrai($attr(self, 'partie')) && $egal($attr($attr(self, 'partie'), 'etat'), "en cours") && !$egal($attr($attr(self, 'partie'), 'phase'), "monde"))) {
      self.voir_paquet = !$vrai($attr(self, 'voir_paquet'));
      self.dessiner();
    }
    return null;
  }
  sonner(nouvelles) {
    const self = this;
    let graves;
    graves = $ens((() => { const $r134 = []; for (const $x135 of $iter(nouvelles)) { let _, g; const $v136 = $deplier($x135, 3); _ = $v136[0]; g = $v136[1]; _ = $v136[2]; $r134.push(g); } return $r134; })());
    if ($egal($attr($attr(self, 'partie'), 'etat'), "en cours")) {
      if ($dans("grave", graves)) {
        $attr(self, 'son').jouer("alarme");
      } else if ($dans("attention", graves)) {
        $attr(self, 'son').jouer("attention");
      }
    }
    return null;
  }
  dessiner() {
    const self = this;
    let _, d, k, nom, p, unite, var$;
    p = $attr(self, 'partie');
    if ($vrai($attr(self, 'tuto'))) {
      $attr(self, 'tuto').verifier(self, p);
    }
    $attr(self, 'cv').delete("all");
    self.survol = null;
    self.scene(262, 76, 900, 470);
    if (($vrai($attr(self, 'courbes')) || $vrai($attr(self, 'choisi')))) {
      self.panneau(262, 76, 900, 470);
      if ($vrai($attr(self, 'choisi'))) {
        const $v139 = $deplier($py.next((() => { const $r137 = []; for (const $x138 of $iter(INDICATEURS)) { let i; i = $x138; if ($egal($get(i, 0), $attr(self, 'choisi'))) { $r137.push(i); } } return $r137; })()), 7);
        var$ = $v139[0];
        nom = $v139[1];
        k = $v139[2];
        d = $v139[3];
        unite = $v139[4];
        _ = $v139[5];
        _ = $v139[6];
        tracer($attr(self, 'cv'), [278, 88, 884, 466], $attr(p, 'annees'), $get($attr(p, 'historique'), var$), $get($attr(p, 'sans_action'), var$), k, unite, d, nom, $attr(p, 'decisions'));
      } else {
        self.cinq_courbes(278, 88, 884, 466);
      }
      $methode(self, 'bouton', [764, 84, 890, 106, "← Retour (C)", $attr(self, 'montrer_paysage')], {'taille': 11});
    }
    self.barre();
    self.programmes();
    self.menaces();
    self.indicateurs();
    self.journal();
    self.table();
    if ($vrai($attr(self, 'eclats'))) {
      self.dessiner_eclats($attr(self, 'eclats'));
    }
    if (!$egal($attr(p, 'etat'), "en cours")) {
      self.bilan();
    } else if ($vrai($attr(self, 'voir_paquet'))) {
      self.paquet();
    }
    if (($vrai($attr(self, 'tuto')) && $egal($attr(p, 'etat'), "en cours"))) {
      $attr(self, 'tuto').dessiner(self);
    }
    self.aide();
    if ($vrai($attr(self, 'explorateur'))) {
      self.tracer_explorateur();
    }
    return null;
  }
  montrer_paysage() {
    const self = this;
    const $v141 = $deplier([false, null], 2);
    self.courbes = $v141[0];
    self.choisi = $v141[1];
    self.dessiner();
    return null;
  }
  barre() {
    const self = this;
    let action, audio, c, camp, cv, d, electeurs, net, nom, p, part, reste, x0, x1;
    const $v142 = $deplier([$attr(self, 'partie'), $attr(self, 'cv')], 2);
    p = $v142[0];
    cv = $v142[1];
    $methode(cv, 'create_rectangle', [0, 0, L, 64], {'fill': PANNEAU, 'outline': ""});
    part = ($moins($attr(p, 'annee'), $attr(p, 'debut')) / $moins(FIN, $attr(p, 'debut')));
    $methode(cv, 'create_rectangle', [0, 61, L, 64], {'fill': PANNEAU2, 'outline': ""});
    $methode(cv, 'create_rectangle', [0, 61, $mul(L, part), 64], {'fill': BLEU, 'outline': ""});
    self.titre(20, 31, $py.int($attr(p, 'annee')), 36, TEXTE, "w");
    self.texte(130, ($vrai($attr(p, 'expert')) ? 22 : 31), ("" + "Tour " + $format($py.min($attr(p, 'tour'), $attr(p, 'tours')), "") + " / " + $format($attr(p, 'tours'), "")), 14, DOUX, true, "w");
    if ($vrai($attr(p, 'expert'))) {
      self.texte(130, 42, "Mode expert", 12, ORANGE, true, "w");
    }
    $methode(cv, 'create_oval', [262, 10, 306, 54], {'fill': JAUNE, 'outline': FOND, 'width': 2});
    self.chiffre(284, 32, $attr(p, 'soutien'), 24, SOMBRE);
    self.texte(316, 22, "SOUTIEN POLITIQUE", 13, JAUNE, true, "w");
    net = $moins($attr(p, 'revenu'), $attr(p, 'entretien'));
    $methode(self, 'texte', [316, 42, ("" + "Prochain tour : +" + $format($attr(p, 'revenu'), "") + " de revenu, −" + $format($attr(p, 'entretien'), "") + " d'entretien · " + $format(RESERVE_MAX, "") + " gardés au plus"), 12, ((net > 0) ? DOUX : ROUGE)], {'ancre': "w"});
    camp = ($egal($attr(p, 'phase'), "main") ? $m(" et ", 'join', [(() => { const $r148 = []; for (const $x149 of $iter($py.sorted($attr(p, 'joues')))) { let c; c = $x149; $r148.push($get(CAMPS, c)); } return $r148; })()], null) : "");
    self.texte(706, 22, ($vrai($attr(p, 'concorde')) ? "Camp du tour : les deux permis" : ("" + "Camp du tour : " + $format($ou(camp, () => "libre"), ""))), 12, ($vrai(camp) ? $get(FAMILLES, $attr(p, 'camp')) : DOUX), true, "w");
    reste = $moins($moins(PATIENCE, $attr(p, 'attente')), 1);
    if ($dans("croissance", $attr(p, 'joues'))) {
      const $v150 = $deplier(["Électeurs satisfaits", VERT], 2);
      electeurs = $v150[0];
      c = $v150[1];
    } else if ((reste > 0)) {
      const $v151 = $deplier([("" + "Sans Croissance : relance dans " + $format($add(reste, 1), "") + " tours"), DOUX], 2);
      electeurs = $v151[0];
      c = $v151[1];
    } else {
      const $v152 = $deplier([("" + "Croissance ce tour, ou relance +" + $format($mul(100, relance($add($attr(p, 'attente'), 1))), ("" + ".0f")) + " %"), ROUGE], 2);
      electeurs = $v152[0];
      c = $v152[1];
    }
    self.texte(706, 42, electeurs, 12, c, (reste <= 0), "w");
    const $v153 = $deplier(($vrai(MODES) ? [[[1110, 1174, $get(MODES, $attr($attr(self, 'son'), 'mode')), $attr(self, 'changer_son')]], 0] : [[], 68]), 2);
    audio = $v153[0];
    d = $v153[1];
    for (const $x154 of $iter([[$add(938, d), $add(1020, d), "Graphiques", $attr(self, 'ouvrir_explorateur')], [$add(1024, d), $add(1106, d), "Plein écran", $attr(self, 'plein_ecran')], ...$iter(audio), [1178, 1214, "Aide", $attr(self, 'ouvrir_aide')], [1218, 1270, "Accueil", $attr(self, 'accueil')]])) {
      const $v155 = $deplier($x154, 4);
      x0 = $v155[0];
      x1 = $v155[1];
      nom = $v155[2];
      action = $v155[3];
      $methode(self, 'bouton', [x0, 14, x1, 50, nom, action], {'taille': 10});
    }
    return null;
  }
  programmes() {
    const self = this;
    let c, cv, i, k, lv, n, nb, p, raison, x, y;
    const $v157 = $deplier([$attr(self, 'partie'), $attr(self, 'cv')], 2);
    p = $v157[0];
    cv = $v157[1];
    for (const $x158 of $iter($py.enumerate(LEVIERS))) {
      const $v159 = $deplier($x158, 2);
      i = $v159[0];
      lv = $v159[1];
      const $v160 = $deplier([$add(76, $mul(i, 81)), $get($attr(p, 'niveaux'), $attr(lv, 'cle')), $moins($py.len($get(ENTRETIEN, $attr(lv, 'cle'))), 1)], 3);
      y = $v160[0];
      n = $v160[1];
      nb = $v160[2];
      c = $get(FAMILLES, ($dans($attr(lv, 'cle'), RECHERCHES) ? "societe" : "ecologie"));
      self.panneau(12, y, 250, $add(y, 77));
      self.icone($attr(lv, 'cle'), 38, $add(y, 28), ($vrai(n) ? c : GRIS));
      self.titre(64, $add(y, 18), $attr(lv, 'nom'), ($egal(TITRE, POLICE) ? 14 : 17), ($vrai(n) ? TEXTE : DOUX), "w");
      $methode(self, 'texte', [64, $add(y, 37), $get($attr(lv, 'niveaux'), n), 11, ($vrai(n) ? TEXTE : DOUX)], {'ancre': "w"});
      for (const $x162 of $iter($py.range(nb))) {
        k = $x162;
        x = $add(20, $mul(k, 34));
        $methode(self, 'arrondi', [x, $add(y, 55), $add(x, 30), $add(y, 67), 4], {'fill': ((k < n) ? c : PANNEAU2), 'outline': BORD});
      }
      if ((n < nb)) {
        raison = p.refus_etat($attr(lv, 'cle'));
        $methode(self, 'bouton', [214, $add(y, 8), 242, $add(y, 29), "+", (($d164) => $fonction((c = $d164) => self.action($fonction(() => $attr(self, 'partie').programme_etat(c), []), $attr(self, 'partie').refus_etat(c), ("" + "cran" + $format($py.min(4, $add($get($attr($attr(self, 'partie'), 'niveaux'), c), 1)), ""))), ['c']))($attr(lv, 'cle')), !$vrai(raison)], {'taille': 13});
      }
      if ($vrai(n)) {
        self.texte(206, $add(y, 61), ("" + "−" + $format($get($get(ENTRETIEN, $attr(lv, 'cle')), n), "") + "/tour"), 12, JAUNE, true, "e");
        $methode(self, 'bouton', [214, $add(y, 50), 242, $add(y, 71), "−", (($d166) => $fonction((c = $d166) => self.abandonner(c), ['c']))($attr(lv, 'cle')), $et($egal($attr(p, 'phase'), "main"), () => $egal($attr(p, 'etat'), "en cours"))], {'taille': 13});
      }
    }
    return null;
  }
  menaces() {
    const self = this;
    let annee, c, case$, crises, cv, detail, en_cours, i, j, p, x;
    const $v168 = $deplier([$attr(self, 'partie'), $attr(self, 'cv')], 2);
    p = $v168[0];
    cv = $v168[1];
    self.panneau(262, 478, 900, 558);
    self.texte(276, 486, "SI RIEN NE CHANGE", 11, DOUX, true);
    for (const $x169 of $iter($py.enumerate((($dans($attr(p, 'phase'), ["main", "choix"]) && $egal($attr(p, 'etat'), "en cours")) ? p.prevision() : [])))) {
      const $v170 = $deplier($x169, 2);
      i = $v170[0];
      const $v171 = $deplier($v170[1], 2);
      annee = $v171[0];
      crises = $v171[1];
      x = $add(276, $mul(i, 126));
      case$ = ("" + "case" + $format(i, ""));
      $methode($attr(self, 'cv'), 'itemconfig', [$methode(self, 'arrondi', [x, 504, $add(x, 120), 551, 8], {'fill': PANNEAU2, 'outline': ($vrai(crises) ? $get(FAMILLES, "crise") : BORD)})], {'tags': case$});
      $methode($attr(self, 'cv'), 'itemconfig', [$methode(self, 'texte', [$add(x, 8), 527, annee, 14], {'gras': true, 'ancre': "w"})], {'tags': case$});
      if (!$vrai(crises)) {
        $methode($attr(self, 'cv'), 'itemconfig', [$methode(self, 'texte', [$add(x, 51), 527, "Pas de crise", 10.5, VERT], {'ancre': "w"})], {'tags': case$});
      }
      for (const $x178 of $iter($py.enumerate($tranche(crises, null, 3, null)))) {
        const $v179 = $deplier($x178, 2);
        j = $v179[0];
        c = $v179[1];
        illustrer(cv, c, $add($add(x, 59), $mul(24, j)), 527, 0.6, $get(FAMILLES, "crise"), PANNEAU2, case$);
      }
      detail = ($vrai(crises) ? $m(" ; ", 'join', [(() => { const $r180 = []; for (const $x181 of $iter(crises)) { let c; c = $x181; $r180.push(("" + $format($attr($get(CARTES, c), 'nom'), "") + " : " + $format($get($get(CRISES, c), 1), ""))); } return $r180; })()], null) : "aucune crise prévue");
      cv.tag_bind(case$, "<Enter>", (($d182, $d183) => $fonction((_e, a = $d182, d = $d183) => $methode(cv, 'itemconfig', ["consigne"], {'text': ("" + $format(a, "") + " : " + $format(d, "")), 'fill': TEXTE}), ['_e', 'a', 'd']))(annee, detail));
      cv.tag_bind(case$, "<Leave>", $fonction((_e) => $methode(cv, 'itemconfig', ["consigne"], {'text': self.consigne(), 'fill': DOUX}), ['_e']));
    }
    if ($egal($attr(p, 'phase'), "monde")) {
      $methode(self, 'texte', [462, 527, "Le temps passe…  (Espace pour accélérer)", 13, TEXTE], {'ancre': "center"});
    }
    self.texte(660, 486, "TOUJOURS POSSIBLE", 11, DOUX, true);
    en_cours = $et($egal($attr(p, 'phase'), "main"), () => $egal($attr(p, 'etat'), "en cours"));
    $methode(self, 'bouton', [660, 503, 892, 525, ("" + "Piocher une carte : −" + $format(CONSEIL, "") + " soutien"), $fonction(() => self.action($attr($attr(self, 'partie'), 'conseil'), $attr(self, 'partie').refus_conseil()), []), $et(en_cours, () => !$vrai(p.refus_conseil()))], {'taille': 10});
    $methode(self, 'bouton', [660, 530, 892, 552, ($vrai($attr(self, 'ecarter')) ? "Annuler" : "Retirer une carte pour de bon : +1 soutien"), $attr(self, 'basculer_ecarter'), $et(en_cours, () => !$vrai($attr(p, 'vendu')))], {'plein': $attr(self, 'ecarter'), 'taille': 10});
    return null;
  }
  consigne() {
    const self = this;
    let jouables, p;
    p = $attr(self, 'partie');
    if ($egal($attr(p, 'phase'), "choix")) {
      return "Survolez une carte pour repérer, à droite, les indicateurs qu'elle touche.";
    }
    if (!$egal($attr(p, 'phase'), "main")) {
      return "";
    }
    if ($vrai($attr(self, 'ecarter'))) {
      return "Cliquez la carte à retirer : elle quitte votre deck pour de bon.";
    }
    jouables = $py.sum((() => { const $r189 = []; for (const $x190 of $iter($py.range($py.len($attr(p, 'main'))))) { let i; i = $x190; $r189.push(!$vrai(p.refus(i))); } return $r189; })());
    return ($vrai(jouables) ? ("" + $format(jouables, "") + " carte" + $format(((jouables > 1) ? "s" : ""), "") + " jouable" + $format(((jouables > 1) ? "s" : ""), "") + ".") : "Plus rien à jouer : terminez le tour.");
    return null;
  }
  carte(x, y, cle, k = 1.0, tag = "", active = true, numero = null) {
    const self = this;
    let X, Y, b0, bas_de_carte, bord, c, couleur, creux, deux_lignes, e, ecrire, f, faits, fond, i, mitige, nom, ok, photo, rose, sorte, t, tags, taille, teinte;
    const $v191 = $deplier([$get(CARTES, cle), [$ou(tag, () => ("" + "carte_" + $format(cle, "")))]], 2);
    c = $v191[0];
    tags = $v191[1];
    couleur = $get(FAMILLES, famille(c));
    teinte = ($vrai(active) ? couleur : melange(couleur, PANNEAU, 0.6));
    const $v192 = $deplier([$fonction((v) => $add(x, $mul(v, k)), ['v']), $fonction((v) => $add(y, $mul(v, k)), ['v'])], 2);
    X = $v192[0];
    Y = $v192[1];
    fond = ($egal($attr(c, 'genre'), "crise") ? melange(PANNEAU, $get(FAMILLES, "crise"), 0.18) : PANNEAU);
    bord = $methode(self, 'arrondi', [X(0), Y(0), X(136), Y(192), $mul(10, k)], {'fill': fond, 'outline': teinte, 'width': 2, 'tags': tags});
    creux = melange(PANNEAU, couleur, ($vrai(active) ? 0.28 : 0.12));
    $methode(self, 'arrondi', [X(7), Y(7), X(129), Y(72), $mul(6, k)], {'fill': creux, 'outline': "", 'tags': tags});
    e = $mul(k, $attr($attr(self, 'cv'), 'k'));
    photo = $attr(self, 'photos').image(cle, $mul(122, e), $mul(65, e), $mul(6, e), couleur, PANNEAU, active);
    if ($vrai(photo)) {
      $methode($attr(self, 'cv'), 'create_image', [X(7), Y(7)], {'image': photo, 'anchor': "nw", 'tags': tags});
    } else {
      illustrer($attr(self, 'cv'), cle, X(74), Y(40), $mul(1.25, k), teinte, creux, tags);
    }
    ecrire = (($d196, $d197, $d198) => $fonction((a, b, t, taille, coul, gras = $d196, ancre = $d197, largeur = $d198) => $methode($attr(self, 'cv'), 'create_text', [X(a), Y(b)], {'text': t, 'font': [POLICE, $py.int($mul(taille, k)), ($vrai(gras) ? "bold" : "normal")], 'fill': coul, 'anchor': ancre, 'width': $mul(largeur, k), 'justify': "center", 'tags': tags}), ['a', 'b', 't', 'taille', 'coul', 'gras', 'ancre', 'largeur']))(false, "center", 0);
    if ($vrai($attr(c, 'condition'))) {
      ok = $et(($attr(self, 'partie') != null), () => $attr(self, 'partie').remplie($attr(c, 'condition')));
      t = ecrire(68, 69, $add("Si ", texte_condition($attr(c, 'condition'))), 9, ($vrai(ok) ? VERT : ROUGE), true, "s", 100);
      b0 = $attr(self, 'cv').bbox(t);
      f = $methode(self, 'arrondi', [$py.max(X(10), $moins($get(b0, 0), $mul(5, k))), $moins($get(b0, 1), $mul(1, k)), $py.min(X(126), $add($get(b0, 2), $mul(5, k))), $add($get(b0, 3), $mul(1, k)), $mul(5, k)], {'fill': PANNEAU, 'outline': "", 'tags': tags});
      $attr(self, 'cv').tag_lower(f, t);
    }
    $methode($attr(self, 'cv'), 'create_oval', [X(4), Y(4), X(32), Y(32)], {'fill': ($vrai(active) ? JAUNE : GRIS), 'outline': FOND, 'width': 2, 'tags': tags});
    self.chiffre(X(18), Y(18), $attr(c, 'cout'), 15, SOMBRE, k, tags);
    nom = $ou($m(CAMPS, 'get', [$attr(c, 'camp')], null), () => $m($dico([["politique", "Politique"], ["crise", "Crise"]]), 'get', [$attr(c, 'genre'), "Société"], null));
    sorte = ($vrai($attr(c, 'usage')) ? "INSTALLATION" : ($egal($attr(c, 'genre'), "investissement") ? "INVESTISSEMENT" : ($vrai($attr(c, 'unique')) ? "UNIQUE" : "")));
    deux_lignes = ($py.len($add(nom, sorte)) > 18);
    bas_de_carte = ($vrai(deux_lignes) ? 162 : 172);
    rose = ($vrai(active) ? melange($get(FAMILLES, "crise"), "#ffffff", 0.35) : DOUX);
    mitige = ($vrai(active) ? melange(BLEU, "#ffffff", 0.5) : DOUX);
    for (const $x202 of $iter([11, 10.5, 10, 9.5, 9])) {
      taille = $x202;
      faits = [ecrire(68, 76, $attr(c, 'nom'), $add(taille, 1.5), ($vrai(active) ? TEXTE : DOUX), true, "n", 126)];
      $m(faits, 'append', [$appel(ecrire, null, [68, $add(($moins($get($attr(self, 'cv').bbox($get(faits, 0)), 3), y) / k), 3), alleger($attr(c, 'texte')), taille, ($vrai(active) ? TEXTE : DOUX)], {'ancre': "n", 'largeur': 126})], null);
      if ($vrai($attr(c, 'prix'))) {
        $m(faits, 'append', [$appel(ecrire, null, [68, $add(($moins($get($attr(self, 'cv').bbox($get(faits, (-1))), 3), y) / k), 2), alleger($attr(c, 'prix')), taille, ($vrai($attr(c, 'ralentit')) ? mitige : rose)], {'ancre': "n", 'largeur': 126})], null);
      }
      if (((($moins($get($attr(self, 'cv').bbox($get(faits, (-1))), 3), y) / k) <= bas_de_carte) || $egal(taille, 9))) {
        break;
      }
      for (const $x203 of $iter(faits)) {
        i = $x203;
        $attr(self, 'cv').delete(i);
      }
    }
    if (!$vrai(deux_lignes)) {
      ecrire(68, 183, $add($m(nom, 'upper', [], null), ($vrai(sorte) ? $add(" · ", sorte) : "")), 9, teinte, true);
    } else {
      ecrire(68, 172, $m(nom, 'upper', [], null), 9, teinte, true);
      ecrire(68, 183, sorte, 9, teinte, true);
    }
    if ($vrai(numero)) {
      $methode($attr(self, 'cv'), 'create_oval', [X(111), Y(9), X(127), Y(25)], {'fill': PANNEAU, 'outline': "", 'tags': tags});
      ecrire(119, 17, numero, 10, TEXTE);
    }
    return [bord, teinte, $get(tags, 0)];
    return null;
  }
  activer(bord, teinte, tag, action, message = null, cle = null) {
    const self = this;
    let cv, entrer, sortir;
    cv = $attr(self, 'cv');
    entrer = $fonction(function (_e) {
      let hausse;
      cv.tag_raise(tag);
      cv.tag_raise("tuto");
      $methode(cv, 'itemconfig', [bord], {'outline': TEXTE});
      if ($vrai(cle)) {
        self.survoler(cle);
      }
      hausse = ($vrai(cle) ? $m($attr($get(CARTES, cle), 'stocks'), 'get', ["industrie", 1], null) : 1);
      if ($vrai(message)) {
        $methode(cv, 'itemconfig', ["consigne"], {'text': message, 'fill': ROUGE});
      } else if (!$egal(hausse, 1)) {
        $methode(cv, 'itemconfig', ["consigne"], {'fill': TEXTE, 'text': ((hausse > 1) ? "Plus d'industrie : plus de confort, mais plus de pollution et des ressources qui filent plus vite." : "Moins d'industrie : moins de confort, mais moins de pollution et des ressources épargnées.")});
      }
      return null;
    }, ['_e']);
    sortir = $fonction(function (_e) {
      $methode(cv, 'itemconfig', [bord], {'outline': teinte});
      self.quitter_survol();
      $methode(cv, 'itemconfig', ["consigne"], {'text': self.consigne(), 'fill': DOUX});
      return null;
    }, ['_e']);
    cv.tag_bind(tag, "<Button-1>", $fonction((_e) => action(), ['_e']));
    cv.tag_bind(tag, "<Enter>", entrer);
    cv.tag_bind(tag, "<Leave>", sortir);
    return null;
  }
  table() {
    const self = this;
    let cle, cv, d, h, i, n, nom, p, pas, pile, q, raison, t, x;
    const $v210 = $deplier([$attr(self, 'partie'), $attr(self, 'cv')], 2);
    p = $v210[0];
    cv = $v210[1];
    for (const $x211 of $iter([[12, "Pioche", $attr(p, 'pioche')], [1158, "Défausse", $attr(p, 'defausse')]])) {
      const $v212 = $deplier($x211, 3);
      x = $v212[0];
      nom = $v212[1];
      pile = $v212[2];
      h = ((x > 100) ? 96 : 150);
      for (const $x213 of $iter([6, 3, 0])) {
        d = $x213;
        $methode(self, 'arrondi', [$add(x, d), $moins(582, d), $add($add(x, 100), d), $moins($add(582, h), d), 9], {'fill': PANNEAU2, 'outline': BORD, 'tags': ("" + "pile" + $format(x, ""))});
      }
      self.titre($add(x, 50), $moins($add(582, (h / 2)), 12), $py.len(pile), 30);
      $methode(self, 'texte', [$add(x, 50), $add($add(582, (h / 2)), 18), nom, 12, DOUX], {'ancre': "center"});
    }
    $methode(self, 'bouton', [12, 742, 118, 768, "Paquet (P)", $attr(self, 'basculer_paquet'), $et(!$egal($attr(p, 'phase'), "monde"), () => $egal($attr(p, 'etat'), "en cours"))], {'taille': 11});
    $methode(self, 'bouton', [1158, 694, 1268, 768, "FIN DU TOUR", $attr(self, 'finir_tour'), $et($egal($attr(p, 'phase'), "main"), () => $egal($attr(p, 'etat'), "en cours"))], {'plein': true, 'taille': 13, 'couleur': VERT});
    t = $methode(self, 'texte', [640, 569, self.consigne(), 12, DOUX], {'ancre': "center"});
    $methode(cv, 'itemconfig', [t], {'tags': "consigne"});
    if (($egal($attr(p, 'phase'), "choix") && $egal($attr(p, 'etat'), "en cours"))) {
      return self.choix_recompense();
    }
    n = $py.len($attr(p, 'main'));
    pas = ((n > 1) ? $py.min(146, ($moins(1010, 136) / $moins(n, 1))) : 0);
    x = $moins(638, ($add($mul(pas, $moins(n, 1)), 136) / 2));
    for (const $x220 of $iter($py.enumerate($attr(p, 'main')))) {
      const $v221 = $deplier($x220, 2);
      i = $v221[0];
      cle = $v221[1];
      raison = p.refus(i);
      q = $methode(self, 'carte', [$add(x, $mul(i, pas)), 580, cle], {'tag': ("" + "main" + $format(i, "")), 'active': !$vrai(raison), 'numero': $add(i, 1)});
      self.activer(...$iter(q), (($d223) => $fonction((i = $d223) => self.jouer(i), ['i']))(i), raison, cle);
    }
    return null;
  }
  choix_recompense() {
    const self = this;
    let cle, crises, i, p, q, texte;
    p = $attr(self, 'partie');
    $methode(self, 'arrondi', [124, 579, 1150, 776, 16], {'fill': PANNEAU, 'outline': BLEU, 'width': 2});
    $methode(self, 'titre', [144, 606, ("" + $format($py.int($attr(p, 'annee')), "") + " : choisissez une carte"), 20], {'ancre': "w"});
    crises = $attr(p, 'nouvelles_crises');
    texte = ($vrai(crises) ? $add("Crises ajoutées à votre paquet : ", $m(", ", 'join', [(() => { const $r226 = []; for (const $x227 of $iter(crises)) { let c; c = $x227; $r226.push($m($attr($get(CARTES, c), 'nom'), 'lower', [], null)); } return $r226; })()], null)) : "Aucune nouvelle crise");
    $methode(self, 'texte', [144, 630, texte, 13, ($vrai(crises) ? $get(FAMILLES, "crise") : VERT), true], {'largeur': 330});
    $methode(self, 'texte', [144, 682, "Elle entre dans votre paquet et reviendra dans votre main. Tout l'écran reste consultable.", 12, DOUX], {'largeur': 330});
    $methode(self, 'bouton', [144, 728, 420, 762, "Ne rien prendre : +1 soutien", $fonction(() => self.recompense(null), [])], {'taille': 13});
    for (const $x231 of $iter($py.enumerate($attr(p, 'offres')))) {
      const $v232 = $deplier($x231, 2);
      i = $v232[0];
      cle = $v232[1];
      q = $methode(self, 'carte', [$add(530, $mul(i, 206)), 581.5, cle], {'tag': ("" + "offre" + $format(i, "")), 'numero': $add(i, 1)});
      $methode(self, 'activer', [...$iter(q), (($d234) => $fonction((i = $d234) => self.recompense(i), ['i']))(i)], {'cle': cle});
    }
    return null;
  }
  paquet() {
    const self = this;
    let bonus, c, cle, cond, des, fait, fond, i, n, nom, noms, p, pas, sens, seuil, titre, toutes, x, y;
    p = $attr(self, 'partie');
    fond = $methode(self, 'arrondi', [262, 76, 900, 558, 20], {'fill': PANNEAU, 'outline': BLEU, 'width': 2});
    $methode($attr(self, 'cv'), 'itemconfig', [fond], {'tags': "menu"});
    toutes = $attr(p, 'toutes');
    self.titre(581, 102, ("" + "Votre paquet : " + $format($py.len(toutes), "") + " cartes"), 22);
    noms = $py.sorted($py.set(toutes), new $Cles({'key': $fonction((c) => [$m($py.list(FAMILLES), 'index', [famille($get(CARTES, c))], null), $attr($get(CARTES, c), 'nom')], ['c'])}));
    pas = $py.min(31, (280 / math.ceil(($py.len(noms) / 3))));
    for (const $x238 of $iter($py.enumerate(noms))) {
      const $v239 = $deplier($x238, 2);
      i = $v239[0];
      cle = $v239[1];
      const $v240 = $deplier([$add(274, $mul($modulo(i, 3), 206)), $add(120, $mul($quotient(i, 3), pas))], 2);
      x = $v240[0];
      y = $v240[1];
      const $v241 = $deplier([$get(FAMILLES, famille($get(CARTES, cle))), $m(toutes, 'count', [cle], null)], 2);
      c = $v241[0];
      n = $v241[1];
      $methode(self, 'arrondi', [x, y, $add(x, 202), $moins($add(y, pas), 3), 7], {'fill': PANNEAU2, 'outline': c});
      illustrer($attr(self, 'cv'), cle, $add(x, 17), $moins($add(y, (pas / 2)), 1.5), ($mul(0.55, pas) / 31), c, PANNEAU2, "");
      $methode(self, 'texte', [$add(x, 33), $moins($add(y, (pas / 2)), 1.5), $add($attr($get(CARTES, cle), 'nom'), ((n > 1) ? ("" + " × " + $format(n, "")) : "")), 11], {'gras': true, 'ancre': "w"});
    }
    self.texte(276, 404, "PALIERS : UN BONUS UNIQUE QUAND LE MONDE Y ARRIVE", 11, DOUX, true);
    for (const $x244 of $iter($py.enumerate(PALIERS))) {
      const $v245 = $deplier($x244, 2);
      i = $v245[0];
      const $v246 = $deplier($v245[1], 6);
      nom = $v246[0];
      sens = $v246[1];
      seuil = $v246[2];
      des = $v246[3];
      bonus = $v246[4];
      titre = $v246[5];
      const $v247 = $deplier([$add(274, $mul($modulo(i, 3), 206)), $add(424, $mul($quotient(i, 3), 40))], 2);
      x = $v247[0];
      y = $v247[1];
      fait = $dans(titre, $attr(p, 'atteints'));
      $methode(self, 'arrondi', [x, y, $add(x, 202), $add(y, 34), 7], {'fill': PANNEAU2, 'outline': ($vrai(fait) ? VERT : BORD)});
      self.texte($add(x, 10), $add(y, 10), $add($add(($vrai(fait) ? "✓ " : ""), titre), ("" + "  +" + $format(bonus, ""))), 11, ($vrai(fait) ? VERT : TEXTE), true, "w");
      cond = $add(texte_condition([nom, sens, seuil]), ($vrai(des) ? ("" + ", dès " + $format(des, "")) : ""));
      $methode(self, 'texte', [$add(x, 10), $add(y, 25), cond, 10, DOUX], {'ancre': "w"});
    }
    $methode(self, 'bouton', [501, 512, 661, 544, "Fermer (P)", $attr(self, 'basculer_paquet')], {'taille': 13});
    return null;
  }
  icone(cle, x, y, c) {
    const self = this;
    let a, b, bloc, cv, depart, disque, fin, forme, h, na, nb, r, ta, tb;
    cv = $attr(self, 'cv');
    disque = (($d251) => $fonction((a, b, r, f = $d251) => $methode(cv, 'create_oval', [$moins($add(x, a), r), $moins($add(y, b), r), $add($add(x, a), r), $add($add(y, b), r)], {'fill': f, 'outline': ""}), ['a', 'b', 'r', 'f']))(c);
    bloc = (($d253) => $fonction((a, b, a2, b2, f = $d253) => $methode(cv, 'create_rectangle', [$add(x, a), $add(y, b), $add(x, a2), $add(y, b2)], {'fill': f, 'outline': ""}), ['a', 'b', 'a2', 'b2', 'f']))(c);
    forme = (($d255) => $fonction((...$a) => { const $k = $motscles($a); const f = $prendre($k, 'f', () => $d255); const q = $a; return $methode(cv, 'create_polygon', [...$iter((() => { const $r256 = []; for (const $x257 of $iter($py.enumerate(q))) { let i, v; const $v258 = $deplier($x257, 2); i = $v258[0]; v = $v258[1]; $r256.push($add(v, $get([x, y], $modulo(i, 2)))); } return $r256; })())], {'fill': f, 'outline': ""}); }, null))(c);
    if ($egal(cle, "famille")) {
      for (const $x260 of $iter([[(-10), (-9), 5, 15], [10, (-9), 5, 15], [0, 1, 4, 9]])) {
        const $v261 = $deplier($x260, 4);
        a = $v261[0];
        b = $v261[1];
        r = $v261[2];
        h = $v261[3];
        disque(a, b, r);
        forme($moins($moins(a, r), 2), $add($add($add(b, r), 1), h), $add($add(a, r), 2), $add($add($add(b, r), 1), h), $moins($add(a, r), 1), $add($add(b, r), 1), $add($moins(a, r), 1), $add($add(b, r), 1));
      }
    } else if ($egal(cle, "industrie")) {
      forme((-17), 15, (-17), (-1), (-7), (-8), (-7), (-1), 3, (-8), 3, (-1), 9, (-4), 9, 15);
      bloc(11, (-15), 17, 15);
    } else if ($egal(cle, "ressources")) {
      for (const $x262 of $iter([100, 220, 340])) {
        depart = $x262;
        $methode(cv, 'create_arc', [$moins(x, 12), $moins(y, 12), $add(x, 12), $add(y, 12)], {'start': depart, 'extent': 85, 'style': "arc", 'outline': c, 'width': 5});
        fin = math.radians(depart);
        const $v264 = $deplier([$mul(12, math.cos(fin)), $mul((-12), math.sin(fin))], 2);
        a = $v264[0];
        b = $v264[1];
        const $v265 = $deplier([math.sin(fin), math.cos(fin)], 2);
        ta = $v265[0];
        tb = $v265[1];
        const $v266 = $deplier([math.cos(fin), (-math.sin(fin))], 2);
        na = $v266[0];
        nb = $v266[1];
        forme($add(a, $mul(7, na)), $add(b, $mul(7, nb)), $moins(a, $mul(7, na)), $moins(b, $mul(7, nb)), $add(a, $mul(9, ta)), $add(b, $mul(9, tb)));
      }
    } else if ($egal(cle, "pollution")) {
      forme(0, (-17), 10, 1, (-10), 1);
      disque(0, 5, 11);
      disque((-4), 7, 3, PANNEAU);
    } else if ($egal(cle, "agriculture")) {
      $methode(cv, 'create_line', [x, $moins(y, 6), x, $add(y, 17)], {'fill': c, 'width': 3});
      for (const $x268 of $iter([(-8), 0, 8])) {
        b = $x268;
        forme(0, $add(b, 6), (-11), $add(b, 1), (-11), $moins(b, 7), 0, b);
        forme(0, $add(b, 6), 11, $add(b, 1), 11, $moins(b, 7), 0, b);
      }
      disque(0, (-13), 4);
    } else if ($egal(cle, "sols")) {
      forme(0, (-16), 18, (-7), 0, 2, (-18), (-7));
      for (const $x269 of $iter([0, 8])) {
        b = $x269;
        forme((-18), b, 0, $add(b, 9), 18, b, 18, $add(b, 5), 0, $add(b, 14), (-18), $add(b, 5));
      }
    }
    return null;
  }
  scene(x0, y0, x1, y1) {
    const self = this;
    let _, cadre, cv, gravite, k, msg, n, p;
    const $v270 = $deplier([$attr(self, 'partie'), $attr(self, 'cv')], 2);
    p = $v270[0];
    cv = $v270[1];
    $attr(self, 'paysage').dessiner([x0, y0, x1, y1], etat_du_monde($attr(p, 'valeur'), $attr(p, 'niveaux')));
    cadre = $py.dict(new $Cles({'fill': FOND, 'outline': FOND}));
    $methode(cv, 'create_rectangle', [(-3000), (-3000), $moins(x0, 1), 3000], {...$objet(cadre)});
    $methode(cv, 'create_rectangle', [$add(x1, 1), (-3000), 3000, 3000], {...$objet(cadre)});
    const $v273 = $deplier($get($attr(p, 'journal'), (-1)), 3);
    _ = $v273[0];
    gravite = $v273[1];
    msg = $v273[2];
    $methode(self, 'arrondi', [$add(x0, 10), $add(y0, 10), $moins(x1, 184), $add(y0, 38), 9], {'fill': PANNEAU, 'outline': (!$egal(gravite, "info") ? $get(COULEURS, gravite) : BORD)});
    self.texte($add(x0, 22), $add(y0, 24), ("" + $format($get(SIGNES, gravite), "") + "  " + $format($m(msg, 'rstrip', ["."], null), "")), 13, (!$egal(gravite, "info") ? $get(COULEURS, gravite) : TEXTE), true, "w");
    n = $py.min(5, math.ceil($py.sum((() => { const $r275 = []; for (const $x276 of $iter($py.map($attr(self, 'gravite'), INDICATEURS))) { let g; g = $x276; $r275.push(($egal(g, 2) ? 1 : ($vrai(g) ? 0.5 : 0))); } return $r275; })())));
    $attr(self, 'son').danger = ($egal($attr(p, 'etat'), "en cours") ? n : 0);
    $methode(self, 'arrondi', [$moins(x1, 176), $add(y0, 10), $moins(x1, 10), $add(y0, 38), 9], {'fill': PANNEAU, 'outline': BORD});
    self.texte($moins(x1, 166), $add(y0, 24), "DANGER", 12, DOUX, true, "w");
    for (const $x278 of $iter($py.range(5))) {
      k = $x278;
      self.etoile($add($moins(x1, 102), $mul(19, k)), $add(y0, 24), 8.5, ((k < n) ? ROUGE : PANNEAU2));
    }
    if ((!$vrai($attr(self, 'courbes')) && !$vrai($attr(self, 'choisi')))) {
      $methode(self, 'cinq_courbes', [$add(x0, 10), $add(y0, 12), $moins(x1, 10), $moins(y1, 4)], {'sur_photo': true});
    }
    return null;
  }
  gravite(indicateur) {
    const self = this;
    let _, k, sens, seuils, v, var$;
    const $v280 = $deplier(indicateur, 7);
    var$ = $v280[0];
    _ = $v280[1];
    k = $v280[2];
    _ = $v280[3];
    _ = $v280[4];
    seuils = $v280[5];
    sens = $v280[6];
    if (!$vrai(seuils)) {
      return 0;
    }
    v = ($attr(self, 'partie').valeur(var$) / k);
    return (($mul($moins(v, $get(seuils, 1)), sens) > 0) ? 2 : (($mul($moins(v, $get(seuils, 0)), sens) > 0) ? 1 : 0));
    return null;
  }
  etoile(x, y, r, couleur) {
    const self = this;
    let a, d, i, q;
    q = [];
    for (const $x281 of $iter($py.range(10))) {
      i = $x281;
      const $v282 = $deplier([$add(((-math.pi) / 2), ($mul(i, math.pi) / 5)), ($egal($modulo(i, 2), 0) ? r : $mul(r, 0.45))], 2);
      a = $v282[0];
      d = $v282[1];
      q = $iadd(q, [$add(x, $mul(d, math.cos(a))), $add(y, $mul(d, math.sin(a)))]);
    }
    $methode($attr(self, 'cv'), 'create_polygon', [...$iter(q)], {'fill': couleur, 'outline': FOND, 'width': 1});
    return null;
  }
  cinq_courbes(x0, y0, x1, y1, sur_photo = false) {
    const self = this;
    let X, couleur, cv, dec, discret, echelle, f, facteur, fins, grille, gx0, gx1, gy0, gy1, i, nom, p, pts, px, py, serie, t, unite, valeur, var$, y;
    const $v284 = $deplier([$attr(self, 'partie'), $attr(self, 'cv')], 2);
    p = $v284[0];
    cv = $v284[1];
    const $v285 = $deplier(($vrai(sur_photo) ? [TEXTE, TEXTE] : [BORD, DOUX]), 2);
    grille = $v285[0];
    discret = $v285[1];
    if (!$vrai(sur_photo)) {
      $methode(self, 'texte', [x0, y0, "Les cinq courbes du monde", 14], {'gras': true});
      self.texte(x0, $add(y0, 20), "Chaque courbe a sa propre échelle. Cliquez sur un indicateur pour le détail.", 11, DOUX);
    }
    const $v287 = $deplier([$add(x0, 12), $add(y0, 46), $moins(x1, 138), $moins(y1, 22)], 4);
    gx0 = $v287[0];
    gy0 = $v287[1];
    gx1 = $v287[2];
    gy1 = $v287[3];
    X = $fonction((t) => $add(gx0, $mul(($moins(t, 1900) / 200), $moins(gx1, gx0))), ['t']);
    for (const $x288 of $iter([1900, 1950, 2000, 2050, 2100])) {
      t = $x288;
      $methode(cv, 'create_line', [X(t), ($vrai(sur_photo) ? $moins(gy1, 6) : gy0), X(t), gy1], {'fill': grille});
      self.texte(X(t), $add(gy1, 12), t, ($vrai(sur_photo) ? 11 : 10), discret, sur_photo, "center");
    }
    $methode(cv, 'create_line', [gx0, gy1, gx1, gy1], {'fill': grille});
    for (const $x291 of $iter($py.sorted($ens((() => { const $r292 = []; for (const $x293 of $iter($attr(p, 'decisions'))) { let d; d = $x293; $r292.push($get(d, 0)); } return $r292; })())))) {
      t = $x291;
      $methode(cv, 'create_polygon', [X(t), $moins(gy1, 7), $moins(X(t), 4), gy1, $add(X(t), 4), gy1], {'fill': TEXTE, 'outline': ""});
    }
    fins = [];
    for (const $x295 of $iter(MAJEURES)) {
      const $v296 = $deplier($x295, 7);
      var$ = $v296[0];
      nom = $v296[1];
      couleur = $v296[2];
      echelle = $v296[3];
      facteur = $v296[4];
      dec = $v296[5];
      unite = $v296[6];
      serie = $get($attr(p, 'historique'), var$);
      if ((echelle == null)) {
        const $v297 = $deplier([$get(serie, 0), ($get(serie, 0) / 100)], 2);
        echelle = $v297[0];
        facteur = $v297[1];
      }
      echelle = $py.max(echelle, $mul(1.03, $py.max(serie)));
      pts = (() => { const $r298 = []; for (const $x300 of $iter($py.zip($attr(p, 'annees'), serie))) { let t, v; const $v301 = $deplier($x300, 2); t = $v301[0]; v = $v301[1]; for (const $x299 of $iter([X(t), $moins(gy1, $mul((v / echelle), $moins(gy1, gy0)))])) { let q; q = $x299; $r298.push(q); } } return $r298; })();
      if ($vrai(sur_photo)) {
        couleur = melange(couleur, "#ffffff", 0.22);
        $methode(cv, 'create_line', [...$iter(pts)], {'fill': "#0c0716", 'width': 6.5, 'joinstyle': "round"});
      }
      $methode(cv, 'create_line', [...$iter(pts)], {'fill': couleur, 'width': 3, 'joinstyle': "round"});
      $methode(cv, 'create_oval', [$moins($get(pts, (-2)), 4), $moins($get(pts, (-1)), 4), $add($get(pts, (-2)), 4), $add($get(pts, (-1)), 4)], {'fill': couleur, 'outline': PANNEAU, 'width': 2});
      $m(fins, 'append', [[$get(pts, (-1)), $get(pts, (-2)), $get(pts, (-1)), couleur, nom, ("" + $format(nombre(($get(serie, (-1)) / facteur), dec), "") + " " + $format(unite, ""))]], null);
    }
    $m(fins, 'sort', [], null);
    for (const $x305 of $iter($py.enumerate(fins))) {
      const $v306 = $deplier($x305, 2);
      i = $v306[0];
      f = $v306[1];
      $set(f, 0, $py.max($get(f, 0), $add(gy0, 12), ($vrai(i) ? $add($get($get(fins, $moins(i, 1)), 0), 34) : 0)));
    }
    for (const $x307 of $iter($py.range($moins($py.len(fins), 1), (-1), (-1)))) {
      i = $x307;
      $set($get(fins, i), 0, $py.min($get($get(fins, i), 0), ($egal(i, $moins($py.len(fins), 1)) ? $moins(gy1, 10) : $moins($get($get(fins, $add(i, 1)), 0), 34))));
    }
    for (const $x308 of $iter(fins)) {
      const $v309 = $deplier($x308, 6);
      y = $v309[0];
      px = $v309[1];
      py = $v309[2];
      couleur = $v309[3];
      nom = $v309[4];
      valeur = $v309[5];
      if ($vrai(sur_photo)) {
        $methode(self, 'arrondi', [$add(gx1, 8), $moins(y, 16), x1, $add(y, 16), 7], {'fill': PANNEAU, 'outline': ""});
        $methode(cv, 'create_line', [$add(px, 5), py, $add(gx1, 8), y], {'fill': couleur, 'dash': [2, 4]});
      } else {
        $methode(cv, 'create_line', [$add(px, 5), py, $add(gx1, 14), y], {'fill': grille, 'dash': [2, 3]});
      }
      $methode(cv, 'create_rectangle', [$add(gx1, 14), $moins(y, 14), $add(gx1, 19), $add(y, 14)], {'fill': couleur, 'outline': ""});
      $methode(self, 'texte', [$add(gx1, 26), $moins(y, 8), nom, 12], {'gras': true, 'ancre': "w"});
      $methode(self, 'texte', [$add(gx1, 26), $add(y, 8), valeur, 12, DOUX], {'ancre': "w"});
    }
    return null;
  }
  indicateurs() {
    const self = this;
    let _, bas, c, d, ecart, fond, g, haut, i, ind, k, nom, p, pts, serie, seuils, t, tag, unite, v, var$, y;
    p = $attr(self, 'partie');
    for (const $x316 of $iter($py.enumerate(INDICATEURS))) {
      const $v317 = $deplier($x316, 2);
      i = $v317[0];
      ind = $v317[1];
      const $v318 = $deplier(ind, 7);
      var$ = $v318[0];
      nom = $v318[1];
      k = $v318[2];
      d = $v318[3];
      unite = $v318[4];
      seuils = $v318[5];
      _ = $v318[6];
      y = $add(76, $mul(i, 30));
      v = (p.valeur(var$) / k);
      g = ($vrai(seuils) ? self.gravite(ind) : 0);
      c = ($vrai(seuils) ? $get([VERT, ORANGE, ROUGE], g) : TEXTE);
      tag = ("" + "ind" + $format(i, ""));
      fond = ($egal(var$, $attr(self, 'choisi')) ? PANNEAU2 : PANNEAU);
      $methode(self, 'arrondi', [912, y, 1268, $add(y, 27), 7], {'fill': fond, 'outline': ($egal(var$, $attr(self, 'choisi')) ? BLEU : ($egal(g, 2) ? ROUGE : BORD)), 'width': ($egal(g, 2) ? 2 : 1), 'tags': [tag, ("" + "cadre_" + $format(var$, ""))]});
      for (const $x320 of $iter([$methode(self, 'texte', [922, $add(y, 13.5), nom, 12, DOUX], {'ancre': "w"}), self.texte(1192, $add(y, 13.5), ("" + $format(nombre(v, d), "") + " " + $format(unite, "")), 13, c, true, "e")])) {
        t = $x320;
        $methode($attr(self, 'cv'), 'itemconfig', [t], {'tags': tag});
      }
      serie = $tranche($get($attr(p, 'historique'), var$), (-101), null, null);
      const $v323 = $deplier([$py.min(serie), $py.max(serie)], 2);
      bas = $v323[0];
      haut = $v323[1];
      ecart = $ou($moins(haut, bas), () => 1);
      pts = (() => { const $r324 = []; for (const $x326 of $iter($py.enumerate(serie))) { let j, s; const $v327 = $deplier($x326, 2); j = $v327[0]; s = $v327[1]; for (const $x325 of $iter([$add(1200, $mul(j, 0.61)), $moins($add(y, 23), ($mul(19, $moins(s, bas)) / ecart))])) { let q; q = $x325; $r324.push(q); } } return $r324; })();
      $methode($attr(self, 'cv'), 'create_polygon', [1200, $add(y, 25), ...$iter(pts), $get(pts, (-2)), $add(y, 25)], {'fill': melange(fond, BLEU, 0.18), 'outline': "", 'tags': tag});
      $methode($attr(self, 'cv'), 'create_line', [...$iter(pts)], {'fill': BLEU, 'width': 2, 'tags': tag});
      $attr(self, 'cv').tag_bind(tag, "<Button-1>", (($d330) => $fonction((_e, v = $d330) => self.choisir(v), ['_e', 'v']))(var$));
    }
    return null;
  }
  choisir(var$) {
    const self = this;
    self.choisi = ($egal(var$, $attr(self, 'choisi')) ? null : var$);
    self.dessiner();
    return null;
  }
  journal() {
    const self = this;
    let annee, bas, c, cle, couleur, fond, gain, gravite, haut, i, msg, p, raison, t, tag, y;
    p = $attr(self, 'partie');
    self.panneau(912, 410, 1268, 558);
    haut = 417;
    if ($vrai($attr(p, 'installees'))) {
      self.texte(924, 415, "INSTALLATIONS : CLIQUEZ POUR AGIR", 11, DOUX, true);
      for (const $x331 of $iter($py.enumerate($attr(p, 'installees')))) {
        const $v332 = $deplier($x331, 2);
        i = $v332[0];
        cle = $v332[1];
        const $v333 = $deplier([$get(CARTES, cle), $add(431, $mul(i, 25)), ("" + "inst" + $format(cle, ""))], 3);
        c = $v333[0];
        y = $v333[1];
        tag = $v333[2];
        raison = p.refus_activer(cle);
        couleur = (!$vrai(raison) ? $get(FAMILLES, famille(c)) : BORD);
        fond = $methode(self, 'arrondi', [922, y, 1258, $add(y, 22), 7], {'fill': PANNEAU2, 'outline': couleur, 'tags': tag});
        $methode($attr(self, 'cv'), 'create_oval', [926, $add(y, 2), 944, $add(y, 20)], {'fill': (!$vrai(raison) ? JAUNE : BORD), 'outline': "", 'tags': tag});
        $methode($attr(self, 'cv'), 'itemconfig', [self.texte(935, $add(y, 11), $get($attr(c, 'usage'), 0), 11, FOND, true, "center")], {'tags': tag});
        $methode($attr(self, 'cv'), 'itemconfig', [self.texte(951, $add(y, 11), $attr(c, 'nom'), 11, (!$vrai(raison) ? TEXTE : DOUX), true, "w")], {'tags': tag});
        gain = ($dans(cle, $attr(p, 'servies')) ? "déjà fait ce tour" : $add("→ ", $get($attr(c, 'usage'), 3)));
        $methode($attr(self, 'cv'), 'itemconfig', [$methode(self, 'texte', [1252, $add(y, 11), gain, 11, (!$vrai(raison) ? TEXTE : DOUX)], {'ancre': "e"})], {'tags': tag});
        $attr(self, 'cv').tag_bind(tag, "<Button-1>", (($d340) => $fonction((_e, k = $d340) => self.action($fonction(() => $attr(self, 'partie').activer(k), []), $attr(self, 'partie').refus_activer(k)), ['_e', 'k']))(cle));
        $attr(self, 'cv').tag_bind(tag, "<Enter>", (($d341, $d342) => $fonction((_e, k = $d341, f = $d342) => [$methode($attr(self, 'cv'), 'itemconfig', [f], {'outline': TEXTE}), self.survoler(k), $methode($attr(self, 'cv'), 'itemconfig', ["consigne"], {'text': ("" + $format($attr($get(CARTES, k), 'nom'), "") + ", pour " + $format($get($attr($get(CARTES, k), 'usage'), 0), "") + " soutien : " + $format($get($attr($get(CARTES, k), 'usage'), 3), "")), 'fill': TEXTE})], ['_e', 'k', 'f']))(cle, fond));
        $attr(self, 'cv').tag_bind(tag, "<Leave>", (($d345, $d346) => $fonction((_e, f = $d345, c = $d346) => [$methode($attr(self, 'cv'), 'itemconfig', [f], {'outline': c}), self.quitter_survol(), $methode($attr(self, 'cv'), 'itemconfig', ["consigne"], {'text': self.consigne(), 'fill': DOUX})], ['_e', 'f', 'c']))(fond, couleur));
      }
      haut = $add(435, $mul(25, $py.len($attr(p, 'installees'))));
    }
    if ((haut > 535)) {
      return null;
    }
    self.texte(924, haut, "JOURNAL DU MONDE", 11, DOUX, true);
    y = $add(haut, 18);
    for (const $x349 of $iter($py.reversed($attr(p, 'journal')))) {
      const $v350 = $deplier($x349, 3);
      annee = $v350[0];
      gravite = $v350[1];
      msg = $v350[2];
      t = $methode(self, 'texte', [924, y, ("" + $format(annee, "") + "  " + $format($get(SIGNES, gravite), "") + " " + $format($m(msg, 'rstrip', ["."], null), "")), 12, $get(COULEURS, gravite)], {'largeur': 334});
      bas = $get($attr(self, 'cv').bbox(t), 3);
      if ((bas > 554)) {
        $attr(self, 'cv').delete(t);
        break;
      }
      y = $add(bas, 5);
    }
    return null;
  }
  bilan() {
    const self = this;
    let b, cv, fin, i, maxi, nom, p, suite, texte, titre, x, x0, x1, y, y0, y1;
    const $v352 = $deplier([$attr(self, 'partie'), $attr(self, 'partie').bilan(), $attr(self, 'cv')], 3);
    p = $v352[0];
    b = $v352[1];
    cv = $v352[2];
    const $v353 = $deplier([310, 84, 970, 690], 4);
    x0 = $v353[0];
    y0 = $v353[1];
    x1 = $v353[2];
    y1 = $v353[3];
    $methode(self, 'arrondi', [x0, y0, x1, y1, 20], {'fill': PANNEAU, 'outline': ($egal($attr(p, 'etat'), "effondrement") ? ROUGE : VERT), 'width': 3});
    self.titre(640, $add(y0, 38), $get(b, "titre"), 28);
    fin = ($egal($attr(p, 'etat'), "terminee") ? "Vous avez atteint 2100." : ("" + "La civilisation s'est effondrée en " + $format($py.int($attr(p, 'annee')), "") + "."));
    i = $moins($py.len($attr(p, 'annees')), 1);
    fin = $iadd(fin, ("" + " Population : " + $format(nombre((p.valeur("population") / 1000000000.0), 1), "") + " milliards (sans action : " + $format(nombre(($get($get($attr(p, 'sans_action'), "population"), i) / 1000000000.0), 1), "") + ")."));
    $methode(self, 'texte', [640, $add(y0, 68), fin, 14, DOUX], {'ancre': "center"});
    self.titre(640, $add(y0, 112), ("" + $format($get(b, "total"), "") + " / 1000"), 42, TEXTE);
    if ($egal($attr(p, 'etat'), "terminee")) {
      suite = ($vrai($get(b, "suivant")) ? $m("titre suivant, « {} », à {} points", 'format', [...$iter($get(b, "suivant"))], null) : "c'est le plus haut titre");
      $methode(self, 'texte', [640, $add(y0, 147), ("" + "Départ en " + $format($attr(p, 'debut'), "") + $format(($vrai($attr(p, 'expert')) ? ", mode expert" : ""), "") + " : " + $format(suite, "")), 13, DOUX], {'ancre': "center"});
    }
    for (const $x357 of $iter($py.enumerate($get(b, "lignes")))) {
      const $v358 = $deplier($x357, 2);
      i = $v358[0];
      const $v359 = $deplier($v358[1], 3);
      nom = $v359[0];
      x = $v359[1];
      maxi = $v359[2];
      y = $add($add(y0, 180), $mul(i, 28));
      $methode(self, 'texte', [$add(x0, 50), y, nom, 13], {'ancre': "w"});
      $methode(cv, 'create_rectangle', [$add(x0, 290), $moins(y, 5), $add(x0, 500), $add(y, 5)], {'fill': PANNEAU2, 'outline': ""});
      $methode(cv, 'create_rectangle', [$add(x0, 290), $moins(y, 5), $add($add(x0, 290), ($mul(210, x) / maxi)), $add(y, 5)], {'fill': BLEU, 'outline': ""});
      $methode(self, 'texte', [$moins(x1, 50), y, ("" + $format(x, ("" + ".0f")) + " / " + $format(maxi, "")), 13], {'ancre': "e"});
    }
    y = $add(y0, 296);
    $methode(cv, 'create_line', [$add(x0, 50), y, $moins(x1, 50), y], {'fill': BORD});
    y = $iadd(y, 14);
    for (const $x365 of $iter(p.recit())) {
      const $v366 = $deplier($x365, 2);
      titre = $v366[0];
      texte = $v366[1];
      self.texte($add(x0, 50), y, $m(titre, 'upper', [], null), 12, BLEU, true);
      y = $add($get(cv.bbox($methode(self, 'texte', [$add(x0, 50), $add(y, 19), texte, 14], {'largeur': $moins($moins(x1, x0), 100)})), 3), 12);
    }
    $methode(self, 'bouton', [$add(x0, 70), $moins(y1, 62), $add(x0, 310), $moins(y1, 20), "Voir les courbes", $attr(self, 'ouvrir_explorateur')], {'taille': 15});
    $methode(self, 'bouton', [$moins(x1, 310), $moins(y1, 62), $moins(x1, 70), $moins(y1, 20), "Nouvelle partie", $attr(self, 'accueil')], {'plein': true, 'taille': 15, 'couleur': VERT});
    return null;
  }
  ouvrir_aide() {
    const self = this;
    self.voir_aide = !$vrai($attr(self, 'voir_aide'));
    if ($vrai($attr(self, 'partie'))) {
      self.dessiner();
    } else if ($vrai($attr(self, 'voir_aide'))) {
      self.aide();
    } else {
      $attr(self, 'cv').delete("aide");
    }
    return null;
  }
  aide() {
    const self = this;
    let col, cv, fond, i, rubriques, t, texte, titre, x, y;
    if (!$vrai($attr(self, 'voir_aide'))) {
      return null;
    }
    cv = $attr(self, 'cv');
    fond = $methode(cv, 'create_rectangle', [(-20), (-20), $add(L, 20), $add(H, 20)], {'fill': FOND, 'outline': "", 'tags': "aide"});
    cv.tag_bind(fond, "<Button-1>", $fonction((_e) => null, ['_e']));
    self.titre(40, 38, "Comment jouer", 28, TEXTE, "w");
    $methode(self, 'bouton', [$moins(L, 190), 20, $moins(L, 40), 56, "Fermer (H)", $attr(self, 'ouvrir_aide')], {'taille': 12});
    for (const $x372 of $iter($py.enumerate(AIDE))) {
      const $v373 = $deplier($x372, 2);
      col = $v373[0];
      rubriques = $v373[1];
      const $v374 = $deplier([$add(40, $mul(col, 625)), 84], 2);
      x = $v374[0];
      y = $v374[1];
      for (const $x375 of $iter(rubriques)) {
        const $v376 = $deplier($x375, 2);
        titre = $v376[0];
        texte = $v376[1];
        self.texte(x, y, $m(titre, 'upper', [], null), 13, BLEU, true);
        t = $methode(self, 'texte', [x, $add(y, 22), texte, 14, TEXTE], {'largeur': 585});
        y = $add($get(cv.bbox(t), 3), 20);
      }
    }
    for (const $x378 of $iter(cv.find_all())) {
      i = $x378;
      if ((i > fond)) {
        cv.addtag_withtag("aide", i);
      }
    }
    return null;
  }
  ouvrir_credits() {
    const self = this;
    let DOSSIER, barre, f, photos, t;
    if (($vrai($py.getattr(self, "fen_credits", null)) && $vrai($attr(self, 'fen_credits').winfo_exists()))) {
      $attr(self, 'fen_credits').lift();
      return null;
    }
    DOSSIER = $modules['jeu.photos'].DOSSIER;
    const $v379 = $methode(tk, 'Toplevel', [$attr(self, 'racine')], {'bg': PANNEAU});
    f = $v379;
    self.fen_credits = $v379;
    $m(f, 'title', ["Crédits"], null);
    f.geometry("820x600");
    barre = tk.Scrollbar(f);
    $methode(barre, 'pack', [], {'side': "right", 'fill': "y"});
    t = $methode(tk, 'Text', [f], {'bg': PANNEAU, 'fg': TEXTE, 'font': [POLICE, 12], 'wrap': "word", 'padx': 20, 'pady': 16, 'relief': "flat", 'highlightthickness': 0, 'yscrollcommand': $attr(barre, 'set')});
    $methode(t, 'pack', [], {'fill': "both", 'expand': true});
    $methode(barre, 'config', [], {'command': $attr(t, 'yview')});
    try {
      photos = $methode((DOSSIER / "CREDITS.txt"), 'read_text', [], {'encoding': "utf-8"});
    } catch ($erreur) {
      photos = "Fichier des crédits introuvable.";
    }
    $m(t, 'insert', ["end", $add("WORLD3 : LES LIMITES À LA CROISSANCE\n\nModèle : World3-03, de Donella Meadows, Dennis Meadows et Jørgen Randers (« Les limites à la croissance », 1972 ; mise à jour de 2004), traduit en Python pour ce jeu.\nLes règles du jeu (cartes, soutien politique, crises, score) sont ajoutées au modèle.\n\n", photos)], null);
    $methode(t, 'config', [], {'state': "disabled"});
    return null;
  }
  ouvrir_explorateur() {
    const self = this;
    let f, gauche;
    if (!$vrai($attr(self, 'partie'))) {
      return null;
    }
    if ($vrai($attr(self, 'explorateur'))) {
      $attr(self, 'explorateur').lift();
      return null;
    }
    const $v387 = $methode(tk, 'Toplevel', [$attr(self, 'racine')], {'bg': FOND});
    f = $v387;
    self.explorateur = $v387;
    $m(f, 'title', ["Explorateur : toutes les variables de World3"], null);
    f.protocol("WM_DELETE_WINDOW", $attr(self, 'fermer_explorateur'));
    gauche = $methode(tk, 'Frame', [f], {'bg': FOND});
    $methode(gauche, 'pack', [], {'side': "left", 'fill': "y", 'padx': 10, 'pady': 10});
    self.filtre = tk.StringVar(f);
    $methode($methode(tk, 'Label', [gauche], {'text': "Rechercher une variable", 'bg': FOND, 'fg': DOUX, 'font': [POLICE, 11]}), 'pack', [], {'anchor': "w"});
    $methode($methode(tk, 'Entry', [gauche], {'textvariable': $attr(self, 'filtre'), 'bg': PANNEAU2, 'fg': TEXTE, 'insertbackground': TEXTE, 'relief': "flat", 'highlightthickness': 0, 'font': [POLICE, 13]}), 'pack', [], {'fill': "x", 'pady': 6});
    self.liste = $methode(tk, 'Listbox', [gauche], {'width': 58, 'height': 24, 'bg': PANNEAU, 'fg': TEXTE, 'selectbackground': BLEU, 'selectforeground': FOND, 'relief': "flat", 'highlightthickness': 0, 'exportselection': false, 'font': [POLICE, 12]});
    $methode($attr(self, 'liste'), 'pack', [], {'fill': "y", 'expand': true});
    self.cv2 = $methode(tk, 'Canvas', [f], {'width': 640, 'height': 460, 'bg': PANNEAU, 'highlightthickness': 0});
    $methode($attr(self, 'cv2'), 'pack', [], {'side': "right", 'padx': [0, 10], 'pady': 10});
    self.var_exp = $ou($attr(self, 'choisi'), () => "population");
    $attr(self, 'filtre').trace_add("write", $fonction((..._) => self.filtrer(), null));
    $attr(self, 'liste').bind("<<ListboxSelect>>", $attr(self, 'selection'));
    self.filtrer();
    self.tracer_explorateur();
    return null;
  }
  filtrer() {
    const self = this;
    let mot, v;
    mot = sans_accent($m($attr(self, 'filtre'), 'get', [], null));
    self.noms = $py.sorted((() => { const $r399 = []; for (const $x400 of $iter(NOMS)) { let v; v = $x400; if ($dans(mot, sans_accent($get(NOMS, v)))) { $r399.push(v); } } return $r399; })(), new $Cles({'key': $fonction((v) => sans_accent($get(NOMS, v)), ['v'])}));
    $attr(self, 'liste').delete(0, "end");
    for (const $x401 of $iter($attr(self, 'noms'))) {
      v = $x401;
      $m($attr(self, 'liste'), 'insert', ["end", $get(NOMS, v)], null);
    }
    return null;
  }
  selection(_evt) {
    const self = this;
    if ($vrai($attr(self, 'liste').curselection())) {
      self.var_exp = $get($attr(self, 'noms'), $get($attr(self, 'liste').curselection(), 0));
      self.tracer_explorateur();
    }
    return null;
  }
  tracer_explorateur() {
    const self = this;
    let exp, maxi, nom, p, unite, v;
    const $v402 = $deplier([$attr(self, 'partie'), $attr(self, 'var_exp')], 2);
    p = $v402[0];
    v = $v402[1];
    $attr(self, 'cv2').delete("all");
    const $v403 = $deplier([$get(NOMS, v), $get(UNITES, $get($get(VARIABLES, v), 1))], 2);
    nom = $v403[0];
    unite = $v403[1];
    maxi = $ou($py.max((() => { const $r404 = []; for (const $x405 of $iter($get($attr(p, 'historique'), v))) { let x; x = $x405; $r404.push($py.abs(x)); } return $r404; })()), () => 1);
    exp = $mul(3, $quotient(math.floor(math.log10(maxi)), 3));
    exp = ((((-3) <= exp) && (exp < 6)) ? 0 : exp);
    if ($vrai(exp)) {
      unite = $add($m(PUISSANCES, 'get', [exp, ("" + "× 10^" + $format(exp, ""))], null), ($vrai(unite) ? ("" + " (" + $format(unite, "") + ")") : ""));
    }
    tracer($attr(self, 'cv2'), [16, 14, 624, 448], $attr(p, 'annees'), $get($attr(p, 'historique'), v), $get($attr(p, 'sans_action'), v), $puissance(10.0, exp), "", 3, nom, $attr(p, 'decisions'));
    $methode($attr(self, 'cv2'), 'create_text', [624, 36], {'text': unite, 'anchor': "ne", 'fill': DOUX, 'font': [POLICE, 11]});
    return null;
  }
  fermer_explorateur() {
    const self = this;
    if ($vrai($attr(self, 'explorateur'))) {
      $attr(self, 'explorateur').destroy();
      self.explorateur = null;
    }
    return null;
  }
  lancer() {
    const self = this;
    $attr(self, 'racine').mainloop();
    return null;
  }
}
$classe(Jeu);
$fonction(Jeu.prototype.__init__, []);
$fonction(Jeu.prototype.redimensionner, ['evt']);
$fonction(Jeu.prototype.redessiner, []);
$fonction(Jeu.prototype.plein_ecran, []);
$fonction(Jeu.prototype.quitter_plein_ecran, []);
$fonction(Jeu.prototype.changer_son, []);
$fonction(Jeu.prototype.quitter, []);
$fonction(Jeu.prototype.marges, []);
$fonction(Jeu.prototype.arrondi, null);
$fonction(Jeu.prototype.bouton, ['x0', 'y0', 'x1', 'y1', 'texte', 'action', 'actif', 'plein', 'taille', 'couleur']);
$fonction(Jeu.prototype.texte, ['x', 'y', 't', 'taille', 'couleur', 'gras', 'ancre', 'largeur']);
$fonction(Jeu.prototype.chiffre, ['x', 'y', 'n', 'taille', 'couleur', 'k', 'tags']);
$fonction(Jeu.prototype.titre, ['x', 'y', 't', 'taille', 'couleur', 'ancre', 'contour']);
$fonction(Jeu.prototype.panneau, ['x0', 'y0', 'x1', 'y1']);
$fonction(Jeu.prototype.accueil, []);
$fonction(Jeu.prototype.commencer, ['tuto']);
$fonction(Jeu.prototype.tutoriel, []);
$fonction(Jeu.prototype.tutoriel_suivant, []);
$fonction(Jeu.prototype.fin_tutoriel, []);
$fonction(Jeu.prototype.tic, []);
$fonction(Jeu.prototype.espace, []);
$fonction(Jeu.prototype.finir_tour, []);
$fonction(Jeu.prototype.numero, ['i']);
$fonction(Jeu.prototype.jouer, ['i']);
$fonction(Jeu.prototype.action, ['faire', 'raison', 'son']);
$fonction(Jeu.prototype.photo, ['p']);
$fonction(Jeu.prototype.changements, ['avant', 'apres', 'plus_tard']);
$fonction(Jeu.prototype.comparer, ['faire', 'cle']);
$fonction(Jeu.prototype.survoler, ['cle']);
$fonction(Jeu.prototype.montrer_survol, []);
$fonction(Jeu.prototype.quitter_survol, []);
$fonction(Jeu.prototype.dessiner_eclats, ['e', 'genre', 'trait']);
$fonction(Jeu.prototype.basculer_ecarter, []);
$fonction(Jeu.prototype.recompense, ['i']);
$fonction(Jeu.prototype.abandonner, ['levier']);
$fonction(Jeu.prototype.basculer_courbes, []);
$fonction(Jeu.prototype.basculer_paquet, []);
$fonction(Jeu.prototype.sonner, ['nouvelles']);
$fonction(Jeu.prototype.dessiner, []);
$fonction(Jeu.prototype.montrer_paysage, []);
$fonction(Jeu.prototype.barre, []);
$fonction(Jeu.prototype.programmes, []);
$fonction(Jeu.prototype.menaces, []);
$fonction(Jeu.prototype.consigne, []);
$fonction(Jeu.prototype.carte, ['x', 'y', 'cle', 'k', 'tag', 'active', 'numero']);
$fonction(Jeu.prototype.activer, ['bord', 'teinte', 'tag', 'action', 'message', 'cle']);
$fonction(Jeu.prototype.table, []);
$fonction(Jeu.prototype.choix_recompense, []);
$fonction(Jeu.prototype.paquet, []);
$fonction(Jeu.prototype.icone, ['cle', 'x', 'y', 'c']);
$fonction(Jeu.prototype.scene, ['x0', 'y0', 'x1', 'y1']);
$fonction(Jeu.prototype.gravite, ['indicateur']);
$fonction(Jeu.prototype.etoile, ['x', 'y', 'r', 'couleur']);
$fonction(Jeu.prototype.cinq_courbes, ['x0', 'y0', 'x1', 'y1', 'sur_photo']);
$fonction(Jeu.prototype.indicateurs, []);
$fonction(Jeu.prototype.choisir, ['var']);
$fonction(Jeu.prototype.journal, []);
$fonction(Jeu.prototype.bilan, []);
$fonction(Jeu.prototype.ouvrir_aide, []);
$fonction(Jeu.prototype.aide, []);
$fonction(Jeu.prototype.ouvrir_credits, []);
$fonction(Jeu.prototype.ouvrir_explorateur, []);
$fonction(Jeu.prototype.filtrer, []);
$fonction(Jeu.prototype.selection, ['_evt']);
$fonction(Jeu.prototype.tracer_explorateur, []);
$fonction(Jeu.prototype.fermer_explorateur, []);
$fonction(Jeu.prototype.lancer, []);
return {AIDE, DUREE_ECLAT, FAMILLES, H, INDICATEURS, Jeu, L, MAJEURES, MINI_ECLAT, PUISSANCES, SIGNES, SOMBRE, alleger, famille, nombre, sans_accent, tracer};
})();

// Ce qui change dans un navigateur : la page, le clavier, le plein écran, l'explorateur et les crédits.
const $ = i => document.getElementById(i);
class JeuWeb extends $modules["jeu.interface"].Jeu {
  __init__() {
    this.racine = { after: (ms, f) => setTimeout(f, ms) };
    this.cv = new Toile($("jeu"), 1280, 780);
    this.photos = new Photos();
    this.partie = null; this.tuto = null;
    this.choisi = null; this.courbes = this.voir_paquet = this.ecarter = false;
    this.epoque = 1970; this.ressources = 2e12;
    this.presse = false; this.retard = 0; this.explorateur = null; this.voir_aide = false; this._decalages = $dico();
    this.eclats = null; this.age = 0; this.survol = null;
    this.son = new Son();
    this.style = $modules["jeu.styles"].STYLES[0];
    this.couleurs_web = { rouge: this.style.get("ROUGE"), texte: this.style.get("TEXTE") };
    this.paysage = new Panorama(this.cv);
    this.passe = this.simuler_passe();
    this.cv.ajuster(window.innerWidth, window.innerHeight);
    this.cv.surApercu = () => {
      const c = this.cv.trouver("consigne")[0];
      if (c && c.o.fill !== this.couleurs_web.rouge) this.cv.itemconfig("consigne", { text: "Touchez la carte une seconde fois pour la prendre ou la jouer.", fill: this.couleurs_web.texte });
    };
    surPhoto = () => { clearTimeout(this.attente); this.attente = setTimeout(() => this.redessiner(), 60); };
    window.addEventListener("resize", () => { if (this.cv.ajuster(window.innerWidth, window.innerHeight)) { this.photos.images = $dico(); this.redessiner(); } });
    window.addEventListener("keydown", e => this.touche(e));
    this.accueil();
    this.racine.after(40, () => this.tic());
    for (const n of $modules["jeu.cartes"].CARTES.cles()) photo(`photos/${n}.jpg`);
    for (const n of ["ville", "usines", "durable", "smog", "desert"]) photo(`photos/paysages/${n}.jpg`);
    return null;
  }
  simuler_passe() {  // le monde montré à l'accueil : scénario 2, jusqu'en 2025
    const m = $creer($modules["world3.pas_a_pas"].Monde, [null, null, 2], null), ans = {};
    while (m.t <= 2025) {
      if (m.t in { 1970: 1, 2000: 1, 2025: 1 }) { const v = {}; for (const n of $modules.world3.VARIABLES.cles()) v[n] = m.__getitem__(n); ans[m.t] = { __getitem__: n => v[n] }; }
      m.avancer();
    }
    return { loc: { __getitem__: a => ans[a] } };
  }
  touche(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") { if (this.explorateur) this.fermer_explorateur(); else if (!$("credits").hidden) $("credits").hidden = true; return; }
    if (this.explorateur || !$("credits").hidden) return;
    const f = { " ": "espace", c: "basculer_courbes", p: "basculer_paquet", g: "ouvrir_explorateur", h: "ouvrir_aide", f: "plein_ecran" }[e.key.toLowerCase()];
    if (f) { e.preventDefault(); if (!e.repeat || f === "espace") this[f](); }
    else if (/^[1-9]$/.test(e.key) && !e.repeat) this.numero(Number(e.key) - 1);
  }
  plein_ecran() {
    const d = document, e = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const f = e.requestFullscreen || e.webkitRequestFullscreen; if (f) Promise.resolve(f.call(e)).catch(() => {}); }
    return null;
  }
  ouvrir_credits() {
    $("credits").hidden = false;
    if (!$("texte_credits").textContent) fetch("photos/CREDITS.txt").then(r => r.text()).then(t => { $("texte_credits").textContent = t; }).catch(() => {});
    return null;
  }
  ouvrir_explorateur() {
    if (!this.partie || this.explorateur) return null;
    this.explorateur = $("explorateur"); this.explorateur.hidden = false;
    if (!this.cv2) {
      this.cv2 = new Toile($("courbe"), 640, 460);
      this.cv2.ajuster(640, 460);
      $("filtre").addEventListener("input", () => this.filtrer());
      $("variables").addEventListener("change", e => { this.var_exp = e.target.value; this.tracer_explorateur(); });
    }
    this.var_exp = this.choisi || "population";
    $("filtre").value = "";
    this.filtrer(); this.tracer_explorateur();
    $("filtre").focus();
    return null;
  }
  filtrer() {
    const { NOMS } = $modules["jeu.francais"], s = $modules["jeu.interface"].sans_accent, mot = s($("filtre").value);
    const noms = NOMS.paires().filter(([, n]) => s(n).includes(mot)).sort((a, b) => (s(a[1]) < s(b[1]) ? -1 : 1));
    $("variables").replaceChildren(...noms.map(([v, n]) => { const o = document.createElement("option"); o.value = v; o.textContent = n; o.selected = v === this.var_exp; return o; }));
    return null;
  }
  fermer_explorateur() {
    if (this.explorateur) { this.explorateur.hidden = true; this.explorateur = null; }
    return null;
  }
}
for (const b of document.querySelectorAll("[data-fermer]")) b.addEventListener("click", () => (b.dataset.fermer === "explorateur" ? window.jeu.fermer_explorateur() : ($("credits").hidden = true)));
window.jeu = $creer(JeuWeb, [], null);

})();
