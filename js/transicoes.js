/* Transições de pet shop guiadas pela rolagem:
   espuma → lavagem → enfeites → tosa (tesoura picotadeira) → secador. */
(() => {
  const { calmo, limitar, acaso, particulas } = Patinhas;
  const TAU = Math.PI * 2;
  const DPR = Math.min(devicePixelRatio || 1, 1.5);
  const efeitos = [];

  // Cada efeito só trabalha enquanto o seu trecho está perto da tela.
  function efeito(el, quadro, medir) {
    const e = { el, quadro, visivel: false };
    new IntersectionObserver(([x]) => { e.visivel = x.isIntersecting; }, { rootMargin: "160px" }).observe(el);
    if (medir) {
      let largura = 0, altura = 0;
      new ResizeObserver(([x]) => {
        const { width, height } = x.contentRect;
        // ignora a barra do navegador que aparece e some no celular
        if (Math.abs(width - largura) < 2 && Math.abs(height - altura) < 90) return;
        largura = width; altura = height;
        medir();
      }).observe(el);
    }
    efeitos.push(e);
    return e;
  }
  function ajustar(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * DPR);
    canvas.height = Math.round(h * DPR);
    const c = canvas.getContext("2d");
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { c, w, h };
  }
  function sprite(tamanho, desenhar) {
    const s = document.createElement("canvas");
    s.width = s.height = tamanho;
    desenhar(s.getContext("2d"), tamanho / 2);
    return s;
  }

  /* ---------- Topo ---------- */
  const topo = document.getElementById("topo");
  const marcarTopo = () => topo.classList.toggle("solido", scrollY > innerHeight * .55);
  addEventListener("scroll", marcarTopo, { passive: true });
  marcarTopo();
  const links = [...topo.querySelectorAll("nav a")];
  const vigia = new IntersectionObserver(itens => itens.forEach(i => {
    if (i.isIntersecting) links.forEach(a => a.toggleAttribute("aria-current", a.hash === "#" + i.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["inicio", "lavagem", "cuidado", "proposito", "fotos", "final"].forEach(id => vigia.observe(document.getElementById(id)));

  /* ---------- 1. Espuma que sobe ---------- */
  const tela = document.getElementById("espuma");
  const bolhaEspuma = (claro, sombra) => sprite(160, (c, r) => {
    const g = c.createRadialGradient(r * .72, r * .6, r * .08, r, r, r);
    g.addColorStop(0, claro);
    g.addColorStop(.72, "#FBF3E8");
    g.addColorStop(1, sombra);
    c.fillStyle = g;
    c.beginPath(); c.arc(r, r, r - 1, 0, TAU); c.fill();
  });
  const espumaFrente = bolhaEspuma("#FFFFFF", "#F8EEDF"), espumaFundo = bolhaEspuma("#FFF4F1", "#F6D5D6");
  const bolhaSabao = sprite(160, (c, r) => {
    const g = c.createRadialGradient(r, r, r * .45, r, r, r - 2);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(.82, "rgba(255,236,230,.28)");
    g.addColorStop(1, "rgba(255,255,255,.9)");
    c.fillStyle = g;
    c.beginPath(); c.arc(r, r, r - 2, 0, TAU); c.fill();
    c.lineWidth = 4; c.lineCap = "round";
    c.strokeStyle = "rgba(222,130,146,.55)"; c.beginPath(); c.arc(r, r, r - 9, .2, 1.5); c.stroke();
    c.strokeStyle = "rgba(246,181,129,.7)"; c.beginPath(); c.arc(r, r, r - 9, 2.1, 2.9); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = 9; c.beginPath(); c.arc(r, r, r - 20, 3.6, 4.55); c.stroke();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(r * 1.42, r * 1.38, 6, 0, TAU); c.fill();
  });

  let esp = null, filas = [], soltas = [];
  function medirEspuma() {
    esp = ajustar(tela);
    esp.borda = -parseFloat(getComputedStyle(tela).marginTop);
    const { w } = esp, k = Math.max(.6, Math.min(1.15, w / 1200));
    // cada fileira é pintada uma vez só e depois apenas deslocada, o que alivia o quadro
    filas = [0, 1, 2].map(fila => {
      const tira = document.createElement("canvas"), alto = 180;
      tira.width = Math.round(w * DPR);
      tira.height = Math.round(alto * DPR);
      const g = tira.getContext("2d");
      g.scale(DPR, DPR);
      for (let x = -30; x < w + 40; x += acaso(34, 58) * k) {
        const r = acaso(30, fila ? 58 : 44) * k, y = alto / 2 + acaso(-16, 16);
        g.drawImage(fila === 0 ? espumaFundo : espumaFrente, x - r, y - r, r * 2, r * 2);
      }
      return { tira, alto, dy: fila * 30 * k, f: fila * 2.1 };
    });
    soltas = Array.from({ length: Math.round(w / 48) }, () => ({ x: acaso(0, w), acima: acaso(10, 150), sobe: acaso(30, 230), r: acaso(7, 30) * k, f: acaso(0, TAU), estourada: 0 }));
  }
  let ultimoP = -1, vez = 0, degrauEspuma = null;
  const efEspuma = efeito(tela, t => {
    const { c, w, h } = esp;
    const p = calmo ? 0 : limitar(scrollY / (innerHeight * .75), 0, 1);
    const degrau = Math.floor(p * 14);
    if (degrau !== degrauEspuma) {
      if (degrauEspuma !== null && p < 1) Som.cena("bolhas", { n: 2, pan: acaso(-.6, .6) });
      degrauEspuma = degrau;
    }
    // parada, a espuma só balança devagar: metade dos quadros basta
    if (p === ultimoP && ++vez % 2) return;
    ultimoP = p;
    // a abertura termina onde acaba a margem negativa do próprio canvas
    const inicio = esp.borda - 16, base = inicio - p * (inicio - h * .32);
    c.clearRect(0, 0, w, h);
    for (const b of soltas) {
      if (b.estourada > t) continue;
      b.px = b.x + Math.sin(t / 900 + b.f) * 9;
      b.py = base - b.acima - p * b.sobe + Math.cos(t / 700 + b.f) * 6;
      c.globalAlpha = limitar(p * 4 + (b.acima < 50 ? .8 : 0), 0, 1);
      c.drawImage(bolhaSabao, b.px - b.r, b.py - b.r, b.r * 2, b.r * 2);
    }
    c.globalAlpha = 1;
    for (const f of filas) {
      c.drawImage(f.tira, 0, base + f.dy - f.alto / 2 + Math.sin(t / 800 + f.f) * 3, w, f.alto);
    }
    c.fillStyle = "#F8EEDF";
    c.fillRect(0, base + 62, w, h - base);
  }, () => { ultimoP = -1; medirEspuma(); });
  // estourar bolhas é um agrado para quem clica nelas
  document.addEventListener("click", e => {
    if (calmo || !efEspuma.visivel || e.target.closest("a, button")) return;
    const r = tela.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const b = soltas.find(s => Math.hypot(s.px - x, s.py - y) < s.r + 8);
    if (!b) return;
    b.estourada = performance.now() + 2600;
    Som.tocar("pop");
    particulas(e.clientX, e.clientY, { n: 8, alcance: b.r * 2.4, tamanho: [4, 11], subida: 20 });
  });

  /* ---------- Manifesto: frase que acende e rastro de patinhas ---------- */
  const frase = document.getElementById("acende"), trilha = document.getElementById("trilha");
  if (!calmo) {
    frase.innerHTML = frase.textContent.trim().split(" ").map(p => `<span>${p}</span>`).join(" ");
    const palavras = [...frase.children];
    // desce pela margem direita e termina ao lado do botão
    const ROTA = [[96.5, 2], [95.5, 18], [97.5, 36], [96, 54], [97, 70], [91, 81], [80, 87], [67, 85]];
    const passos = Array.from({ length: 16 }, () => {
      const s = document.createElement("span");
      s.innerHTML = '<svg viewBox="-24 -22 48 46"><use href="#pata"/></svg>';
      trilha.append(s);
      return s;
    });
    function medirTrilha() {
      const w = trilha.offsetWidth, h = trilha.offsetHeight;
      const pontos = ROTA.map(([x, y]) => [x / 100 * w, y / 100 * h]);
      const trechos = pontos.slice(1).map((p, i) => Math.hypot(p[0] - pontos[i][0], p[1] - pontos[i][1]));
      const total = trechos.reduce((a, b) => a + b, 0);
      passos.forEach((s, i) => {
        let d = i / (passos.length - 1) * total, k = 0;
        while (k < trechos.length - 1 && d > trechos[k]) d -= trechos[k++];
        const [x0, y0] = pontos[k], [x1, y1] = pontos[k + 1], t = d / trechos[k];
        const ang = Math.atan2(y1 - y0, x1 - x0), lado = (i % 2 ? 1 : -1) * Math.min(22, 8 + w * .01);
        s.style.left = x0 + (x1 - x0) * t - Math.sin(ang) * lado + "px";
        s.style.top = y0 + (y1 - y0) * t + Math.cos(ang) * lado + "px";
        s.style.rotate = ang * 180 / Math.PI + 90 + (i % 2 ? 9 : -9) + "deg";
      });
    }
    new ResizeObserver(medirTrilha).observe(trilha);
    let acesasAntes = null, marcasAntes = null;
    efeito(document.getElementById("manifesto"), () => {
      const h = innerHeight, r = frase.getBoundingClientRect(), m = trilha.parentElement.getBoundingClientRect();
      const p = limitar((h * .86 - r.top) / (r.height + h * .3), 0, 1) * palavras.length;
      palavras.forEach((w, i) => w.style.setProperty("--luz", limitar(p - i, .15, 1).toFixed(2)));
      const andou = limitar((h * .8 - m.top) / (m.height * .85), 0, 1) * passos.length;
      passos.forEach((s, i) => s.classList.toggle("deu", i < andou));
      const acesas = Math.floor(p + .5), marcas = Math.ceil(andou);
      if (acesasAntes !== null && acesas > acesasAntes) Som.cena("letra", { i: acesas - 1 });
      if (marcasAntes !== null && marcas > marcasAntes) Som.cena("bolhas", { pan: .55, ganho: .17 });
      acesasAntes = acesas; marcasAntes = marcas;
    });
  }

  /* ---------- 2. Lavagem: a rolagem passa a esponja ---------- */
  const lavagem = document.getElementById("lavagem"), lavar = document.getElementById("lavar");
  const sujeira = document.getElementById("sujeira"), esponja = document.getElementById("esponja");
  const susto = document.getElementById("susto"), dica = document.getElementById("dica-lavar");
  if (!calmo) {
    let tl = null, lama = null, caminho = [], escova = null, raio = 100, feito = 0, mouseAte = 0, ultimaBolha = 0;
    let ida = false, limpo = null;
    const chiar = (x, sentido) => {
      const pan = x / tl.w * 1.6 - .8;
      Som.cena("esfrega", { pan, ida: sentido });
      if (Math.random() < .3) Som.cena("bolhas", { pan, n: 2 });
    };

    function patinhaDeLama(c, x, y, s, ang) {
      c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
      c.fillStyle = "rgba(58,30,14,.86)";
      c.beginPath();
      c.moveTo(-30, 14); c.bezierCurveTo(-34, -8, -14, -16, 0, -14); c.bezierCurveTo(14, -16, 34, -8, 30, 14);
      c.bezierCurveTo(28, 34, 10, 28, 0, 28); c.bezierCurveTo(-10, 28, -28, 34, -30, 14); c.fill();
      for (const [dx, dy, a] of [[-33, -20, -.5], [-13, -36, -.16], [13, -36, .16], [33, -20, .5]]) {
        c.beginPath(); c.ellipse(dx, dy, 9.5, 13, a, 0, TAU); c.fill();
      }
      c.fillStyle = "rgba(58,30,14,.5)";
      for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(acaso(-44, 44), acaso(-52, 40), acaso(1, 4), 0, TAU); c.fill(); }
      c.restore();
    }
    function fazerLama(w, h) {
      const s = document.createElement("canvas");
      s.width = Math.round(w * DPR); s.height = Math.round(h * DPR);
      const c = s.getContext("2d"); c.scale(DPR, DPR);
      const g = c.createLinearGradient(0, 0, w * .4, h);
      g.addColorStop(0, "#B48762"); g.addColorStop(1, "#8C6044");
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        const x = acaso(0, w), y = acaso(0, h), r = acaso(18, 130);
        const cor = ["70,40,20", "200,160,118", "90,55,30"][i % 3];
        const gr = c.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(${cor},.3)`); gr.addColorStop(1, `rgba(${cor},0)`);
        c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.fillStyle = "rgba(60,32,14,.42)";
      for (let i = 0; i < w / 2.4; i++) { c.beginPath(); c.arc(acaso(0, w), acaso(0, h), acaso(.8, 5) * (i % 29 ? 1 : 3), 0, TAU); c.fill(); }
      for (let i = 0; i < 14; i++) {
        const x = acaso(0, w), y = acaso(0, h * .5), comp = acaso(60, 220);
        c.strokeStyle = "rgba(80,46,24,.34)"; c.lineCap = "round"; c.lineWidth = acaso(4, 13);
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + acaso(-8, 8), y + comp / 2, x + acaso(-4, 4), y + comp); c.stroke();
      }
      const e = limitar(w / 1100, .6, 1.1);
      for (const [x0, y0, x1, y1] of [[.02, .93, .62, .08], [.98, .78, .55, .98]]) {
        const n = 8;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), lado = i % 2 ? 1 : -1;
          const ang = Math.atan2((y1 - y0) * h, (x1 - x0) * w) + Math.PI / 2;
          patinhaDeLama(c, (x0 + (x1 - x0) * t) * w + Math.cos(ang) * lado * 34 * e, (y0 + (y1 - y0) * t) * h + Math.sin(ang) * lado * 34 * e, e * acaso(.85, 1.05), ang + acaso(-.2, .2));
        }
      }
      return s;
    }
    function medirLavagem() {
      tl = ajustar(sujeira);
      const { w, h } = tl;
      lama = fazerLama(w, h);
      const filas = h > w ? 6 : 4;
      raio = h / filas * .86;
      caminho = [];
      for (let f = 0; f < filas; f++) {
        const y = (f + .5) * h / filas, ida = f % 2 === 0, passos = Math.max(10, Math.round((w + raio) / (raio * .2)));
        for (let i = 0; i <= passos; i++) {
          const t = i / passos;
          caminho.push([-raio * .5 + (ida ? t : 1 - t) * (w + raio), y + Math.sin(t * Math.PI * 3) * raio * .16]);
        }
      }
      escova = sprite(Math.round(raio * 2), (c, r) => {
        const g = c.createRadialGradient(r, r, r * .55, r, r, r);
        g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2);
      });
      sujar();
    }
    function sujar() {
      const { c, w, h } = tl;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, w, h);
      c.drawImage(lama, 0, 0, w, h);
      feito = 0;
    }
    function esfregar(x, y, r) {
      const { c } = tl;
      c.globalCompositeOperation = "destination-out";
      c.drawImage(escova, x - r, y - r, r * 2, r * 2);
      c.globalCompositeOperation = "source-over";
    }
    lavar.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse" || !tl) return;
      const r = lavar.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      esfregar(x, y, raio * .62);
      if (!lavar.classList.contains("limpinho")) chiar(x, e.movementX > 0);
      mouseAte = performance.now() + 900;
      esponja.style.transform = `translate(${x}px, ${y}px) rotate(${Math.sin(x / 40) * 12}deg)`;
      if (performance.now() - ultimaBolha > 90) {
        ultimaBolha = performance.now();
        particulas(e.clientX, e.clientY, { n: 2, alcance: 70, tamanho: [8, 22], subida: 50 });
      }
    });
    efeito(lavagem, t => {
      const r = lavagem.getBoundingClientRect(), curso = r.height - lavar.offsetHeight;
      const q = limitar((-r.top / curso - .06) / .72, 0, 1);
      const ate = Math.round(q * (caminho.length - 1));
      if (ate < feito) sujar();
      for (let i = feito; i < ate; i++) esfregar(...caminho[i], raio);
      const andou = ate !== feito;
      feito = ate;
      const [x, y] = caminho[ate];
      const lavando = q > .002 && q < .995;
      lavar.classList.toggle("lavando", lavando || performance.now() < mouseAte);
      lavar.classList.toggle("limpinho", q >= .995);
      if (andou && lavando) chiar(x, ida = !ida);
      if (q >= .995) { if (limpo === false) Som.cena("limpinho"); limpo = true; }
      else if (q < .9) limpo = false;
      if (performance.now() > mouseAte) esponja.style.transform = `translate(${x}px, ${y}px) rotate(${Math.sin(t / 90) * 9}deg)`;
      if (andou && lavando && t - ultimaBolha > 80) {
        ultimaBolha = t;
        const l = lavar.getBoundingClientRect();
        particulas(l.left + x, l.top + y, { n: 3, alcance: raio, tamanho: [10, 30], subida: 70 });
      }
      susto.style.opacity = limitar(1 - q * 6, 0, 1);
      dica.style.opacity = q > .9 ? 0 : 1;
    }, medirLavagem);
  }

  /* ---------- 3. Varal de laços, bandanas e flores ---------- */
  const mimos = document.getElementById("mimos");
  const ITENS = ["lenco-rosa", "laco-laranja", "flor-creme", "lenco-laranja", "laco-rosa", "flor-rosa", "lenco-creme", "laco-creme"];
  let pendentes = [], impulso = 0;
  function medirMimos() {
    const w = mimos.clientWidth, h = mimos.clientHeight;
    if (!w) return;
    const vaos = w < 700 ? 2 : 4, passo = w / vaos, topoFio = 6, barriga = Math.min(84, h * .42);
    let d = `M0 ${topoFio}`;
    for (let i = 0; i < vaos; i++) d += ` Q${passo * (i + .5)} ${topoFio + barriga} ${passo * (i + 1)} ${topoFio}`;
    mimos.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}"/></svg>`;
    const n = Math.max(5, Math.floor(w / 118));
    pendentes = Array.from({ length: n }, (_, i) => {
      const x = (i + .5) * w / n, u = (x % passo) / passo;
      const el = document.createElement("img");
      el.src = `img/pets/${ITENS[i % ITENS.length]}.webp`;
      el.alt = "";
      el.className = ITENS[i % ITENS.length].split("-")[0];
      el.style.left = x + "px";
      el.style.top = topoFio + barriga * 2 * u * (1 - u) - 8 + "px";
      mimos.append(el);
      return { el, a: acaso(-6, 6), v: 0, k: acaso(.012, .022), f: acaso(0, TAU) };
    });
  }
  efeito(mimos, t => {
    const r = mimos.getBoundingClientRect();
    const desce = calmo ? 1 : limitar((innerHeight - r.top) / (innerHeight * .55), 0, 1);
    mimos.style.translate = `0 ${(desce - 1) * 70}px`;
    if (calmo) return;
    for (const m of pendentes) {
      m.v += -m.a * m.k + impulso * .05 + Math.sin(t / 700 + m.f) * .028;
      m.v *= .955;
      m.a = limitar(m.a + m.v, -28, 28);
      m.el.style.rotate = m.a.toFixed(2) + "deg";
    }
  }, medirMimos);

  /* Sol que nasce atrás da pessoa e do cachorro */
  const horizonte = document.getElementById("horizonte");
  if (!calmo) efeito(horizonte, () => {
    const s = horizonte.getBoundingClientRect();
    horizonte.style.setProperty("--sol", limitar((innerHeight - s.top) / (s.height * .95), 0, 1).toFixed(3));
  });

  /* ---------- 4. Tosa: a tesoura picota a seção ---------- */
  const corte = document.getElementById("corte"), tesoura = document.getElementById("tesoura");
  const telaCorte = corte.querySelector("canvas");
  const laminas = [...tesoura.querySelectorAll(".lamina")];
  let tc = null, tufos = [], xAnterior = -200, voltaAnterior = null;
  const efCorte = efeito(corte, () => {
    const { c, w, h } = tc;
    const r = corte.getBoundingClientRect();
    const p = calmo ? 1 : limitar((innerHeight * .94 - r.top) / (innerHeight * .62), 0, 1);
    const x = -90 + p * (w + 180), meio = h * .42, dente = 16;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#F8EEDF";
    c.fillRect(0, 0, w, h);
    // tecido de cima: picotado até onde a tesoura passou, reto e tracejado daí em diante
    const pico = Math.max(0, Math.min(w, x));
    const recorte = (desce) => {
      c.beginPath();
      c.moveTo(0, -2);
      c.lineTo(0, meio + desce);
      for (let i = 0; i < pico; i += dente) { c.lineTo(i + dente / 2, meio + dente * .7 + desce); c.lineTo(i + dente, meio + desce); }
      c.lineTo(w, meio + desce);
      c.lineTo(w, -2);
      c.closePath();
    };
    c.fillStyle = "rgba(63,27,34,.18)";
    recorte(9); c.fill();
    c.fillStyle = "#3F1B22";
    recorte(0); c.fill();
    if (pico < w) {
      c.strokeStyle = "#FFF9EF"; c.lineWidth = 3; c.setLineDash([12, 10]);
      c.beginPath(); c.moveTo(pico, meio - 7); c.lineTo(w, meio - 7); c.stroke();
      c.setLineDash([]);
    }
    if (x - xAnterior > 7 && x > 0 && x < w) {
      for (let i = 0; i < 3; i++) tufos.push({ x: x + acaso(-10, 20), y: meio + acaso(-4, 10), vx: acaso(-1.2, 1.2), vy: acaso(-2.6, .2), a: acaso(0, TAU), va: acaso(-.2, .2), t: acaso(9, 20), cor: ["#F6B581", "#E9C9A4", "#D9935F", "#5B2C35", "#DE8292"][Math.random() * 5 | 0], vida: 1 });
      xAnterior = x;
    } else if (x < xAnterior) xAnterior = x;
    c.lineCap = "round";
    tufos = tufos.filter(f => f.vida > 0 && f.y < h + 20);
    for (const f of tufos) {
      f.vy += .11; f.x += f.vx; f.y += f.vy; f.a += f.va; f.vida -= .009;
      c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.globalAlpha = Math.min(1, f.vida * 2);
      c.strokeStyle = f.cor;
      for (let k = -1; k <= 1; k++) { c.lineWidth = 2.2; c.beginPath(); c.moveTo(-f.t / 2, k * 3); c.quadraticCurveTo(0, k * 3 - 7, f.t / 2, k * 4); c.stroke(); }
      c.restore();
    }
    tesoura.style.transform = `translate(${x - 75}px, ${meio - 42}px)`;
    const abre = calmo ? 6 : Math.abs(Math.sin(x / 34)) * 19;
    const volta = Math.floor(x / (34 * Math.PI));
    if (volta !== voltaAnterior) {
      if (voltaAnterior !== null && x > 0 && x < w) Som.cena("snip", { pan: x / w * 1.6 - .8 });
      voltaAnterior = volta;
    }
    laminas[0].style.rotate = -abre + "deg";
    laminas[1].style.rotate = abre + "deg";
  }, () => { tc = ajustar(telaCorte); });

  /* ---------- Fotos no varal ---------- */
  const fotos = document.getElementById("fotos"), fila = document.getElementById("pendurados");
  const pecas = [...fila.children], barra = document.getElementById("andamento");
  if (!calmo) {
    const estado = pecas.map(() => ({ a: acaso(-3, 3), v: 0, k: acaso(.014, .022), f: acaso(0, TAU) }));
    let curso = 0, atual = 0, corda = null, trechoAnterior = 0;
    function medirFotos() {
      curso = Math.max(0, fila.scrollWidth - document.documentElement.clientWidth);
      fotos.style.height = `calc(100svh + ${Math.round(curso * 1.1)}px)`;
      corda?.remove();
      const w = fila.scrollWidth;
      let d = "M0 14";
      let ant = 0;
      for (const p of pecas) {
        const x = p.offsetLeft + p.offsetWidth / 2;
        d += ` Q${(ant + x) / 2} 58 ${x} 26`;
        ant = x;
      }
      d += ` Q${(ant + w) / 2} 58 ${w} 14`;
      fila.insertAdjacentHTML("beforebegin", `<svg class="corda" width="${w}" height="70" viewBox="0 0 ${w} 70" aria-hidden="true"><path d="${d}"/></svg>`);
      corda = fila.previousElementSibling;
    }
    efeito(fotos, t => {
      const r = fotos.getBoundingClientRect(), total = r.height - fotos.firstElementChild.offsetHeight;
      const p = total > 0 ? limitar(-r.top / total, 0, 1) : 0;
      const antes = atual;
      atual += (p * curso - atual) * .14;
      fila.style.translate = corda.style.translate = `${-atual}px 0`;
      barra.style.scale = `${Math.max(.04, p)} 1`;
      const vel = atual - antes;
      const trecho = Math.round(atual / ((pecas[1].offsetLeft - pecas[0].offsetLeft) * .55));
      if (trecho !== trechoAnterior) {
        if (p > 0 && p < 1) Som.cena("vira", { pan: vel > 0 ? .35 : -.35 });
        trechoAnterior = trecho;
      }
      estado.forEach((s, i) => {
        s.v += -s.a * s.k + vel * .011 + Math.sin(t / 900 + s.f) * .016;
        s.v *= .945;
        s.a = limitar(s.a + s.v, -14, 14);
        pecas[i].style.rotate = s.a.toFixed(2) + "deg";
      });
    }, medirFotos);
    new ResizeObserver(medirFotos).observe(fila);
    pecas.forEach((p, i) => {
      p.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") estado[i].v += e.offsetX > p.offsetWidth / 2 ? 1 : -1; });
      // navegando por teclado, a rolagem acompanha a foto focada
      p.firstElementChild.addEventListener("focus", () => {
        if (!p.firstElementChild.matches(":focus-visible")) return;
        fotos.firstElementChild.scrollLeft = 0;
        const alvo = limitar((p.offsetLeft + p.offsetWidth / 2 - innerWidth / 2) / curso, 0, 1);
        scrollTo({ top: fotos.offsetTop + alvo * (fotos.offsetHeight - innerHeight), behavior: "instant" });
      });
    });
  }

  /* ---------- 5. Secador: o vento leva tudo para o final ---------- */
  const vento = document.getElementById("vento"), secador = document.getElementById("secador");
  const telaVento = vento.querySelector("canvas");
  let tv = null, riscos = [], pelinhos = [];
  efeito(vento, t => {
    const { c, w, h } = tv;
    const r = vento.getBoundingClientRect();
    const p = calmo ? .7 : limitar((innerHeight - r.top) / (innerHeight * .7), 0, 1);
    const largura = secador.clientWidth, x = -largura + limitar(p * 2.2, 0, 1) * (largura + w * .04);
    const boca = x + largura * .95, altura = h * .42;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#F8EEDF";
    c.fillRect(0, 0, w, h);
    // a cor rosa entra soprada, como uma onda
    const nivel = h - p * h * .46;
    c.fillStyle = "#F4BFC4";
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= w + 24; i += 24) c.lineTo(i, nivel + Math.sin(i / 110 - t / 260 - p * 9) * 19 + Math.sin(i / 47 + t / 190) * 5 + (i / w) * p * 30 - 15);
    c.lineTo(w, h);
    c.fill();
    const forca = limitar((p - .3) * 2.4, 0, 1);
    if (!calmo) Som.vento(forca * limitar(Math.abs(impulso) / 2.5, 0, 1));
    c.lineCap = "round";
    for (const v of riscos) {
      const u = (v.u + t * v.s / 1e4) % 1, ini = boca + u * (w - boca + 200) - 100;
      const y = altura + v.dy * (.35 + u * 1.5) + Math.sin(u * 9 + v.dy) * 7;
      c.globalAlpha = forca * Math.sin(u * Math.PI) * .75;
      c.strokeStyle = v.cor; c.lineWidth = v.g;
      c.beginPath(); c.moveTo(ini, y); c.bezierCurveTo(ini + v.c * .35, y - 9, ini + v.c * .65, y + 9, ini + v.c, y); c.stroke();
    }
    for (const f of pelinhos) {
      const u = (f.u + t * f.s / 1e4) % 1;
      const px = boca + u * (w - boca + 80), py = altura + f.dy * (.3 + u * 1.8) + Math.sin(u * 12 + f.dy) * 14;
      c.globalAlpha = forca * (1 - u * .6);
      c.drawImage(bolhaSabao, px - f.r, py - f.r, f.r * 2, f.r * 2);
    }
    c.globalAlpha = 1;
    secador.style.transform = `translate(${x}px, ${altura - secador.clientHeight * .36 + (forca ? Math.sin(t / 22) * 1.4 : 0)}px) rotate(${forca ? Math.sin(t / 240) * 2 : -8}deg)`;
  }, () => {
    tv = ajustar(telaVento);
    riscos = Array.from({ length: 34 }, () => ({ u: Math.random(), s: acaso(4, 9), dy: acaso(-46, 46), c: acaso(50, 150), g: acaso(2, 6), cor: Math.random() < .6 ? "#DE8292" : "#F6B581" }));
    pelinhos = Array.from({ length: 16 }, () => ({ u: Math.random(), s: acaso(2, 5), dy: acaso(-40, 40), r: acaso(5, 16) }));
  });

  /* Cachorros que aparecem na chamada final */
  const espiando = document.getElementById("espiando");
  if (!calmo) {
    const turminha = [...espiando.children];
    efeito(espiando, () => {
      const r = espiando.getBoundingClientRect();
      const p = limitar((innerHeight - r.top) / (r.height * 1.05), 0, 1);
      turminha.forEach((pet, i) => {
        const atraso = Math.abs(i - 2) * .17;
        pet.style.translate = `0 ${((1 - limitar((p - atraso) / .6, 0, 1)) ** 2 * 105).toFixed(1)}%`;
      });
    });
  }

  /* ---------- Laço principal ---------- */
  let ultimoY = scrollY;
  function quadro(t) {
    impulso = limitar(impulso * .8 + (scrollY - ultimoY) * .06, -6, 6);
    ultimoY = scrollY;
    for (const e of efeitos) if (e.visivel) {
      try { e.quadro(calmo ? 0 : t); } catch (erro) { if (!e.avisou) { e.avisou = true; console.error(e.el.id, erro); } }
    }
    requestAnimationFrame(quadro);
  }
  // espera o primeiro ResizeObserver medir tudo
  requestAnimationFrame(() => requestAnimationFrame(quadro));
})();
