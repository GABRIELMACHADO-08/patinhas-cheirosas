/* Cães e gato desenhados quadro a quadro em canvas.
   Cada um é um esqueleto com patas articuladas (cinemática inversa), vestido com
   silhueta, manchas, pelos e acessórios. Unidade "U": mais ou menos a altura de um
   golden até o lombo. O bicho sempre olha para a direita; para o outro lado, o
   canvas é espelhado. */
const Bichos = (() => {
  const TAU = Math.PI * 2;
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const mixP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const suave = t => t * t * (3 - 2 * t);
  const LINHA = .019; // contorno, em U

  /* ---------- Elenco ---------- */
  const RACAS = {
    golden: { nome: "golden retriever", tam: 1, perna: 1, peito: .27, anca: .235, corpo: .66, pescoco: .3, cabeca: .255, focinho: .52, orelha: "caida", cauda: "pluma", felpa: .35, cor: "#DEA45C", sombra: "#BF823F", claro: "#F4D29D", linha: "#8A5326", olho: "#4A2412", lenco: "#E4899C" },
    collie: { nome: "border collie", tam: .97, perna: 1, peito: .255, anca: .225, corpo: .66, pescoco: .3, cabeca: .24, focinho: .6, orelha: "meia", cauda: "longa", felpa: .45, cor: "#3F3436", sombra: "#2A2123", claro: "#FBF6EF", linha: "#1D1416", olho: "#9A602A", lenco: "#F2A36B", meias: true },
    pastor: { nome: "pastor alemão", tam: 1.04, perna: 1.03, peito: .27, anca: .22, corpo: .68, pescoco: .32, cabeca: .24, focinho: .66, orelha: "ereta", cauda: "baixa", felpa: .2, cor: "#CB9052", sombra: "#9F6A36", claro: "#EBC18A", escuro: "#46322B", linha: "#4A2F1E", olho: "#5A2D12", lenco: "#E4899C" },
    husky: { nome: "husky siberiano", tam: .98, perna: .98, peito: .275, anca: .235, corpo: .63, pescoco: .29, cabeca: .255, focinho: .46, orelha: "ereta", cauda: "curva", felpa: .55, cor: "#827D86", sombra: "#605A65", claro: "#F9F6F1", linha: "#453E49", olho: "#63AEE6", lenco: "#F4BFC4", meias: true },
    pug: { nome: "pug", tam: .74, perna: .68, peito: .3, anca: .265, corpo: .46, pescoco: .2, cabeca: .32, focinho: .02, orelha: "pug", cauda: "rosca", felpa: 0, cor: "#E8CA9E", sombra: "#CBA879", claro: "#F5E3C4", escuro: "#43312C", linha: "#7D5940", olho: "#4A2814", lenco: "#A04A5C" },
    spitz: { nome: "spitz alemão", tam: .68, perna: .76, peito: .3, anca: .27, corpo: .38, pescoco: .19, cabeca: .29, focinho: .18, orelha: "pequena", cauda: "pompom", felpa: 1, cor: "#EBA258", sombra: "#CD803A", claro: "#FCDFB2", linha: "#9A5721", olho: "#3A1C0E", laco: "#E4899C" },
    shihtzu: { nome: "shih tzu", tam: .64, perna: .56, peito: .27, anca: .25, corpo: .46, pescoco: .18, cabeca: .3, focinho: .04, orelha: "longa", cauda: "sedosa", felpa: .7, cor: "#F9F2E7", sombra: "#DFD0BB", claro: "#FFFFFF", mel: "#CE965E", linha: "#9A7C5E", olho: "#3A1C0E", laco: "#F2A36B", longo: true },
    gato: { nome: "gato persa", tam: .66, perna: .74, peito: .25, anca: .25, corpo: .5, pescoco: .17, cabeca: .31, focinho: 0, orelha: "gato", cauda: "gato", felpa: .9, cor: "#F5E2BD", sombra: "#E0C493", claro: "#FFF8E9", mel: "#E8AB65", linha: "#AA8050", olho: "#DA9324", flores: true }
  };

  /* ---------- Poses e passos ---------- */
  // patas: [traseira de lá, traseira de cá, dianteira de lá, dianteira de cá]
  const ANDARES = {
    andar: { passada: .8, apoio: .66, altura: .11, fases: [0, .5, .25, .75], vel: 1.25 },
    trote: { passada: 1.1, apoio: .48, altura: .19, fases: [0, .5, .5, 0], vel: 2.6 },
    correr: { passada: 1.85, apoio: .32, altura: .28, fases: [0, .1, .5, .62], vel: 5.4 }
  };

  function base(r) {
    const h = .6 * r.perna, c = r.corpo / 2;
    return {
      quadril: [-c, -h], ombro: [c, -h - .02],
      patas: [[-c - .1, 0], [-c, 0], [c - .03, 0], [c + .08, 0]],
      jarrete: [0, 0], pescoco: .95, cabeca: 0, vira: .8, cauda: 0, abana: .25, lingua: 0, vento: 0, senta: 0, deita: 0
    };
  }

  function andando(r, tipo, fase) {
    const a = ANDARES[tipo], p = base(r), alcance = a.passada * r.perna * a.apoio;
    const ciclo = i => ((fase - a.fases[i]) % 1 + 1) % 1;
    p.patas = p.patas.map(([x], i) => {
      const f = ciclo(i);
      if (f < a.apoio) return [x + alcance / 2 - alcance * (f / a.apoio), 0];
      const u = (f - a.apoio) / (1 - a.apoio);
      return [x - alcance / 2 + alcance * suave(u), -a.altura * r.perna * Math.sin(Math.PI * u)];
    });
    p.jarrete = [0, 1].map(i => { const f = ciclo(i); return f < a.apoio ? 0 : Math.sin(Math.PI * (f - a.apoio) / (1 - a.apoio)) * .45; });
    const o = Math.sin(fase * TAU), o2 = Math.sin(fase * TAU * 2);
    if (tipo === "andar") {
      p.quadril[1] += o2 * .015; p.ombro[1] -= o2 * .015;
      Object.assign(p, { pescoco: .8 + o2 * .06, vira: .3, cauda: .12, abana: .35 });
    } else if (tipo === "trote") {
      const b = Math.abs(o) * .055;
      p.quadril[1] -= b; p.ombro[1] -= b;
      Object.assign(p, { pescoco: .82 + o2 * .05, vira: .24, cauda: .3, abana: .35, lingua: .55, vento: .35 });
    } else {
      p.quadril = [p.quadril[0] + Math.max(0, -o) * .13, p.quadril[1] - Math.max(0, o) * .13];
      p.ombro = [p.ombro[0] - Math.max(0, -o) * .05, p.ombro[1] - Math.max(0, -o) * .11];
      Object.assign(p, { pescoco: .6 + o * .1, vira: .14, cauda: .5, abana: .14, lingua: 1, vento: 1 });
    }
    if (r.orelha === "gato") p.lingua = 0;
    return p;
  }

  function parada(r, nome) {
    const p = base(r), k = r.perna, h = .6 * k, c = r.corpo / 2;
    if (nome === "sentado" || nome === "lamber") {
      Object.assign(p, { quadril: [-c * .55, -.2 - .04 * k], ombro: [c * .68, -h - .06], patas: [[c * .2, 0], [c * .42, 0], [c * .62, 0], [c * 1.04, 0]], jarrete: [1, 1], pescoco: 1.22, vira: 1, cauda: -.85, abana: .4, lingua: .5, senta: 1 });
      if (nome === "lamber") Object.assign(p, { patas: [p.patas[0], p.patas[1], p.patas[2], [c * .68 + .32, -h * .72]], pescoco: .92, cabeca: .42, vira: .75, lingua: .8 });
    } else if (nome === "deitado" || nome === "dormindo") {
      const f = c * .6;
      Object.assign(p, { quadril: [-c * .9, -.215], ombro: [f, -.235], patas: [[-c * .18, 0], [0, 0], [f + .36 * k, 0], [f + .46 * k, 0]], jarrete: [1, 1], pescoco: 1.08, vira: .95, cauda: -.9, abana: .35, lingua: .65, deita: 1 });
      if (nome === "dormindo") Object.assign(p, { pescoco: -.02, cabeca: .16, vira: .55, abana: 0, lingua: 0 });
    } else if (nome === "reverencia") {
      Object.assign(p, { quadril: [-c * .9, -h - .06], ombro: [c * .72, -.27], patas: [[-c - .08, 0], [-c * .8, 0], [c * .72 + .36 * k, 0], [c * .72 + .47 * k, 0]], pescoco: .78, vira: .9, cauda: .9, abana: .9, lingua: 1 });
    } else if (nome === "farejar") {
      Object.assign(p, { pescoco: -.6, cabeca: .55, vira: .1, cauda: .3, abana: .55 });
    } else if (nome === "agachar") {
      Object.assign(p, { quadril: [-c, -h * .62], ombro: [c, -h * .66], pescoco: .8, vira: .2, cauda: .3 });
    } else if (nome === "pulo") {
      Object.assign(p, { patas: [[-c - .42, -.2], [-c - .3, -.13], [c + .34, -.27], [c + .44, -.2]], pescoco: .85, vira: .25, cauda: .6, lingua: .8, vento: 1 });
    } else if (nome === "olhar") {
      Object.assign(p, { vira: 1, abana: .85, lingua: .6, cauda: .3 });
    }
    if (r.orelha === "gato" && nome !== "lamber") p.lingua = 0;
    return p;
  }

  function misturar(a, b, t) {
    const o = {};
    for (const k in b) {
      const va = a[k], vb = b[k];
      if (!Array.isArray(vb)) o[k] = mix(va, vb, t);
      else o[k] = Array.isArray(vb[0]) ? vb.map((q, i) => mixP(va[i], q, t)) : vb.map((q, i) => mix(va[i], q, t));
    }
    return o;
  }

  /* ---------- Formas (todas no mesmo sentido, para se unirem) ---------- */
  function capsula(p, ax, ay, ar, bx, by, br) {
    const d = Math.hypot(bx - ax, by - ay);
    if (d <= Math.abs(ar - br) + .0001) {
      const r = Math.max(ar, br), x = ar > br ? ax : bx, y = ar > br ? ay : by;
      p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU);
      return;
    }
    const rumo = Math.atan2(by - ay, bx - ax), abre = Math.acos((ar - br) / d);
    p.moveTo(ax + ar * Math.cos(rumo + abre), ay + ar * Math.sin(rumo + abre));
    p.arc(ax, ay, ar, rumo + abre, rumo - abre + TAU);
    p.arc(bx, by, br, rumo - abre, rumo + abre);
    p.closePath();
  }
  function oval(p, x, y, rx, ry, rot = 0) {
    p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
    p.ellipse(x, y, rx, ry, rot, 0, TAU);
  }
  // mecha de pelo que sai da silhueta no ângulo a, "penteada" por cai
  function tufo(p, x, y, r, a, comp, larg, cai) {
    const ponto = (ang, raio) => [x + Math.cos(ang) * raio, y + Math.sin(ang) * raio];
    const [x1, y1] = ponto(a - larg, r * .84), [tx, ty] = ponto(a + cai, r + comp), [x2, y2] = ponto(a + larg, r * .84);
    const [c1x, c1y] = ponto(a - larg * .35 + cai * .3, r + comp * .45), [c2x, c2y] = ponto(a + larg * .55 + cai * .4, r + comp * .25);
    p.moveTo(x1, y1);
    p.quadraticCurveTo(c1x, c1y, tx, ty);
    p.quadraticCurveTo(c2x, c2y, x2, y2);
    p.closePath();
  }
  // duas hastes (a, b) até o alvo; lado +1 dobra para a frente, -1 para trás
  function dobrar(ax, ay, tx, ty, a, b, lado) {
    const d = limitar(Math.hypot(tx - ax, ty - ay), Math.abs(a - b) + .001, a + b - .001);
    const rumo = Math.atan2(ty - ay, tx - ax), abre = Math.acos(limitar((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const x1 = ax + a * Math.cos(rumo + abre), y1 = ay + a * Math.sin(rumo + abre);
    const x2 = ax + a * Math.cos(rumo - abre), y2 = ay + a * Math.sin(rumo - abre);
    const um = (x1 - x2) * lado > 0, jx = um ? x1 : x2, jy = um ? y1 : y2;
    const resto = Math.atan2(ty - jy, tx - jx);
    return { jx, jy, fx: jx + b * Math.cos(resto), fy: jy + b * Math.sin(resto) };
  }
  function pernaFrente(p, r, ombro, pata) {
    const k = r.perna, x = ombro[0] + .02, y = ombro[1] + .07;
    const j = dobrar(x, y, pata[0] - .015, pata[1] - .08, .27 * k, .3 * k, -1);
    capsula(p, x, y, .115, j.jx, j.jy, .072);
    capsula(p, j.jx, j.jy, .072, j.fx, j.fy, .054);
    capsula(p, j.fx, j.fy, .054, j.fx + .014, j.fy + .045, .052);
    oval(p, j.fx + .042, j.fy + .047, .08, .044);
    return { ...j, px: j.fx + .042, py: j.fy + .047 };
  }
  function pernaTras(p, r, quadril, pata, deitada) {
    const k = r.perna, x = quadril[0] + .02, y = quadril[1] + .03;
    const alvoX = mix(pata[0] - .1, pata[0] - .19 * k, deitada), alvoY = mix(pata[1] - .22 * k, pata[1] - .058, deitada);
    const j = dobrar(x, y, alvoX, alvoY, .29 * k, .29 * k, 1);
    capsula(p, x, y, r.anca * .76, j.jx, j.jy, .09);
    capsula(p, j.jx, j.jy, .09, j.fx, j.fy, .053);
    capsula(p, j.fx, j.fy, .053, pata[0], pata[1] - .045, .05);
    oval(p, pata[0] + .036, pata[1] - .033, .082, .044);
    return { ...j, px: pata[0] + .036, py: pata[1] - .033 };
  }

  /* ---------- Pintura ---------- */
  function vestir(c, caminho, cor, linha, esp = LINHA) {
    c.lineJoin = "round";
    c.strokeStyle = linha; c.lineWidth = esp * 2; c.stroke(caminho);
    c.fillStyle = cor; c.fill(caminho);
  }
  function dentro(c, caminho, pintar) { c.save(); c.clip(caminho); pintar(); c.restore(); }
  function mancha(c, cor, x, y, rx, ry, rot = 0) {
    c.fillStyle = cor; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill();
  }
  function luz(c, y0, y1) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, "rgba(255,250,240,.28)");
    g.addColorStop(.46, "rgba(255,250,240,0)");
    g.addColorStop(1, "rgba(96,40,20,.2)");
    c.fillStyle = g; c.fillRect(-4, y0 - .3, 8, y1 - y0 + .7);
  }
  function meias(c, cor, frente, tras) {
    const p = new Path2D();
    capsula(p, mix(frente.fx, frente.jx, .42), mix(frente.fy, frente.jy, .42), .1, frente.px, frente.py, .11);
    capsula(p, tras.fx, tras.fy, .085, tras.px, tras.py, .11);
    c.fillStyle = cor; c.fill(p);
  }

  const eixo = g => Math.atan2(g.o[1] - g.q[1], g.o[0] - g.q[0]);
  const MARCAS = {
    golden(c, r, g) {
      mancha(c, r.claro, (g.q[0] + g.o[0]) / 2, Math.max(g.q[1], g.o[1]) + r.peito * .98, r.corpo * .62, .13);
      mancha(c, r.claro, g.o[0] + r.peito * .66, g.o[1] + .1, .15, .25, -.3);
    },
    collie(c, r, g) {
      mancha(c, r.claro, g.o[0] + r.peito * .6, g.o[1] + .02, .2, .38, -.35);
      mancha(c, r.claro, g.n[0] + .07, g.n[1] + .02, .11, .27, .55);
      mancha(c, r.claro, (g.q[0] + g.o[0]) / 2 + .12, Math.max(g.q[1], g.o[1]) + r.peito * 1.04, r.corpo * .46, .11);
      meias(c, r.claro, g.pf, g.pt);
    },
    pastor(c, r, g) {
      const a = eixo(g);
      mancha(c, r.escuro, (g.q[0] + g.o[0]) / 2 - .06, (g.q[1] + g.o[1]) / 2 - r.anca * .66, r.corpo * .74, .175, a);
      mancha(c, r.claro, g.o[0] + r.peito * .6, g.o[1] + .15, .14, .21, -.3);
    },
    husky(c, r, g) {
      mancha(c, r.sombra, mix(g.q[0], g.o[0], .28), mix(g.q[1], g.o[1], .28) - r.anca * .74, r.corpo * .52, .13, eixo(g));
      mancha(c, r.claro, (g.q[0] + g.o[0]) / 2 + .04, Math.max(g.q[1], g.o[1]) + r.peito * .82, r.corpo * .68, .19);
      mancha(c, r.claro, g.o[0] + r.peito * .6, g.o[1] + .06, .18, .35, -.32);
      meias(c, r.claro, g.pf, g.pt);
    },
    pug(c, r, g) {
      mancha(c, r.claro, g.o[0] + r.peito * .5, g.o[1] + .13, .18, .21);
      mancha(c, "rgba(63,46,42,.15)", (g.q[0] + g.o[0]) / 2 - .03, (g.q[1] + g.o[1]) / 2 - r.anca * .9, r.corpo * .6, .06, eixo(g));
    },
    spitz(c, r, g) {
      mancha(c, r.claro, g.o[0] + r.peito * .58, g.o[1] + .08, .21, .31, -.3);
      mancha(c, r.claro, g.q[0] - r.anca * .5, g.q[1] + .13, .17, .2);
    },
    shihtzu(c, r, g) {
      mancha(c, r.mel, g.q[0] + .02, g.q[1] - r.anca * .5, .27, .21, -.2);
      mancha(c, r.mel, g.o[0] - .08, g.o[1] - r.peito * .75, .17, .13);
    },
    gato(c, r, g) {
      mancha(c, r.claro, g.o[0] + r.peito * .6, g.o[1] + .08, .19, .31, -.3);
      c.strokeStyle = "rgba(226,163,95,.7)"; c.lineWidth = .05; c.lineCap = "round";
      for (const u of [.12, .36, .6]) {
        const x = mix(g.q[0], g.o[0], u), y = mix(g.q[1], g.o[1], u) - mix(r.anca, r.peito, u);
        c.beginPath(); c.moveTo(x, y - .02); c.quadraticCurveTo(x - .02, y + .1, x - .09, y + .16); c.stroke();
      }
    }
  };

  function pelosDoCorpo(c, r, g, lista) {
    c.lineCap = "round"; c.lineWidth = .013;
    for (const clara of [true, false]) {
      c.strokeStyle = clara ? "rgba(255,247,234,.27)" : "rgba(84,42,16,.12)";
      c.beginPath();
      for (const [u, v, j, cl, tam] of lista) {
        if (cl !== clara) continue;
        const x = mix(g.q[0] - r.anca, g.o[0] + r.peito, u), y = mix(g.q[1], g.o[1], u) + v * mix(r.anca, r.peito, u) * 1.2;
        const a = Math.PI - .35 - v * .35 + j * .5, m = .058 * tam;
        c.moveTo(x, y);
        c.quadraticCurveTo(x + Math.cos(a) * m * .5, y + Math.sin(a) * m * .5 - .012, x + Math.cos(a) * m, y + Math.sin(a) * m);
      }
      c.stroke();
    }
  }

  function felpaDoTronco(p, r, q, o) {
    const f = r.felpa;
    if (!f) return;
    const comp = .032 + f * .052;
    for (let i = 0; i < 6; i++) tufo(p, o[0], o[1], r.peito, -.1 + i * .37, comp * (i ? 1 : .6), .3, .2);
    for (let i = 0; i < 6; i++) tufo(p, q[0], q[1], r.anca, 1.9 + i * .42, comp, .3, .18);
    if (f <= .3) return;
    for (let i = 1; i < 6; i++) {
      const u = i / 6, x = mix(q[0], o[0], u), y = mix(q[1], o[1], u), raio = mix(r.anca, r.peito, u);
      tufo(p, x, y + .045, raio, Math.PI / 2, comp * .9, .34, .26);
      if (f > .7) tufo(p, x, y, raio, Math.PI * 1.5, comp * .75, .32, -.24);
    }
  }

  /* ---------- Cauda ---------- */
  // [trechos, comprimento, quanto sobe, quanto curva, raio na base, raio na ponta]
  const CAUDAS = {
    pluma: [6, .58, .25, .13, .095, .045], longa: [6, .62, .05, .14, .085, .05], baixa: [6, .58, -.2, .08, .11, .055],
    curva: [7, .62, .95, .4, .1, .07], pompom: [5, .4, 1.15, .42, .13, .11], sedosa: [5, .42, 1.2, .38, .11, .08],
    rosca: [9, .38, 1.35, .72, .055, .038], gato: [8, .76, .7, .1, .072, .056]
  };
  const SOBRE_O_LOMBO = ["curva", "pompom", "sedosa", "rosca"];

  function pontosDaCauda(r, P, q, t) {
    const [n, total, ergue, curva, r0, r1] = CAUDAS[r.cauda], firme = SOBRE_O_LOMBO.includes(r.cauda);
    let a = Math.PI + ergue + P.cauda * (firme ? .22 : 1), dobra = curva, x = q[0] - r.anca * .76, y = q[1] - r.anca * .5;
    const repouso = Math.max(P.senta || 0, P.deita || 0);
    if (r.cauda === "gato") { // sentado, o gato abraça as patas com a cauda
      a = mix(a, Math.PI * .66, P.senta || 0); dobra = mix(dobra, -.3, P.senta || 0); y = mix(y, q[1] - r.anca * .1, P.senta || 0);
    } else if (firme) { a = mix(a, Math.PI - .85, repouso); dobra = mix(dobra, .22, repouso); }
    const pts = [[x, y, r0]];
    for (let i = 1; i <= n; i++) {
      const u = i / n, raio = mix(r0, r1, u);
      a += dobra + Math.sin(t * (P.abana > .6 ? 14 : 7.5) - i * .7) * P.abana * (firme ? .09 : .2) * u * (r.cauda === "gato" ? 1 - (P.senta || 0) * .7 : 1);
      if (r.cauda === "gato" && i > n - 3) a += .24 * (1 - (P.senta || 0));
      x += Math.cos(a) * total / n;
      y = Math.min(y + Math.sin(a) * total / n, -raio); // não atravessa o chão
      pts.push([x, y, raio]);
    }
    return pts;
  }

  function desenharCauda(c, r, pts) {
    const p = new Path2D();
    for (let i = 1; i < pts.length; i++) capsula(p, ...pts[i - 1], ...pts[i]);
    if (r.felpa > .3 || r.cauda === "pluma" || r.cauda === "baixa") {
      for (let i = 1; i < pts.length; i++) {
        const [x, y, raio] = pts[i], rumo = Math.atan2(y - pts[i - 1][1], x - pts[i - 1][0]);
        const comp = raio * (r.cauda === "pluma" ? 1.4 : r.felpa > .8 ? .85 : .55);
        tufo(p, x, y, raio, rumo - 1.9, comp, .55, -.35);
        if (r.felpa > .5) tufo(p, x, y, raio, rumo + 1.9, comp * .75, .55, .35);
      }
    }
    vestir(c, p, r.cor, r.linha);
    dentro(c, p, () => {
      const fim = pts[pts.length - 1];
      if (r === RACAS.collie) mancha(c, r.claro, fim[0], fim[1], .14, .14);
      if (r === RACAS.husky) mancha(c, r.claro, fim[0], fim[1], .12, .12);
      if (r === RACAS.pastor) mancha(c, r.escuro, fim[0], fim[1], .2, .13);
      if (r === RACAS.golden) mancha(c, r.claro, fim[0], fim[1] + .06, .22, .08);
      c.lineCap = "round"; c.lineWidth = .012; c.strokeStyle = "rgba(255,247,234,.28)";
      c.beginPath();
      for (let i = 2; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by, br] = pts[i], k = i % 2 ? -.35 : .3;
        c.moveTo(ax, ay + br * k); c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + br * k * 1.3, bx, by + br * k * .7);
      }
      c.stroke();
    });
  }

  /* ---------- Cabeça (coordenadas em raios da cabeça) ---------- */
  const MARCAS_CABECA = {
    golden(c, r, g) {
      mancha(c, r.claro, g.M1[0], g.M1[1] + .08, g.r1 * 1.25, g.r1 * 1.05);
      mancha(c, "rgba(244,210,157,.75)", g.M0[0], g.M0[1] + .46, .5, .34);
    },
    pug(c, r, g) {
      mancha(c, r.escuro, g.M1[0] + .02, g.M1[1] + .02, g.r1 * 1.38, g.r1 * 1.16);
      mancha(c, "rgba(67,49,44,.6)", g.A[0], g.A[1], .36, .32);
      if (g.verB > .1) mancha(c, "rgba(67,49,44,.6)", g.B[0], g.B[1], .36, .32);
      c.strokeStyle = "rgba(115,78,52,.75)"; c.lineWidth = .06; c.lineCap = "round";
      const x = mix(.3, 0, g.v);
      for (const [y, w] of [[-.64, .3], [-.46, .18]]) { c.beginPath(); c.moveTo(x - w, y + .07); c.quadraticCurveTo(x, y - .09, x + w, y + .07); c.stroke(); }
    },
    collie(c, r, g) {
      const x = mix(.45, 0, g.v);
      c.fillStyle = r.claro; c.beginPath();
      c.moveTo(x - .1, -1.1); c.lineTo(x + .12, -1.1);
      c.quadraticCurveTo(mix(x + .25, .1, g.v), -.2, g.N[0] + g.r1 * 1.1, g.N[1] + .18);
      c.lineTo(g.N[0] + .3, g.M1[1] + 1); c.lineTo(g.M0[0] - .55, g.M1[1] + 1);
      c.quadraticCurveTo(mix(x - .25, -.12, g.v), -.05, x - .1, -1.1);
      c.fill();
      mancha(c, "#BC7A44", g.A[0], g.A[1] - .3, .11, .07);
      if (g.verB > .3) mancha(c, "#BC7A44", g.B[0], g.B[1] - .3, .11, .07);
    },
    pastor(c, r, g) {
      const x = mix(.3, 0, g.v);
      mancha(c, r.claro, g.M0[0] - mix(.36, .5, g.v), g.M0[1] + .28, .34, .3);
      if (g.verB > .1) mancha(c, r.claro, g.M0[0] + .5, g.M0[1] + .28, .34, .3);
      c.fillStyle = r.escuro; c.beginPath();
      c.moveTo(x - .62, -1.1); c.quadraticCurveTo(x - .2, -.86, x, -.4); c.quadraticCurveTo(x + .2, -.86, x + .62, -1.1); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x - .09, -.45); c.quadraticCurveTo(x, -.1, g.N[0] - .2, g.N[1]); c.lineTo(g.N[0] + .2, g.N[1]); c.quadraticCurveTo(x + .06, -.1, x + .09, -.45); c.fill();
      mancha(c, r.escuro, g.M1[0] + .03, g.M1[1] - .05, g.r1 * 1.12, g.r1 * .98);
      mancha(c, r.claro, g.A[0] - .02, g.A[1] - .3, .14, .09);
      if (g.verB > .3) mancha(c, r.claro, g.B[0] + .02, g.B[1] - .3, .14, .09);
    },
    husky(c, r, g) {
      mancha(c, r.claro, mix(.5, 0, g.v), .52, mix(.85, .95, g.v), .64);
      mancha(c, r.claro, g.M1[0], g.M1[1], g.r1 * 1.5, g.r1 * 1.16);
      mancha(c, r.claro, g.A[0], g.A[1] - .01, .3, .27);
      if (g.verB > .2) mancha(c, r.claro, g.B[0], g.B[1] - .01, .3, .27);
      const x = mix(.5, 0, g.v);
      c.fillStyle = r.cor; c.beginPath();
      c.moveTo(x - .17, -.5); c.quadraticCurveTo(mix(.66, -.04, g.v), -.1, g.N[0] - mix(.12, 0, g.v), g.N[1] - .14);
      c.quadraticCurveTo(mix(.82, .04, g.v), -.2, x + .17, -.5); c.fill();
      mancha(c, r.claro, g.A[0] - .02, g.A[1] - .38, .13, .08);
      if (g.verB > .3) mancha(c, r.claro, g.B[0] + .02, g.B[1] - .38, .13, .08);
    },
    spitz(c, r, g) {
      mancha(c, r.claro, g.M1[0], g.M1[1] + .12, g.r1 * 1.5, g.r1 * 1.3);
      mancha(c, r.claro, mix(.1, 0, g.v), .74, .82, .42);
      mancha(c, r.claro, g.A[0] - .02, g.A[1] - .31, .12, .075);
      if (g.verB > .3) mancha(c, r.claro, g.B[0] + .02, g.B[1] - .31, .12, .075);
    },
    shihtzu(c, r, g) {
      mancha(c, r.mel, g.A[0] - .14, g.A[1] - .12, .54, .5, -.3);
      if (g.verB > .2) mancha(c, r.mel, g.B[0] + .14, g.B[1] - .12, .54, .5, .3);
      const x = mix(.4, 0, g.v);
      c.fillStyle = r.claro; c.beginPath();
      c.moveTo(x - .1, -1.1); c.lineTo(x + .1, -1.1);
      c.quadraticCurveTo(mix(.62, .16, g.v), -.1, g.N[0] + .42, g.N[1] + .55);
      c.lineTo(g.N[0] - .5, g.N[1] + .55);
      c.quadraticCurveTo(mix(.3, -.16, g.v), -.1, x - .1, -1.1); c.fill();
    },
    gato(c, r, g) {
      mancha(c, r.claro, g.N[0] - .2, g.N[1] + .2, .29, .23);
      mancha(c, r.claro, g.N[0] + .2, g.N[1] + .2, .29, .23);
      mancha(c, r.claro, g.N[0], g.N[1] + .44, .3, .2);
      c.strokeStyle = "rgba(218,152,82,.8)"; c.lineWidth = .085; c.lineCap = "round";
      for (const d of [-.25, 0, .25]) { const x = mix(.3, 0, g.v); c.beginPath(); c.moveTo(x + d, -1.02); c.lineTo(x + d * .7, -.78); c.stroke(); }
    }
  };

  function orelha(c, r, perto, v, vento, balanco, w) {
    c.save();
    c.lineJoin = "round"; c.strokeStyle = r.linha; c.lineWidth = w * 2;
    if (r.orelha === "caida" || r.orelha === "longa" || r.orelha === "pug") {
      const [x, y] = perto ? mixP([-.34, -.55], [-.8, -.46], v) : mixP([.42, -.74], [.8, -.46], v);
      c.translate(x, y);
      if (!perto) c.scale(-1, 1);
      c.rotate((perto ? mix(.1, .2, v) : mix(-.05, .2, v)) + vento * .9 + balanco);
      c.beginPath();
      if (r.orelha === "pug") {
        c.moveTo(.26, -.14); c.bezierCurveTo(-.2, -.3, -.55, -.08, -.46, .34);
        c.quadraticCurveTo(-.34, .6, -.12, .36); c.quadraticCurveTo(.06, .14, .26, -.14);
      } else {
        const k = r.orelha === "longa" ? 1.3 : 1;
        c.moveTo(.2, -.06);
        c.bezierCurveTo(-.34, -.2, -.66, .5 * k, -.46, .96 * k);
        c.bezierCurveTo(-.34, 1.2 * k, .08, 1.14 * k, .16, .86 * k);
        c.bezierCurveTo(.3, .5, .38, .14, .2, -.06);
      }
      c.closePath(); c.stroke();
      c.fillStyle = r.orelha === "pug" ? r.escuro : r.orelha === "longa" ? r.mel : r.sombra;
      c.fill();
      if (r.orelha !== "pug") {
        const k = r.orelha === "longa" ? 1.3 : 1;
        c.strokeStyle = "rgba(255,240,215,.45)"; c.lineWidth = .05; c.lineCap = "round";
        c.beginPath();
        for (const d of [-.3, -.14, .02]) { c.moveTo(d * .4, .12); c.quadraticCurveTo(d - .1, .55 * k, d, .94 * k); }
        c.stroke();
      }
    } else {
      const [x, y] = perto ? mixP([-.5, -.6], [-.64, -.58], v) : mixP([.18, -.78], [.64, -.58], v);
      c.translate(x, y);
      c.rotate((perto ? -.2 - .22 * v : .08 + .34 * v) - vento * .5 + balanco);
      const k = r.orelha === "pequena" ? .7 : r.orelha === "gato" ? .8 : 1;
      c.scale(k, k);
      c.lineWidth = w * 2 / k;
      c.beginPath(); c.moveTo(-.4, .24); c.quadraticCurveTo(-.36, -.56, -.02, -.98); c.quadraticCurveTo(.34, -.62, .42, .14); c.closePath();
      c.stroke(); c.fillStyle = r.orelha === "meia" ? r.cor : r === RACAS.pastor ? r.sombra : r.cor; c.fill();
      c.fillStyle = r.orelha === "meia" ? "#6B5458" : r.orelha === "gato" ? "#F2B7A8" : r === RACAS.husky ? "#F1DCD6" : "#D89A86";
      c.beginPath(); c.moveTo(-.2, .14); c.quadraticCurveTo(-.2, -.4, -.02, -.7); c.quadraticCurveTo(.2, -.42, .24, .1); c.closePath(); c.fill();
      c.strokeStyle = r.claro; c.lineWidth = .05; c.lineCap = "round";
      c.beginPath(); c.moveTo(-.16, .1); c.lineTo(-.06, -.22); c.moveTo(.02, .1); c.lineTo(.04, -.18); c.stroke();
      if (r.orelha === "meia") { // ponta dobrada do collie
        c.strokeStyle = r.linha; c.lineWidth = w * 2;
        c.beginPath(); c.moveTo(-.25, -.6); c.quadraticCurveTo(.06, -1.14, .5, -.56); c.quadraticCurveTo(.14, -.64, -.25, -.6); c.closePath();
        c.stroke(); c.fillStyle = r.cor; c.fill();
      }
    }
    c.restore();
  }

  function olho(c, x, y, e, ver, r, E, fechaEste) {
    c.save();
    c.translate(x, y);
    c.scale(mix(.55, 1, ver), 1);
    c.globalAlpha = Math.min(1, ver * 2);
    c.lineCap = "round"; c.strokeStyle = "#2E170F"; c.lineWidth = e * .44;
    if (E.feliz || fechaEste) { c.beginPath(); c.arc(0, e * .5, e * .9, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    else if (E.dormindo || E.piscando) { c.beginPath(); c.arc(0, -e * .55, e, Math.PI * .22, Math.PI * .78); c.stroke(); }
    else {
      mancha(c, r === RACAS.collie ? "rgba(255,236,220,.55)" : "rgba(46,23,15,.85)", 0, 0, e * 1.17, e * 1.17);
      mancha(c, r.olho, 0, 0, e, e);
      mancha(c, "#1A0B06", E.lx * e * .3, E.ly * e * .3, e * .68, e * .68);
      mancha(c, "#fff", -e * .3 + E.lx * e * .2, -e * .36 + E.ly * e * .2, e * .34, e * .34);
      mancha(c, "#fff", e * .34, e * .3, e * .15, e * .15);
    }
    c.restore();
  }

  function laco(c, x, y, s, cor) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-.2);
    c.fillStyle = cor; c.strokeStyle = "rgba(96,36,48,.6)"; c.lineWidth = .14; c.lineJoin = "round";
    for (const l of [-1, 1]) {
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .5, -.95, l * 1.45, -.75, l * 1.2, 0); c.bezierCurveTo(l * 1.45, .75, l * .5, .75, 0, 0);
      c.stroke(); c.fill();
    }
    c.beginPath(); c.arc(0, 0, .36, 0, TAU); c.stroke(); c.fill();
    c.restore();
  }
  function flor(c, x, y, s) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 1.57; mancha(c, "#85C96C", x + Math.cos(a) * s * .62, y + Math.sin(a) * s * .62, s * .52, s * .52); }
    mancha(c, "#FFF2AE", x, y, s * .36, s * .36);
  }

  function cabeca(c, b, P, t, E) {
    const r = b.r, v = suave(limitar(P.vira, 0, 1)), w = LINHA / r.cabeca;
    const M0 = mixP([.36, .22], [0, .3], v), M1 = mixP([.66 + r.focinho, .3], [0, .42], v);
    const r0 = mix(.56, .6, v), r1 = mix(.36, .47, v);
    const N = mixP([M1[0] + r1 * .66, M1[1] - r1 * .36], [0, M1[1] - .2], v);
    const A = mixP([.4, -.2], [.43, -.1], v), B = mixP([.88, -.2], [-.43, -.1], v), verB = limitar((v - .16) / .42, 0, 1);
    const balanco = Math.sin(b.fase * TAU * 2) * .1 * P.vento;
    const emPe = !["caida", "longa", "pug"].includes(r.orelha);

    orelha(c, r, false, v, P.vento, -balanco, w);
    if (emPe) orelha(c, r, true, v, P.vento, balanco, w);

    const p = new Path2D();
    oval(p, 0, 0, r === RACAS.pug || r === RACAS.gato ? 1.07 : 1, r === RACAS.pug || r === RACAS.gato ? .96 : 1);
    capsula(p, M0[0], M0[1], r0, M1[0], M1[1], r1);
    if (r.felpa > .4) {
      const comp = .1 + r.felpa * .14;
      for (const a of [1.95, 2.35, 2.75, 3.1]) tufo(p, 0, 0, 1, a, comp, .24, .15);
      if (v > .5) for (const a of [1.19, .79, .39, .04]) tufo(p, 0, 0, 1, a, comp, .24, -.15);
      tufo(p, mix(.1, 0, v), 0, 1, 4.6, comp * .8, .2, -.14);
      tufo(p, mix(.1, 0, v), 0, 1, 4.85, comp * .6, .18, .12);
    }
    vestir(c, p, r.cor, r.linha, w);
    dentro(c, p, () => {
      const g = c.createLinearGradient(0, -1, 0, 1.1);
      g.addColorStop(0, "rgba(255,250,240,.24)"); g.addColorStop(.5, "rgba(255,250,240,0)"); g.addColorStop(1, "rgba(96,40,20,.17)");
      c.fillStyle = g; c.fillRect(-2, -1.6, 5, 3.4);
      MARCAS_CABECA[b.raca](c, r, { v, M0, M1, r1, N, A, B, verB });
      c.lineCap = "round"; c.lineWidth = .05;
      for (const clara of [true, false]) {
        c.strokeStyle = clara ? "rgba(255,247,234,.28)" : "rgba(84,42,16,.11)";
        c.beginPath();
        for (const [a, d, j, cl] of b.pelos.cabeca) {
          if (cl !== clara) continue;
          const x = Math.cos(a) * d, y = Math.sin(a) * d, rumo = Math.atan2(y - M1[1], x - M1[0]) + j * .5;
          c.moveTo(x, y); c.lineTo(x + Math.cos(rumo) * .17, y + Math.sin(rumo) * .17);
        }
        c.stroke();
      }
    });
    if (!emPe) orelha(c, r, true, v, P.vento, balanco, w);

    // olhos
    const e = r === RACAS.pug || r === RACAS.gato ? .2 : .165;
    if (verB > 0) olho(c, B[0], B[1], e * .94, verB, r, E, false);
    olho(c, A[0], A[1], e, 1, r, E, E.piscadela);

    // boca e língua
    const bx = N[0] - mix(.1, 0, v), by = N[1] + .31;
    if (P.lingua > .06 && !E.dormindo) {
      const m = P.lingua * (1 + .13 * Math.sin(t * 11)), x = bx - mix(.16, 0, v), y = by - .02;
      c.fillStyle = "#EE8795"; c.strokeStyle = "#B25260"; c.lineWidth = w * 1.3;
      c.beginPath(); c.moveTo(x - .16, y); c.bezierCurveTo(x - .2, y + .46 * m, x + .2, y + .46 * m, x + .16, y); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x, y + .03); c.lineTo(x, y + .24 * m); c.stroke();
    }
    c.strokeStyle = "#3D1F1B"; c.lineWidth = .065; c.lineCap = "round";
    c.beginPath();
    if (v > .5) {
      c.moveTo(N[0], N[1] + .12); c.lineTo(N[0], by - .04);
      c.moveTo(N[0] - .27, by - .09); c.quadraticCurveTo(N[0] - .14, by + .08, N[0], by - .04); c.quadraticCurveTo(N[0] + .14, by + .08, N[0] + .27, by - .09);
    } else {
      c.moveTo(N[0] - .08, N[1] + .18); c.quadraticCurveTo(M1[0] - .08, M1[1] + r1 * .8, M0[0] + .12, M1[1] + r1 * .34);
    }
    c.stroke();

    // focinho
    const tn = r === RACAS.gato ? .1 : .2, [nx, ny] = N;
    c.fillStyle = r === RACAS.gato ? "#EC928F" : "#2D1816";
    c.beginPath();
    c.moveTo(nx - tn, ny - tn * .34);
    c.bezierCurveTo(nx - tn * .62, ny - tn * .98, nx + tn * .62, ny - tn * .98, nx + tn, ny - tn * .34);
    c.bezierCurveTo(nx + tn * .82, ny + tn * .36, nx + tn * .26, ny + tn * .76, nx, ny + tn * .76);
    c.bezierCurveTo(nx - tn * .26, ny + tn * .76, nx - tn * .82, ny + tn * .36, nx - tn, ny - tn * .34);
    c.fill();
    mancha(c, "rgba(255,255,255,.55)", nx - tn * .28, ny - tn * .42, tn * .36, tn * .18, -.2);

    if (r === RACAS.gato) {
      c.strokeStyle = "rgba(150,108,66,.6)"; c.lineWidth = .03;
      for (const l of v > .45 ? [-1, 1] : [1]) for (const i of [-1, 0, 1]) {
        c.beginPath(); c.moveTo(nx + l * .2, ny + .14 + i * .07); c.quadraticCurveTo(nx + l * .75, ny + .05 + i * .15, nx + l * 1.22, ny + .14 + i * .27); c.stroke();
      }
    }
    if (r.laco) { const [x, y] = mixP([-.2, -1], [.44, -.86], v); laco(c, x, y, .3, r.laco); }
    if (r.flores) { const x = mix(.26, 0, v); flor(c, x - .27, -.56, .12); flor(c, x, -.68, .13); flor(c, x + .27, -.57, .12); }
  }

  /* ---------- Bicho inteiro ---------- */
  function lenco(c, r, g) {
    const dx = g.h[0] - g.n[0], dy = g.h[1] - g.n[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const mx = g.n[0] + dx * .3, my = g.n[1] + dy * .3;
    const fx = mx - uy * .17, fy = my + ux * .17, tx = mx + uy * .16, ty = my - ux * .16;
    const px = fx + .03, py = fy + .21;
    const p = new Path2D();
    p.moveTo(tx, ty);
    p.quadraticCurveTo((tx + fx) / 2 - ux * .04, (ty + fy) / 2 - uy * .04, fx, fy);
    p.quadraticCurveTo(fx + .07, fy + .1, px, py);
    p.quadraticCurveTo((tx + px) / 2 - .03, (ty + py) / 2 + .04, tx, ty);
    p.closePath();
    vestir(c, p, r.lenco, "rgba(96,36,48,.75)", LINHA * .8);
    dentro(c, p, () => {
      for (const [u, k] of [[.25, .25], [.55, .5], [.75, .2], [.4, .72], [.15, .55], [.85, .55]]) {
        const ax = mix(tx, fx, u), ay = mix(ty, fy, u);
        mancha(c, "rgba(255,249,240,.9)", mix(ax, px, k), mix(ay, py, k), .016, .016);
      }
    });
    c.strokeStyle = "rgba(96,36,48,.45)"; c.lineWidth = .02; c.lineCap = "round";
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + fx) / 2 - ux * .07, (ty + fy) / 2 - uy * .07, fx, fy); c.stroke();
  }

  // pelo longo: uma "saia" até o chão, com as pontas em mechas
  function saia(c, b, g, P) {
    const r = b.r, { q, o } = g, repouso = Math.max(P.senta, P.deita);
    const x0 = q[0] - r.anca * (.98 - repouso * .1), x1 = o[0] + r.peito * .82;
    const ya = q[1] - .01, yb = o[1] + .08, chao = -.014, vai = Math.sin(b.fase * TAU * 2) * .028 * P.vento;
    const n = 5, passo = (x1 - x0) / n;
    const p = new Path2D();
    p.moveTo(x0 + .06, ya);
    p.quadraticCurveTo((x0 + x1) / 2, (ya + yb) / 2 + .05, x1 - .08, yb);
    p.quadraticCurveTo(x1 + .06, (yb + chao) / 2, x1 + .005 + vai, chao - .02);
    for (let i = 0; i < n; i++) {
      const a = x1 - passo * i, z = a - passo;
      p.quadraticCurveTo(a - passo * .34, chao - .012, a - passo * .6 + vai, chao - .075);
      p.quadraticCurveTo(a - passo * .72 + vai * .5, chao + .012, z - .012 + vai, chao);
    }
    p.quadraticCurveTo(x0 - .09, (ya + chao) / 2, x0 + .06, ya);
    p.closePath();
    vestir(c, p, r.cor, r.linha);
    dentro(c, p, () => {
      mancha(c, r.mel, x0 + .08, (ya + chao) / 2 - .02, .2, .25, .3);
      luz(c, Math.min(ya, yb), chao);
      c.lineCap = "round"; c.lineWidth = .013;
      for (const [u, j, m] of b.pelos.longo) {
        const x = mix(x0, x1, u), y = mix(ya, yb, u) + .03 + m * .05;
        c.strokeStyle = u < .25 ? "rgba(122,74,30,.4)" : "rgba(154,124,94,.38)";
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + j * .07, (y + chao) / 2, x + j * .1 - .03 + vai, chao - .03); c.stroke();
      }
    });
  }
  function patinha(c, r, x, y, cor) {
    const p = new Path2D();
    oval(p, x, Math.min(y, -.042), .09, .046);
    vestir(c, p, cor, r.linha);
    c.strokeStyle = r.linha; c.lineWidth = LINHA * .75; c.lineCap = "round";
    c.beginPath();
    for (const d of [.034, .066]) { c.moveTo(x + d, Math.min(y, -.042) + .006); c.lineTo(x + d - .006, Math.min(y, -.042) + .032); }
    c.stroke();
  }
  // sentado ou deitado: coxa e patas de cá desenhadas por cima, para lerem como membros
  function apoios(c, b, g, P) {
    const r = b.r, { q, pt, pf } = g, peso = Math.max(P.senta, P.deita);
    if (peso < .02) return;
    c.save();
    c.globalAlpha *= peso;
    const cx = q[0] + .02, cy = Math.min(q[1], -r.anca * .9), rx = r.anca * 1.04, ry = r.anca * .94;
    const coxa = new Path2D(); coxa.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    c.fillStyle = r.cor; c.fill(coxa);
    dentro(c, coxa, () => { MARCAS[b.raca](c, r, g); luz(c, cy - ry, cy + ry + .15); });
    c.strokeStyle = r.linha; c.lineWidth = LINHA * 1.5; c.lineCap = "round";
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.12, Math.PI * 2.34); c.stroke();
    if (!r.longo) {
      patinha(c, r, pt.px + .02, pt.py, r.meias ? r.claro : r.cor);
      c.save();
      if (P.senta > P.deita) { c.beginPath(); c.rect(-3, pf.jy - .05, 6, 3); c.clip(); }
      const perna = new Path2D();
      capsula(perna, pf.jx, pf.jy, .078, pf.fx, pf.fy, .058);
      capsula(perna, pf.fx, pf.fy, .058, pf.fx + .014, pf.fy + .045, .056);
      vestir(c, perna, r.cor, r.linha);
      dentro(c, perna, () => { if (r.meias) meias(c, r.claro, pf, pt); luz(c, pf.jy - .2, .2); });
      c.restore();
      patinha(c, r, pf.px + .004, pf.py, r.meias ? r.claro : r.cor);
    }
    c.restore();
  }

  // gato enrolado, dormindo
  function enrolado(c, b, t, E) {
    const r = b.r, s = 1 + Math.sin(t * 1.8) * .035;
    const p = new Path2D();
    oval(p, -.04, -.27 * s, .47, .28 * s);
    for (let i = 0; i < 9; i++) tufo(p, -.21, -.27 * s, .28, 1.8 + i * .38, .075, .3, -.18);
    vestir(c, p, r.cor, r.linha);
    dentro(c, p, () => {
      luz(c, -.56, 0);
      c.strokeStyle = "rgba(226,163,95,.7)"; c.lineWidth = .055; c.lineCap = "round";
      for (const x of [-.32, -.17, -.02]) { c.beginPath(); c.moveTo(x, -.58); c.quadraticCurveTo(x - .02, -.44, x - .1, -.38); c.stroke(); }
    });
    c.save();
    c.translate(.22, -.26 * s); c.rotate(.2); c.scale(r.cabeca * .96, r.cabeca * .96);
    cabeca(c, b, { vira: .9, vento: 0, lingua: 0 }, t, { ...E, dormindo: !E.feliz });
    c.restore();
    desenharCauda(c, r, [[-.44, -.2, .078], [-.37, -.075, .08], [-.17, -.062, .08], [.05, -.06, .074], [.26, -.062, .066], [.41, -.1, .055]]);
  }

  function desenhar(c, b, t, E) {
    const r = b.r, P = b.P;
    mancha(c, "rgba(91,44,53,.17)", .06, .016, (r.corpo / 2 + .34) * E.sombraK, .066 * E.sombraK);
    if (b.modo === "enrolado") { enrolado(c, b, t, E); return; }
    c.translate(0, -E.salto);

    const dorme = b.modo === "dormindo";
    const ar = dorme ? Math.sin(t * 1.9 + r.corpo * 9) * .014 : Math.sin(t * 3 + r.corpo * 9) * .006;
    const q = [P.quadril[0], P.quadril[1] - ar * .6], o = [P.ombro[0], P.ombro[1] - ar];
    const n = [o[0] + .05, o[1] - .1], h = [n[0] + Math.cos(P.pescoco) * r.pescoco, n[1] - Math.sin(P.pescoco) * r.pescoco];

    // patas do lado de lá
    const longe = new Path2D();
    const lt = pernaTras(longe, r, [q[0] - .03, q[1] - .015], [P.patas[0][0], P.patas[0][1] - .012], P.jarrete[0]);
    const lf = pernaFrente(longe, r, [o[0] - .03, o[1] - .015], [P.patas[2][0], P.patas[2][1] - .012]);
    vestir(c, longe, r.sombra, r.linha);
    if (r.meias) dentro(c, longe, () => meias(c, "#D9D2CB", lf, lt));

    const cauda = pontosDaCauda(r, P, q, t);
    const sobre = r.cauda === "gato" ? P.senta > .5 : SOBRE_O_LOMBO.includes(r.cauda) && Math.max(P.senta, P.deita) < .5;
    if (!sobre) desenharCauda(c, r, cauda);

    // tronco, pescoço e patas de cá, numa silhueta só
    const corpo = new Path2D();
    capsula(corpo, q[0], q[1], r.anca, o[0], o[1], r.peito);
    oval(corpo, (q[0] + o[0]) / 2 + .02, (q[1] + o[1]) / 2 + .05, r.corpo * .56, (r.anca + r.peito) * .43, Math.atan2(o[1] - q[1], o[0] - q[0]));
    felpaDoTronco(corpo, r, q, o);
    capsula(corpo, n[0] - .035, n[1] + .02, r.peito * .64, h[0], h[1], r.cabeca * .64);
    const pt = pernaTras(corpo, r, q, P.patas[1], P.jarrete[1]);
    const pf = pernaFrente(corpo, r, o, P.patas[3]);
    vestir(c, corpo, r.cor, r.linha);
    const g = { q, o, n, h, pt, pf };
    dentro(c, corpo, () => {
      MARCAS[b.raca](c, r, g);
      luz(c, Math.min(q[1], o[1]) - r.peito, Math.max(q[1], o[1]) + r.peito + .2);
      pelosDoCorpo(c, r, g, b.pelos.corpo);
    });
    // risquinhos que separam a coxa e o ombro do tronco
    c.strokeStyle = r === RACAS.collie ? "rgba(255,240,230,.22)" : "rgba(96,48,20,.3)"; c.lineWidth = LINHA; c.lineCap = "round";
    c.beginPath(); c.arc(q[0] + .02, q[1] + .03, r.anca * .76, -1.05, 1.1); c.stroke();
    c.beginPath(); c.arc(o[0] + .02, o[1] + .07, .13, 2, 3.5); c.stroke();

    apoios(c, b, g, P);
    if (r.longo) {
      saia(c, b, g, P);
      patinha(c, r, pt.px + .02, pt.py, r.cor);
      patinha(c, r, pf.px + .004, pf.py, r.cor);
    }
    if (r.lenco) lenco(c, r, g);
    if (sobre) desenharCauda(c, r, cauda);

    c.save();
    c.translate(h[0], h[1]);
    c.rotate(P.cabeca + E.ly * .1);
    c.scale(r.cabeca, r.cabeca);
    cabeca(c, b, P, t, E);
    c.restore();
  }

  // pelos fixos de cada bicho, para não "ferverem" entre um quadro e outro
  function pelos(semente) {
    let s = semente;
    const a = () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      corpo: Array.from({ length: 52 }, () => [a(), a() * 2 - 1, a() - .5, a() < .55, .6 + a() * .8]),
      cabeca: Array.from({ length: 18 }, () => [a() * TAU, Math.sqrt(a()), a() - .5, a() < .55]),
      longo: Array.from({ length: 16 }, (_, i) => [(i + .2 + a() * .6) / 16, a() - .5, a()])
    };
  }

  // área clicável de um bicho, em U
  const caixa = r => ({ x0: -r.corpo / 2 - r.anca - .26, x1: r.corpo / 2 + .6, y0: -(.6 * r.perna + .84), y1: .04 });

  return { RACAS, ANDARES, andando, parada, misturar, desenhar, pelos, caixa };
})();
