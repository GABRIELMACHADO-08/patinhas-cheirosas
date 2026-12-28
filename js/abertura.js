/* Abertura: o nome se monta com traços que caem e quicam, e a turma chega andando e
   correndo, brinca em volta das letras e se acomoda. O desenho dos bichos está em bichos.js. */
(() => {
  const { calmo, limitar, acaso, particulas } = Patinhas;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const TAU = Math.PI * 2;
  // quantos desenhos formam uma passada; cada um é pintado uma vez e reaproveitado
  const QUADROS = { andar: 14, trote: 12, correr: 10 };
  const raiz = document.documentElement;
  const palco = document.getElementById("inicio"), cena = document.getElementById("cena");
  const nome = palco.querySelector("h1"), linhas = [...nome.querySelectorAll(".linha")];
  const emPe = matchMedia("(max-aspect-ratio: 1/1)");
  const mix = (a, b, t) => a + (b - a) * t;
  const suave = t => t * t * (3 - 2 * t);
  const espere = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- O nome em letras soltas ---------- */
  linhas.forEach(linha => {
    const texto = linha.textContent;
    linha.textContent = "";
    for (const ch of texto) {
      const letra = document.createElement("span");
      letra.className = "letra";
      letra.dataset.ch = ch;
      // o "i" perde o pingo, que chega quicando
      letra.innerHTML = `<i class="traco"></i><span class="glifo">${ch === "i" ? "ı" : ch}</span>${ch === "i" ? '<i class="pingo"></i>' : ""}`;
      linha.append(letra);
    }
  });
  const letras = [...nome.querySelectorAll(".letra")];

  // forma do pingo do "i", medida na própria fonte (em frações do corpo)
  function formaDoPingo() {
    const t = 200, cv = document.createElement("canvas");
    cv.width = cv.height = t * 2;
    const c = cv.getContext("2d", { willReadFrequently: true });
    c.font = `400 ${t}px "Bagel Fat One", sans-serif`;
    c.fillText("i", t / 2, t * 1.5);
    const px = c.getImageData(0, 0, cv.width, cv.height).data;
    let x0 = cv.width, x1 = 0, y0 = -1, y1 = 0;
    for (let y = 0; y < cv.height; y++) {
      let tinta = false;
      for (let x = 0; x < cv.width; x++) if (px[(y * cv.width + x) * 4 + 3] > 128) { tinta = true; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      if (tinta) { if (y0 < 0) y0 = y; y1 = y; } else if (y0 >= 0) break;
    }
    const alt = y1 - y0 + 1;
    if (y0 < 0 || alt > t * .34) return { x: .07, y: -.8, w: .2, h: .18 }; // fonte reserva
    return { x: (x0 - t / 2) / t, y: (y0 - t * 1.5) / t, w: (x1 - x0 + 1) / t, h: alt / t };
  }

  /* ---------- Onde fica cada coisa ---------- */
  const regua = document.createElement("canvas").getContext("2d");
  let A = null;
  function medir() {
    const base = cena.getBoundingClientRect(), quadro = nome.getBoundingClientRect();
    const corpo = parseFloat(getComputedStyle(nome).fontSize);
    regua.font = `400 ${corpo}px "Bagel Fat One", sans-serif`;
    const m = regua.measureText("H"), sobe = m.fontBoundingBoxAscent ?? corpo * .8, desce = m.fontBoundingBoxDescent ?? corpo * .2;
    const dados = linhas.map(linha => {
      const r = linha.getBoundingClientRect();
      const chao = r.top + (r.height - sobe - desce) / 2 + sobe - base.top;
      const itens = [...linha.children].map(el => {
        const t = regua.measureText(el.dataset.ch), x = quadro.left + el.offsetLeft - base.left;
        const esq = x - t.actualBoundingBoxLeft, dir = x + t.actualBoundingBoxRight;
        return { el, esq, dir, cx: (esq + dir) / 2, topo: chao - t.actualBoundingBoxAscent };
      });
      return { chao, itens };
    });
    const todos = dados.flatMap(d => d.itens);
    const esq = Math.min(...todos.map(i => i.esq)), dir = Math.max(...todos.map(i => i.dir));
    const retrato = emPe.matches;
    A = {
      W: base.width, H: base.height, corpo, retrato, linhas: dados, esq, dir,
      U: limitar(corpo * (retrato ? .82 : .56), 40, 150),
      atras: dados[0].chao - corpo * .36,
      frente: dados[1].chao + corpo * (retrato ? .78 : .46),
      x: f => esq + f * (dir - esq),
      topo: i => [dados[0].itens[i].cx, dados[0].itens[i].topo + corpo * .045]
    };
  }

  /* ---------- Cada bicho ---------- */
  class Ator {
    constructor(raca, semente, vitrine = false) {
      this.raca = raca;
      this.r = Bichos.RACAS[raca];
      this.vitrine = vitrine;
      this.pelos = Bichos.pelos(semente);
      const b = this.el = document.createElement("button");
      b.type = "button";
      b.className = "bicho";
      b.dataset.raca = raca;
      b.setAttribute("aria-label", "Fazer carinho no " + this.r.nome);
      const z = '<svg viewBox="0 0 20 20"><path d="M5 5h10L5 15h10"/><path d="M5 5h10L5 15h10"/></svg>';
      b.innerHTML = `<canvas aria-hidden="true"></canvas><span class="alvo"></span><span class="zzz" aria-hidden="true">${z}${z}${z}</span>`;
      this.cv = b.querySelector("canvas");
      this.c = this.cv.getContext("2d");
      this.alvo = b.querySelector(".alvo");
      this.zzz = b.querySelector(".zzz");
      this.x = 0; this.y = 0; this.s = 1; this.dir = 1; this.quer = 1; this.giro = 1; this.virando = 1;
      this.fase = Math.random(); this.frente = true; this.modo = "olhar";
      this.P = this.pose = Bichos.parada(this.r, "olhar");
      this.de = this.P; this.mistura = 1;
      this.E = { sombraK: 1, salto: 0, lx: 0, ly: 0, feliz: false, dormindo: false, piscando: false, piscadela: false };
      this.olhar = [0, 0];
      this.cache = new Map(); this.inclinando = false; this.folego = acaso(0, TAU);
      this.fila = []; this.passo = null;
      this.tempo = 0; this.piscarEm = acaso(1, 5); this.gestoEm = acaso(5, 11); this.felizAte = 0; this.puloEm = -9; this.gestoAte = 0; this.gesto = 0;
      b.addEventListener("click", () => this.carinho());
    }

    dimensionar(U) {
      const u = this.u = U * this.r.tam;
      this.esquecer();
      this.w = Math.ceil(u * 3.3); this.h = Math.ceil(u * 2.35);
      this.ox = this.w / 2; this.oy = this.h - u * .17;
      this.cv.width = Math.round(this.w * DPR); this.cv.height = Math.round(this.h * DPR);
      this.cv.style.width = this.el.style.width = this.w + "px";
      this.cv.style.height = this.el.style.height = this.h + "px";
      Object.assign(this.alvo.style, { left: this.ox - u * .72 + "px", top: this.oy - u * 1.22 + "px", width: u * 1.44 + "px", height: u * 1.24 + "px" });
    }

    // muda de pose sem pular: mistura a anterior com a nova em alguns instantes
    trocar(dur = .24) { this.de = this.pose; this.mistura = 0; this.durMistura = dur; }
    mirar(alvo, dt) {
      if (this.mistura < 1) this.mistura = Math.min(1, this.mistura + dt / this.durMistura);
      this.pose = this.mistura < 1 ? Bichos.misturar(this.de, alvo, suave(this.mistura)) : alvo;
    }
    olharPara(dir) { if (dir && dir !== this.quer) { this.quer = dir; if (this.dir !== dir) this.virando = 0; } }

    camada(frente) { this.frente = frente; }
    esquecer(prefixo = "") {
      for (const [chave, img] of this.cache) if (chave.startsWith(prefixo)) { img.close?.(); this.cache.delete(chave); }
    }
    escalaEm(y) {
      if (this.raca === "gato") return 1;
      return mix(.86, 1.03, limitar((y - A.atras) / (A.frente - A.atras || 1), 0, 1));
    }

    assumir(nomePose) {
      this.nomePose = nomePose;
      this.modo = this.raca === "gato" && nomePose === "dormindo" ? "enrolado" : nomePose;
      this.E.dormindo = nomePose === "dormindo";
      this.alvoPose = Bichos.parada(this.r, nomePose);
      this.el.classList.toggle("dorme", this.E.dormindo);
      if (this.E.dormindo) {
        const enrolado = this.modo === "enrolado";
        this.zzz.style.left = this.ox + this.dir * this.u * (enrolado ? .2 : .5) + "px";
        this.zzz.style.top = this.oy - this.u * (enrolado ? .72 : .78) + "px";
      }
    }

    proximo() {
      const p = this.passo = this.fila.shift() || null;
      if (!p) return;
      this.t = 0;
      if (p.t === "por") { this.x = p.x; this.y = p.y; this.dir = this.quer = p.dir; this.proximo(); }
      else if (p.t === "camada") { this.camada(p.frente); this.proximo(); }
      else if (p.t === "latir") { Som.cena("latido", { quem: p.quem, tom: p.tom, pan: this.panorama() }); this.proximo(); }
      else if (p.t === "ir" || p.t === "pular") {
        this.ax = this.x; this.ay = this.y;
        this.dist = Math.hypot(p.x - this.x, p.y - this.y) || 1;
        this.feito = 0; this.andarAtual = null; this.poeira = 0;
        this.olharPara(Math.abs(p.x - this.x) > this.u * .15 ? Math.sign(p.x - this.x) : 0);
        this.el.classList.remove("dorme");
        this.E.dormindo = false;
        if (p.t === "pular") this.trocar(.12);
      } else if (p.t === "posar" || p.t === "fim") {
        if (p.dir) this.olharPara(p.dir);
        this.trocar(p.nome === "dormindo" ? .7 : .34);
        if (this.raca === "gato" && p.nome === "dormindo") this.puloEm = this.tempo;
        this.assumir(p.nome);
        this.v = 0;
        if (p.t === "fim") this.esquecer("g|"); // acomodado: os quadros de passada não voltam
      }
    }

    avancar(dt) {
      this.tempo += dt;
      if (!this.passo && this.fila.length) this.proximo();
      const p = this.passo;
      if (p) {
        this.t += dt;
        if (p.t === "espera") { this.mirar(this.pose, dt); if (this.t >= p.s) this.proximo(); }
        else if (p.t === "ir") this.andar(p, dt);
        else if (p.t === "pular") this.saltar(p, dt);
        else {
          this.mirar(this.alvoPose, dt);
          if (p.t === "posar" && this.t >= p.s) this.proximo();
        }
      }
      this.vida(dt);
    }

    andar(p, dt) {
      const falta = this.dist - this.feito;
      const andar = p.freia && p.andar === "correr" && falta < this.u * 1.6 ? "trote" : p.andar;
      const g = Bichos.ANDARES[andar];
      if (andar !== this.andarAtual) { this.andarAtual = andar; this.trocar(.22); this.modo = andar; }
      let alvoV = g.vel * this.u * (A.retrato ? .86 : 1);
      if (p.freia) alvoV *= limitar(falta / (this.u * .9) + .22, 0, 1);
      this.v = (this.v || 0) + (alvoV - (this.v || 0)) * Math.min(1, dt * 7);
      this.feito = Math.min(this.dist, this.feito + this.v * dt);
      // a passada acompanha a distância percorrida, para as patas não escorregarem
      this.fase += this.v * dt / (g.passada * this.r.perna * this.u * this.s);
      // uma batida no piso cada vez que as patas encostam
      const batida = Math.floor(this.fase * (andar === "andar" ? 4 : 2));
      if (batida !== this.batida) {
        this.batida = batida;
        if (this.x > 0 && this.x < A.W) Som.cena("passo", { pan: this.panorama(), peso: this.r.tam, forca: andar === "correr" ? 1 : .55 });
      }
      const k = this.feito / this.dist;
      this.x = mix(this.ax, p.x, k); this.y = mix(this.ay, p.y, k);
      this.mirar(Bichos.andando(this.r, andar, this.fase), dt);
      if (andar === "correr" && !this.vitrine) {
        this.poeira += dt;
        if (this.poeira > .17 && this.x > 0 && this.x < A.W) {
          this.poeira = 0;
          const c = cena.getBoundingClientRect();
          particulas(c.left + this.x - this.dir * this.u * .55, c.top + this.y, { tipo: "poeira", n: 2, alcance: this.u * .28, tamanho: [this.u * .06, this.u * .14], subida: this.u * .18 });
        }
      }
      if (k >= .999) this.proximo();
    }

    saltar(p, dt) {
      const prep = .13, cai = .13;
      if (this.t < prep) { this.modo = "agachar"; this.mirar(Bichos.parada(this.r, "agachar"), dt); return; }
      const k = limitar((this.t - prep) / p.dur, 0, 1);
      if (k < 1) {
        if (this.modo !== "pulo") { this.modo = "pulo"; this.trocar(.1); }
        this.x = mix(this.ax, p.x, k); this.y = mix(this.ay, p.y, k);
        this.E.salto = p.alto * 4 * k * (1 - k);
        this.E.sombraK = this.raca === "gato" ? 0 : 1 - .45 * Math.sin(Math.PI * k);
        this.mirar(Bichos.parada(this.r, "pulo"), dt);
        return;
      }
      if (this.modo !== "agachar") {
        this.modo = "agachar"; this.trocar(.08);
        Som.cena("pouso", { pan: this.panorama() });
        this.x = p.x; this.y = p.y; this.E.salto = 0; this.E.sombraK = 1;
      }
      this.mirar(Bichos.parada(this.r, "agachar"), dt);
      if (this.t >= prep + p.dur + cai) this.proximo();
    }

    // piscadas, gestos, carinho e virada de lado
    vida(dt) {
      const E = this.E, t = this.tempo;
      if (this.virando < 1) {
        this.virando = Math.min(1, this.virando + dt / .2);
        if (this.virando >= .5) this.dir = this.quer;
        this.giro = Math.max(.16, Math.abs(Math.cos(Math.PI * this.virando)));
      }
      if (t > this.piscarEm) { E.piscando = t < this.piscarEm + .13; if (!E.piscando) this.piscarEm = t + acaso(2, 6); }
      E.feliz = t < this.felizAte;
      E.piscadela = false;
      const parado = !this.passo || this.passo.t === "fim";
      if (parado && !E.dormindo && t > this.gestoEm) { this.gesto = acaso(.16, .28) * (Math.random() < .5 ? -1 : 1); this.gestoAte = t + 1.2; this.gestoEm = t + acaso(6, 13); }
      const inclina = t < this.gestoAte ? this.gesto * Math.sin(Math.PI * (1 - (this.gestoAte - t) / 1.2)) : 0;
      const pulo = t - this.puloEm;
      if (!this.passo || this.passo.t !== "pular") E.salto = pulo < .45 ? Math.sin(pulo / .45 * Math.PI) * .16 : 0;
      E.lx += (this.olhar[0] * this.dir - E.lx) * Math.min(1, dt * 8);
      E.ly += (this.olhar[1] - E.ly) * Math.min(1, dt * 8);
      this.inclinando = inclina !== 0;
      this.P = inclina || E.feliz ? { ...this.pose, cabeca: this.pose.cabeca + inclina, abana: E.feliz ? 1 : this.pose.abana } : this.pose;
    }

    // de que lado da tela vem o som
    panorama() { return this.x / A.W * 1.6 - .8; }
    // cada porte tem a sua voz
    voz() {
      const tam = this.r.tam, r = this.alvo.getBoundingClientRect();
      return { quem: tam < .8 ? "fino" : tam > .99 ? "cheio" : "duplo", tom: tam < .66 ? 1.1 : tam > .99 ? .9 : .97, pan: (r.left + r.width / 2) / innerWidth * 1.6 - .8 };
    }

    carinho() {
      if (this.raca === "gato") Som.tocar("miau");
      else Som.tocar("latido", this.voz());
      const t = this.tempo;
      this.felizAte = t + 1.3;
      this.puloEm = t;
      if (this.E.dormindo) { // acorda, agradece e volta a dormir
        this.zzz.parentElement.classList.remove("dorme");
        this.E.dormindo = false;
        clearTimeout(this.soneca);
        this.soneca = setTimeout(() => { if (this.nomePose === "dormindo") { this.E.dormindo = true; this.el.classList.add("dorme"); this.pintar(); } }, 2200);
      }
      const r = this.alvo.getBoundingClientRect();
      particulas(r.left + r.width / 2, r.top + r.height * .25, { tipo: "coracao", n: 9, alcance: Math.max(60, r.width * .5), tamanho: [13, 28], subida: 100 });
      if (calmo) { this.E.feliz = true; this.pintar(); setTimeout(() => { this.E.feliz = false; this.pintar(); }, 1300); }
    }

    // metade da largura do desenho guardado: simétrica em torno do apoio, para poder espelhar
    get meia() { return Math.max(this.ox, this.w - this.ox); }

    // um desenho pronto (de frente para a direita, sem sombra), guardado para os próximos quadros
    quadro(chave, pose, modo, fase, t, lx, piscando) {
      let img = this.cache.get(chave);
      if (img) { this.cache.delete(chave); this.cache.set(chave, img); return img; } // usado agora: vai para o fim da fila
      // no celular sai na resolução nativa; em telas grandes a escala é contida para poupar memória
      const meia = this.meia, esc = Math.min(DPR, Math.max(1.5, Math.sqrt(1e5 / (meia * this.h))));
      const larg = Math.round(meia * 2 * esc), alt = Math.round(this.h * esc);
      const tela = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(larg, alt) : Object.assign(document.createElement("canvas"), { width: larg, height: alt });
      const c = tela.getContext("2d");
      c.setTransform(esc, 0, 0, esc, 0, 0);
      c.translate(meia, this.oy);
      c.scale(this.u, this.u);
      const E = { sombraK: 0, salto: 0, lx, ly: 0, feliz: false, dormindo: this.E.dormindo, piscando, piscadela: false };
      Bichos.desenhar(c, { r: this.r, raca: this.raca, pelos: this.pelos, P: pose, modo, fase }, t, E);
      img = tela.transferToImageBitmap ? tela.transferToImageBitmap() : tela;
      this.cache.set(chave, img);
      if (this.cache.size > 36) { const velho = this.cache.keys().next().value; this.cache.get(velho).close?.(); this.cache.delete(velho); }
      return img;
    }
    quadroDeAndar(andar, n, pisca) {
      const fase = (n + .5) / QUADROS[andar];
      return this.quadro(`g|${andar}|${n}|${pisca}`, Bichos.andando(this.r, andar, fase), andar, fase, n / QUADROS[andar] * TAU / 7.5, 0, !!pisca);
    }
    // null quando o momento é único (mistura de poses, carinho, gesto) e precisa ser desenhado na hora
    pronto() {
      const E = this.E;
      if (this.mistura < 1 || E.feliz || this.inclinando) return null;
      const pisca = E.piscando && !E.dormindo ? 1 : 0;
      if (this.passo?.t === "ir") {
        if (!this.andarAtual) return null;
        const n = Math.floor((this.fase % 1 + 1) % 1 * QUADROS[this.andarAtual]) % QUADROS[this.andarAtual];
        return this.quadroDeAndar(this.andarAtual, n, pisca);
      }
      const abana = this.pose.abana > .02 && !E.dormindo ? Math.floor((this.tempo * 7.5 / TAU) % 1 * 6) : 0;
      const lx = E.dormindo ? 0 : Math.round(limitar(E.lx, -1, 1));
      return this.quadro(`p|${this.modo}|${+E.dormindo}|${abana}|${pisca}|${lx}`, this.pose, this.modo, this.fase, abana / 6 * TAU / 7.5, lx, !!pisca);
    }

    pintar() {
      const c = this.c, E = this.E, k = this.u * this.s;
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      c.clearRect(0, 0, this.w, this.h);
      if (!this.vitrine && E.sombraK > 0) {
        c.fillStyle = "rgba(91,44,53,.17)";
        c.beginPath();
        c.ellipse(this.ox + this.dir * .06 * k, this.oy + .016 * k, (this.r.corpo / 2 + .34) * E.sombraK * k, .066 * E.sombraK * k, 0, 0, TAU);
        c.fill();
      }
      const img = this.pronto();
      c.translate(this.ox, this.oy - E.salto * k);
      if (img) {
        const respira = this.passo?.t === "ir" || this.vitrine ? 1 : 1 + Math.sin(this.tempo * 1.9 + this.folego) * (E.dormindo ? .018 : .007);
        c.scale(this.dir * this.giro * this.s, this.s * respira);
        c.drawImage(img, -this.meia, -this.oy, this.meia * 2, this.h);
      } else {
        c.scale(this.dir * this.giro * k, k);
        const { salto, sombraK } = E;
        E.salto = E.sombraK = 0;
        Bichos.desenhar(c, this, this.tempo, E);
        E.salto = salto; E.sombraK = sombraK;
      }
      if (this.vitrine) return;
      this.el.style.transform = `translate3d(${(this.x - this.ox).toFixed(1)}px, ${(this.y - this.oy).toFixed(1)}px, 0)`;
      const z = this.frente ? 3 + Math.round(limitar(this.y / A.H, 0, 1) * 20) : 1;
      if (z !== this.z) this.el.style.zIndex = this.z = z;
    }
  }

  /* ---------- Coreografia ---------- */
  // onde cada um descansa: [x, y, pose, lado]
  function destinos() {
    const { x, atras, frente, U, retrato, topo } = A;
    const fila2 = frente + U * .98;
    const chao = retrato ? {
      golden: [x(.165), frente, "deitado", 1], shihtzu: [x(.5), frente, "sentado", 1], pug: [x(.85), frente, "dormindo", -1],
      collie: [x(.27), fila2, "deitado", 1], spitz: [x(.76), fila2, "sentado", -1],
      pastor: [x(.4), atras, "sentado", 1], husky: [x(.77), atras, "sentado", -1]
    } : {
      golden: [x(.075), frente + U * .08, "deitado", 1], shihtzu: [x(.29), frente - U * .04, "sentado", 1], spitz: [x(.49), frente + U * .1, "sentado", -1],
      pug: [x(.7), frente - U * .02, "dormindo", -1], collie: [x(.925), frente + U * .06, "deitado", -1],
      pastor: [x(.31), atras, "sentado", 1], husky: [x(.73), atras, "sentado", -1]
    };
    return { ...chao, gato: [...topo(0), "dormindo", 1] };
  }

  function roteiro(raca, D) {
    const { W, U, atras, frente, x, topo } = A;
    const fora = U * 1.9;
    const [dx, dy, pose, lado] = D[raca];
    const por = (px, py, dir) => ({ t: "por", x: px, y: py, dir });
    const espera = s => ({ t: "espera", s });
    const camada = f => ({ t: "camada", frente: f });
    const ir = (px, py, andar = "trote", freia = false) => ({ t: "ir", x: px, y: py, andar, freia });
    const pular = (px, py, alto, dur = .4) => ({ t: "pular", x: px, y: py, alto, dur });
    const posar = (p, s) => ({ t: "posar", nome: p, s });
    const chegar = andar => ir(dx, dy, andar, true);
    const latir = (quem, tom) => ({ t: "latir", quem, tom });
    const ficar = { t: "fim", nome: pose, dir: lado };

    switch (raca) {
      case "golden": return [por(-fora, frente, 1), camada(true), espera(.3),
        ir(x(.62), frente + U * .12, "correr"), latir("cheio", .9), ir(W + fora, frente - U * .35, "correr"),
        camada(false), ir(x(.56), atras, "correr"), ir(x(0) - U * 1.3, atras, "correr"),
        camada(true), chegar("correr"), posar("reverencia", .9), posar("olhar", .25), ficar];
      case "collie": return [por(W + fora, atras, -1), camada(false), espera(.8),
        ir(x(.18), atras, "correr"), ir(-fora, atras + U * .5, "correr"),
        camada(true), ir(x(.45), frente + U * .2, "correr"), chegar("correr"), latir("duplo", .96), posar("olhar", .5), ficar];
      case "spitz": return [por(-fora, frente + U * .1, 1), camada(true), espera(1.15),
        ir(x(.2), frente + U * .1, "correr"), latir("fino", 1.04), pular(x(.2) + U * .8, frente + U * .1, .6), pular(x(.2) + U * 1.5, frente + U * .1, .45, .34),
        ir(x(.86), dy + U * .18, "correr"), chegar("trote"), posar("reverencia", .5), ficar];
      case "pug": return [por(W + fora, frente, -1), camada(true), espera(.7),
        ir(Math.min(x(.93), W - U), frente, "trote"), posar("farejar", 1.1), chegar("andar"),
        posar("sentado", .9), posar("deitado", .9), ficar];
      case "shihtzu": return [por(-fora, dy + U * .12, 1), camada(true), espera(2.1),
        chegar("trote"), posar("olhar", .35), posar("lamber", 1.2), ficar];
      case "pastor": return [por(-fora, atras, 1), camada(false), espera(3.3),
        chegar("trote"), posar("olhar", .5), ficar];
      case "husky": return [por(W + fora, atras, -1), camada(false), espera(2.4),
        chegar("trote"), posar("olhar", .5), ficar];
      case "gato": { // salta para o nome e vai de letra em letra até o P, onde se enrola
        const u = A.U * .66, pulo = (i, alto, dur) => pular(...topo(i), alto, dur);
        const ultima = A.linhas[0].itens.length - 1;
        return [por(W + fora, topo(ultima)[1] + u * .9, -1), camada(true), espera(2),
          pulo(ultima, 1.1, .62), posar("olhar", .35),
          ...Array.from({ length: ultima }, (_, n) => pulo(ultima - 1 - n, .5, .3)),
          posar("sentado", .9), { t: "fim", nome: "dormindo", dir: 1 }];
      }
    }
  }

  /* ---------- Elenco ---------- */
  const elenco = ["golden", "collie", "pastor", "husky", "spitz", "pug", "shihtzu", "gato"].map((raca, i) => new Ator(raca, 41 + i * 977));
  elenco.forEach(a => cena.append(a.el));
  const espiando = document.getElementById("espiando");
  const vitrine = ["shihtzu", "golden", "gato", "husky", "pug"].map((raca, i) => new Ator(raca, 7 + i * 131, true));
  vitrine.forEach((a, i) => {
    espiando.append(a.el);
    a.assumir("sentado");
    a.pose = a.P = a.alvoPose;
    a.dir = a.quer = i < 3 ? 1 : -1;
  });
  function medirVitrine() {
    vitrine.forEach(a => {
      const w = a.el.clientWidth;
      if (!w) return;
      const r = a.r, u = a.u = w * .66 * mix(1, r.tam, .3);
      // só a cabeça e o peito aparecem: a borda de baixo do canvas corta logo abaixo do queixo
      const cabecaX = r.corpo * .34 + .05 + r.pescoco * .34, cabecaY = -(r.perna * .6 + .16 + r.pescoco * .94);
      const corte = cabecaY + r.cabeca * 1.85;
      a.esquecer();
      a.w = w; a.h = Math.round(w * .84); a.ox = w / 2 - a.dir * (cabecaX * u - w * .06); a.oy = a.h - corte * u;
      a.cv.width = Math.round(a.w * DPR); a.cv.height = Math.round(a.h * DPR);
      Object.assign(a.alvo.style, { left: w / 2 - r.cabeca * u * 1.4 + "px", top: a.h - r.cabeca * u * 3.3 + "px", width: r.cabeca * u * 2.8 + "px", height: r.cabeca * u * 3.3 + "px" });
      a.pintar();
    });
  }
  new ResizeObserver(medirVitrine).observe(espiando);

  // coloca todo mundo direto no lugar de descanso
  function acomodar() {
    const D = destinos();
    for (const a of elenco) {
      const [x, y, pose, lado] = D[a.raca];
      a.dimensionar(A.U);
      a.fila = []; a.passo = { t: "fim" };
      a.x = x; a.y = y; a.s = a.escalaEm(y); a.dir = a.quer = lado; a.virando = a.giro = 1;
      a.camada(!(a.raca === "pastor" || a.raca === "husky"));
      a.assumir(pose);
      a.pose = a.P = a.alvoPose; a.mistura = 1;
      a.E.salto = 0; a.E.sombraK = 1;
      a.pintar();
    }
  }
  function estrear() {
    const D = destinos();
    for (const a of elenco) {
      a.dimensionar(A.U);
      a.fila = roteiro(a.raca, D);
      a.passo = null;
      a.proximo();
      a.pintar();
    }
  }

  /* ---------- Letras: traços caem em arco, batem e viram letra ---------- */
  let pingoForma = null;
  function vestirPingos() {
    pingoForma ||= formaDoPingo();
    nome.querySelectorAll(".pingo").forEach(p => Object.assign(p.style, {
      left: pingoForma.x + "em", width: pingoForma.w + "em", height: pingoForma.h + "em",
      top: `calc(var(--base) + ${pingoForma.y}em)`
    }));
    // posição da linha de base dentro da caixa da letra
    const m = regua.measureText("H"), corpo = A.corpo;
    const caixa = letras[0].offsetHeight;
    nome.style.setProperty("--base", ((caixa - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent) / corpo + "em");
  }

  function animarLetras() {
    const c = A.corpo;
    linhas.forEach((linha, li) => {
      const lado = li ? 1 : -1;
      [...linha.children].forEach((l, i) => {
        const atraso = 100 + li * 250 + i * 85;
        const [traco, glifo] = l.children;
        const dx = lado * acaso(.3, 1.2) * c, alt = acaso(1.2, 2.2) * c, giro = lado * acaso(150, 300);
        const queda = Array.from({ length: 9 }, (_, k) => {
          const u = k / 8;
          return { translate: `${(dx * (1 - u)).toFixed(1)}px ${(-alt * (1 - u * u)).toFixed(1)}px`, rotate: `${(giro * (1 - u)).toFixed(1)}deg` };
        });
        traco.animate(queda, { duration: 560, delay: atraso, fill: "both" });
        traco.animate([
          { opacity: 0, scale: "1 1" }, { opacity: 1, offset: .05 }, { opacity: 1, scale: ".8 1.22", offset: .7 },
          { opacity: 1, scale: "2.4 .4", offset: .82 }, { opacity: 0, scale: "1.7 .8" }
        ], { duration: 700, delay: atraso, fill: "both" });
        glifo.animate([
          { opacity: 0, scale: ".22 .5" }, { opacity: 1, scale: "1.24 .76", offset: .34 },
          { scale: ".9 1.14", offset: .6 }, { scale: "1.05 .95", offset: .8 }, { opacity: 1, scale: "1 1" }
        ], { duration: 560, delay: atraso + 540, easing: "ease-out", fill: "backwards" });
      });
    });

    // os pingos quicam por cima do nome até pousar no "i"
    A.linhas.forEach((dados, li) => {
      const n = dados.itens.findIndex(i => i.el.dataset.ch === "i");
      if (n < 0) return;
      const item = dados.itens[n], p = item.el.querySelector(".pingo");
      const px = item.el.offsetLeft, rx = px + (pingoForma.x + pingoForma.w / 2) * c; // centro do pingo pousado
      const topoI = dados.chao + pingoForma.y * c, ry = topoI + pingoForma.h * c / 2;
      const meio = d => [d.cx, d.topo - pingoForma.h * c / 2];
      const x0 = nome.getBoundingClientRect().left - cena.getBoundingClientRect().left;
      const rel = ([ax, ay]) => [ax - (x0 + rx), ay - ry];
      const alvos = li === 0 ? [dados.itens[0], dados.itens[2]] : [dados.itens[dados.itens.length - 1], dados.itens[n + 2]];
      const p1 = rel(meio(alvos[0])), p2 = rel(meio(alvos[1]));
      const pontos = [[p1[0] + (li ? 1 : -1) * c * 1.1, p1[1] - c * .28], p1, p2, [0, 0]];
      const trechos = [{ d: .42, h: .25 * c }, { d: .4, h: .8 * c }, { d: .46, h: .75 * c }];
      const total = trechos.reduce((s, t) => s + t.d, 0);
      const voo = [], amassa = [{ scale: "1 1", offset: 0 }];
      let passado = 0;
      trechos.forEach((t, k) => {
        const [ax, ay] = pontos[k], [bx, by] = pontos[k + 1];
        for (let j = k ? 1 : 0; j <= 10; j++) {
          const u = j / 10;
          voo.push({ translate: `${mix(ax, bx, u).toFixed(1)}px ${(mix(ay, by, k ? u : u * u) - t.h * 4 * u * (1 - u) * (k ? 1 : 0)).toFixed(1)}px`, offset: Math.min(1, (passado + u * t.d) / total) });
        }
        passado += t.d;
        const o = passado / total;
        if (o < .999) amassa.push({ scale: ".9 1.15", offset: o - .05 }, { scale: "1.45 .62", offset: o }, { scale: ".9 1.12", offset: o + .05 });
        else amassa.push({ scale: ".9 1.15", offset: .95 }, { scale: "1.4 .66", offset: .975 }, { scale: "1 1", offset: 1 });
      });
      const opcoes = { duration: total * 1000, delay: 1050 + li * 420, fill: "backwards" };
      p.animate(voo, opcoes);
      p.animate(amassa, opcoes);
      p.animate([{ opacity: 0 }, { opacity: 1, offset: .05 }, { opacity: 1 }], opcoes);
      p.animate([{ background: "#F6B581" }, { background: "#F6B581", offset: .9 }, { background: "#5B2C35" }], opcoes);
    });

    document.querySelectorAll(".apresenta > *, .apresenta .btn, #topo").forEach((el, i) => el.animate(
      [{ translate: el.id === "topo" ? "0 -110%" : "0 40px", opacity: 0 }, { translate: "0 0", opacity: 1 }],
      { duration: 800, delay: 1500 + i * 90, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
  }

  /* ---------- Laço ---------- */
  let naTela = true, finalNaTela = false, antes = 0, quadros = 0;
  new IntersectionObserver(([e]) => { naTela = e.isIntersecting; }, { rootMargin: "80px" }).observe(palco);
  new IntersectionObserver(([e]) => { finalNaTela = e.isIntersecting; }, { rootMargin: "80px" }).observe(espiando);
  function laco(t) {
    const dt = Math.min(.05, (t - antes) / 1000 || 0);
    antes = t;
    quadros++;
    requestAnimationFrame(laco); // pedido primeiro: um erro num quadro não para a cena
    if (naTela) elenco.forEach((a, i) => {
      a.avancar(dt);
      a.s = a.escalaEm(a.y);
      // quem já se acomodou respira a 30 quadros por segundo
      if (a.passo?.t !== "fim" || (quadros + i) % 2) a.pintar();
    });
    if (finalNaTela) vitrine.forEach((a, i) => { a.tempo += dt; a.vida(dt); a.mirar(a.alvoPose, dt); if ((quadros + i) % 2) a.pintar(); });
  }

  // pinta as passadas antes de abrir a cortina, para a corrida sair lisa
  async function preparar() {
    const tarefas = [];
    for (const a of elenco) {
      const andares = new Set([a.passo, ...a.fila].filter(p => p?.t === "ir").flatMap(p => p.freia && p.andar === "correr" ? ["correr", "trote"] : [p.andar]));
      for (const g of andares) for (let n = 0; n < QUADROS[g]; n++) tarefas.push(() => a.quadroDeAndar(g, n, 0));
    }
    for (let i = 0; i < tarefas.length; i++) {
      tarefas[i]();
      // em aba oculta o navegador atrasa cada pausa, então prepara direto
      if (i % 6 === 5 && !document.hidden) { progresso(.4 + .6 * i / tarefas.length); await espere(0); }
    }
    progresso(1);
  }

  /* ---------- Carregar e começar ---------- */
  const carregando = document.getElementById("carregando");
  function progresso(p) {
    document.getElementById("porcento").textContent = Math.round(p * 100) + "%";
    carregando.style.setProperty("--p", p);
  }
  async function abrir() {
    progresso(.2);
    await Promise.race([
      Promise.all([document.fonts.load('1em "Bagel Fat One"'), document.fonts.load('500 1em "Figtree"'), document.fonts.ready]).catch(() => {}),
      espere(3500)
    ]);
    progresso(.4);
    medir();
    vestirPingos();
    medirVitrine();
    // quem chega direto numa âncora não precisa rever a entrada
    const estreia = !calmo && scrollY < innerHeight * .4;
    if (estreia) { estrear(); await preparar(); }
    else { progresso(1); acomodar(); }
    if (!calmo) await espere(300);
    raiz.classList.add("entrou");
    if (estreia) animarLetras();
    if (!calmo) requestAnimationFrame(laco);
    particulas(innerWidth / 2, innerHeight / 2, { n: 24, alcance: Math.min(innerWidth, 620) * .55, tamanho: [12, 50], subida: 130 });
    carregando.classList.add("sumindo");
    setTimeout(() => carregando.remove(), 600);

    let largura = cena.clientWidth, altura = cena.clientHeight, espera = 0;
    new ResizeObserver(() => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        const w = cena.clientWidth, h = cena.clientHeight;
        // ignora a barra do navegador que aparece e some no celular
        if (Math.abs(w - largura) < 2 && Math.abs(h - altura) < 90) return;
        largura = w; altura = h;
        medir(); vestirPingos(); acomodar();
      }, 180);
    }).observe(cena);
  }
  abrir();

  /* ---------- O nome e os olhos reagem ao cursor ---------- */
  let ponteiro = null, pedido = false;
  function reagir() {
    pedido = false;
    for (const a of [...elenco, ...vitrine]) {
      const r = a.alvo.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      a.olhar = [limitar((ponteiro.x - r.left - r.width / 2) / 220, -1, 1), limitar((ponteiro.y - r.top - r.height * .3) / 220, -1, 1)];
    }
    const h = nome.getBoundingClientRect();
    if (h.bottom < 0) return;
    letras.forEach(l => {
      const x = h.left + l.offsetLeft + l.offsetWidth / 2, y = h.top + l.offsetTop + l.offsetHeight / 2, w = l.offsetWidth;
      const dx = ponteiro.x - x, perto = Math.max(0, 1 - Math.hypot(dx, ponteiro.y - y) / (w * 1.6));
      l.style.setProperty("--sobe", (-perto * .1).toFixed(3) + "em");
      l.style.setProperty("--gira", (perto * limitar(-dx / w, -1, 1) * 8).toFixed(1) + "deg");
    });
  }
  if (!calmo) addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    ponteiro = { x: e.clientX, y: e.clientY };
    if (!pedido) { pedido = true; requestAnimationFrame(reagir); }
  }, { passive: true });
})();
