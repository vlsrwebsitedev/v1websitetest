/* VLSR The Clinic: page motion and interactions */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHATSAPP = '918652620972';
  const root = document.documentElement;

  /* Smooth scrolling. If the Lenis script fails to load, normal scrolling is used. */
  let lenis = null;
  if (window.Lenis && !calm) {
    lenis = new Lenis({ duration: 1.2, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const goTo = y => lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });

  /* Headings: split into letters that slide up */
  $$('[data-split]').forEach(el => {
    const holder = document.createElement('span');
    holder.setAttribute('aria-hidden', 'true');
    let i = 0;
    const words = [];
    [...el.childNodes].forEach(node => {
      if (node.nodeName === 'BR') { holder.append(document.createElement('br')); return; }
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (!part.trim()) { holder.append(' '); return; }
        words.push(part);
        const w = document.createElement('span');
        w.className = 'word';
        [...part].forEach(ch => {
          const c = document.createElement('span');
          c.className = 'char';
          c.textContent = ch;
          c.style.setProperty('--i', i++);
          w.append(c);
        });
        holder.append(w);
      });
    });
    const label = document.createElement('span');
    label.className = 'sr';
    label.textContent = words.join(' ');
    el.replaceChildren(label, holder);
    el.classList.add('split');
    el.style.setProperty('--step', (600 / Math.max(i, 1)) + 'ms');
  });

  /* Play when scrolled into view. Headings reset once they drop below the screen again. */
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) e.target.classList.add('in');
    else if (e.target.classList.contains('split') && e.boundingClientRect.top > innerHeight) e.target.classList.remove('in');
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('.split, [data-reveal]').forEach(el => seen.observe(el));
  requestAnimationFrame(() => $$('.hero .split, .hero [data-reveal]').forEach(el => el.classList.add('in')));

  /* Card marquee: second copy makes the loop seamless */
  $$('.marquee__track').forEach(track => {
    if (calm) return;
    const copy = track.firstElementChild.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    $$('a', copy).forEach(a => a.tabIndex = -1);
    track.append(copy);
  });

  /* Everything tied to scroll position */
  const header = $('.header');
  const hero = $('.hero');
  const track = $('.track');
  const circle = $('.circle');
  const steps = $$('.step');
  const frame = $('.tablet__frame');
  const bleeds = $$('.media--bleed');
  let last = scrollY, queued = false, at = -1;

  const update = () => {
    queued = false;
    const y = scrollY, vh = innerHeight;
    if (Math.abs(y - last) > 4) {
      header.classList.toggle('is-hidden', y > last && y > 120);
      last = y;
    }
    /* See-through at the very top. Solid when it slides back in, so text never sits on the white hero button. */
    const slidAway = header.classList.contains('is-hidden') && header.classList.contains('header--light');
    header.classList.toggle('header--light', !!hero && (y <= 120 || (slidAway && y < hero.offsetHeight)));

    if (track) {
      const r = track.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - vh)));
      const n = Math.min(steps.length - 1, Math.floor(p * steps.length));
      if (n !== at) {
        at = n;
        circle.style.setProperty('--at', n);
        steps.forEach((s, k) => s.classList.toggle('is-on', k === n));
      }
    }
    if (calm) return;
    if (frame) {
      const top = frame.parentElement.getBoundingClientRect().top + frame.offsetTop - frame.parentElement.offsetTop;
      const p = Math.min(1, Math.max(0, (vh * 1.05 - top) / (vh * .75)));
      frame.style.setProperty('--p', p.toFixed(3));
    }
    bleeds.forEach(b => {
      const r = b.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || !b.firstElementChild) return;
      const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2);
      b.firstElementChild.style.transform = `translateY(${(p * -6).toFixed(2)}%)`;
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();

  const stepTo = n => {
    const top = track.getBoundingClientRect().top + scrollY;
    /* After the last step, carry on to the section below */
    goTo(n < steps.length ? top + (track.offsetHeight - innerHeight) * (n + .5) / steps.length : top + track.offsetHeight);
  };
  steps.forEach((s, n) => $('button', s).addEventListener('click', () => stepTo(n)));
  let aim = -1, aimedAt = 0;
  $('.btn--next')?.addEventListener('click', () => {
    const moving = performance.now() - aimedAt < 1300;
    aim = Math.min(steps.length, (moving ? Math.max(aim, at) : at) + 1);
    aimedAt = performance.now();
    stepTo(aim);
  });

  /* Quick-scroll bar: shows while scrolling, can be pressed and dragged,
     and fades once the page has been still for 6 seconds */
  const quick = document.createElement('div');
  quick.className = 'quick';
  quick.setAttribute('aria-hidden', 'true');
  quick.innerHTML = '<div class="quick__thumb"></div>';
  document.body.append(quick);
  root.classList.add('has-quick');
  const thumb = quick.firstElementChild;
  let grab = null, fade = 0;
  const pageRoom = () => Math.max(1, root.scrollHeight - innerHeight);
  const barRoom = () => Math.max(1, quick.clientHeight - thumb.offsetHeight);
  const placeThumb = () => {
    thumb.style.height = Math.max(64, quick.clientHeight * innerHeight / root.scrollHeight) + 'px';
    const p = Math.min(1, Math.max(0, scrollY / pageRoom()));
    thumb.style.transform = `translateY(${(p * barRoom()).toFixed(1)}px)`;
  };
  const showQuick = () => {
    placeThumb();
    quick.classList.add('is-on');
    clearTimeout(fade);
    if (!grab) fade = setTimeout(() => quick.classList.remove('is-on'), 6000);
  };
  addEventListener('scroll', showQuick, { passive: true });
  addEventListener('resize', placeThumb);
  thumb.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    grab = { y: e.clientY, from: scrollY };
    thumb.setPointerCapture(e.pointerId);
    quick.classList.add('is-held');
    clearTimeout(fade);
  });
  thumb.addEventListener('pointermove', e => {
    if (!grab) return;
    const y = Math.min(pageRoom(), Math.max(0, grab.from + (e.clientY - grab.y) / barRoom() * pageRoom()));
    lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
  });
  const letGo = () => {
    if (!grab) return;
    grab = null;
    quick.classList.remove('is-held');
    showQuick();
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => thumb.addEventListener(k, letGo));

  /* Phone menu */
  const menuBtn = $('.menu-btn');
  const setMenu = open => {
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    $('span', menuBtn).textContent = open ? 'Close' : 'Menu';
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  menuBtn.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
  });
  matchMedia('(min-width: 1001px)').addEventListener('change', e => e.matches && setMenu(false));

  /* Home and the logo: when already on the home page, glide back to the top */
  if (hero) document.addEventListener('click', e => {
    const a = e.target.closest('a[href="index.html"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    setMenu(false);
    history.replaceState(null, '', location.pathname);
    goTo(0);
  });

  /* Links to a section on this page */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || a.pathname !== location.pathname || a.host !== location.host) return;
    const target = a.hash.length > 1 && document.getElementById(a.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    setMenu(false);
    history.pushState(null, '', a.hash);
    goTo(target.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0));
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });

  /* Address link: ask before leaving for Google Maps */
  const maps = $('.maps');
  if (maps) {
    $$('[data-maps]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      maps.showModal();
      if (lenis) lenis.stop();
    }));
    $('.maps__no', maps).addEventListener('click', () => maps.close());
    $('.maps__yes', maps).addEventListener('click', () => maps.close());
    maps.addEventListener('click', e => { if (e.target === maps) maps.close(); });
    maps.addEventListener('close', () => lenis && lenis.start());
  }

  /* Doctor filter and profiles */
  const docs = $$('.doc');
  if (docs.length) {
    const pills = $$('[data-filter]');
    const count = $('.count');
    const filter = key => {
      let n = 0;
      docs.forEach(d => { const on = key === 'all' || d.dataset.dept === key; d.hidden = !on; n += on; });
      pills.forEach(p => p.setAttribute('aria-pressed', p.dataset.filter === key));
      count.textContent = n === 1 ? 'Showing 1 doctor' : `Showing ${n} doctors`;
    };
    pills.forEach(p => p.addEventListener('click', () => {
      filter(p.dataset.filter);
      history.replaceState(null, '', p.dataset.filter === 'all' ? location.pathname : '#' + p.dataset.filter);
    }));
    const fromHash = () => {
      const k = location.hash.slice(1);
      filter(pills.some(p => p.dataset.filter === k) ? k : 'all');
    };
    addEventListener('hashchange', fromHash);
    fromHash();

    const sheet = $('.sheet');
    const body = $('.sheet__body');
    docs.forEach(d => $('button', d).addEventListener('click', () => {
      const name = $('h2', d).textContent;
      body.innerHTML = $('.doc__more', d).innerHTML;
      $('.sheet__name').textContent = name;
      $('.sheet .role').textContent = $('.doc__role', d).textContent;
      $('.sheet .btn').href = `https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(`Hello VLSR The Clinic, which days is ${name} available?`);
      sheet.showModal();
      sheet.scrollTop = 0;
      if (lenis) lenis.stop();
    }));
    $('.sheet__close').addEventListener('click', () => sheet.close());
    sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
    sheet.addEventListener('close', () => lenis && lenis.start());
  }

  /* Forms open WhatsApp with the message filled in. Nothing is stored by this site. */
  $$('form[data-whatsapp]').forEach(form => form.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(form);
    const lines = ['Hello VLSR The Clinic.'];
    if (d.get('name')) lines.push(`My name is ${d.get('name').trim()}.`);
    if (d.get('service')) lines.push(`I need: ${d.get('service')}.`);
    if (d.get('day')) lines.push(`Day that suits me: ${d.get('day')}.`);
    if (d.get('message') && d.get('message').trim()) lines.push(d.get('message').trim());
    open(`https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
  }));

  /* Moving teal fog, drawn with WebGL. The CSS gradient shows if WebGL is missing. */
  const canvas = $('.fog canvas');
  const gl = canvas && canvas.getContext('webgl', { antialias: false, alpha: false });
  if (gl) {
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision mediump float;
      uniform vec2 r; uniform float t; uniform vec2 m;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){return n(p)*.62+n(p*1.9+7.3)*.28+n(p*3.7+2.1)*.1;}
      void main(){
        vec2 u=gl_FragCoord.xy/r; vec2 p=u*vec2(r.x/r.y,1.)*1.25+m*.35;
        vec2 q=vec2(fbm(p+t*.10),fbm(p+vec2(5.2,1.3)-t*.08));
        float f=fbm(p*1.1+q*1.9+vec2(t*.05,-t*.07));
        vec3 lo=vec3(.016,.062,.060), mid=vec3(.17,.40,.385), hi=vec3(.56,.79,.77);
        vec3 c=mix(lo,mid,smoothstep(.22,.52,f));
        c=mix(c,hi,smoothstep(.48,.76,f)*.62);
        c=mix(c,lo,smoothstep(.58,.8,q.x)*.35);
        gl_FragColor=vec4(c,1.);
      }`;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.bindAttribLocation(prog, 0, 'p');
      gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
      const U = k => gl.getUniformLocation(prog, k);
      const uR = U('r'), uT = U('t'), uM = U('m');
      const aim = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
      const size = () => {
        canvas.width = Math.max(1, canvas.clientWidth >> 2);
        canvas.height = Math.max(1, canvas.clientHeight >> 2);
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      let live = false, lastFrame = 0;
      const draw = now => {
        if (live && !calm) requestAnimationFrame(draw);
        if (now - lastFrame < 30) return;
        lastFrame = now;
        pos.x += (aim.x - pos.x) * .04;
        pos.y += (aim.y - pos.y) * .04;
        gl.uniform2f(uR, canvas.width, canvas.height);
        gl.uniform1f(uT, now / 1000 + 20);
        gl.uniform2f(uM, pos.x, pos.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      canvas.parentElement.addEventListener('pointermove', e => {
        const b = canvas.getBoundingClientRect();
        aim.x = (e.clientX - b.left) / b.width - .5;
        aim.y = .5 - (e.clientY - b.top) / b.height;
      });
      size();
      addEventListener('resize', () => { size(); if (calm) { lastFrame = 0; draw(performance.now()); } });
      new IntersectionObserver(([e]) => {
        const was = live;
        live = e.isIntersecting;
        if (live && !was) requestAnimationFrame(draw);
      }).observe(canvas);
    }
  }
})();
