// Rogue Flora — the picture. Tissue is one fragment shader (every host cell is lit, and reacts
// to what is happening to it); everything that moves is an instanced sprite shaded as a solid.
(function (G) {
  const M = G.RogueBody, C = G.RogueFlora, hyp = Math.hypot, R = (a, b) => a + Math.random() * (b - a);
  const LOOKS = ['conn', 'cells', 'muscle', 'bone', 'alveoli', 'cilia', 'villi', 'neuron', 'lobule', 'tubule', 'fat', 'pulp', 'skin'];
  const TX = 20, TW = Math.ceil(M.W / TX), TH = Math.ceil(M.H / TX);

  const BVS = `#version 300 es
  in vec2 q; void main(){ gl_Position = vec4(q, 0., 1.); }`;
  const BFS = `#version 300 es
  precision highp float;
  uniform vec2 uRes, uCam, uSw; uniform vec2 uDose[4]; uniform float uZ, uT, uSick, uSep;
  uniform vec4 uB[6]; uniform vec4 uMv[4]; uniform vec4 uAm; uniform float uBeat, uBreath, uKind;
  uniform sampler2D uMap, uHue, uField; out vec4 o;
  const vec2 WORLD = vec2(${M.W}., ${M.H}.);
  float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 h2(vec2 p){ float n = h1(p); return vec2(n, h1(p + n + 7.7)); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.1+3.7)*.3 + vn(p*4.3+9.1)*.15; }
  // edge distance, centre and id of the cell under p
  void vor(vec2 p, out float e, out vec2 c, out float id){
    vec2 n = floor(p), f = fract(p); float d1 = 9.; vec2 mg, mr;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g = vec2(i,j), r = g + .5 + (h2(n+g)-.5)*.78 - f; float d = dot(r,r); if(d<d1){ d1=d; mr=r; mg=g; } }
    float ac = 0.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g = mg + vec2(i,j), r = g + .5 + (h2(n+g)-.5)*.78 - f; if(dot(mr-r,mr-r)>1e-4) ac += exp(-20.*dot(.5*(mr+r), normalize(r-mr))); }
    e = max(-log(ac)/20., 0.);
    c = p + mr; id = h1(n + mg + 3.1);
  }
  float thump(float f){ f = fract(f); return exp(-pow((f-.14)/.065,2.)) + .5*exp(-pow((f-.36)/.075,2.)); }   // lub, dub
  void main(){
    vec2 px = gl_FragCoord.xy - .5*uRes; px.y = -px.y;
    vec2 p = uCam + px / uZ;
    // organs move: the heart beats, the lungs fill, the gut squeezes its contents along
    for(int i=0;i<4;i++){ vec2 r = (p-uMv[i].xy)/uMv[i].zw; float l = length(r); if(l > 1.25) continue; float w = smoothstep(1.25,.45,l) * uAm[i];
      if(i==0) p -= (p-uMv[i].xy) * w * (thump(uBeat - l*.10) - .25);
      else if(i<3) p -= (p-uMv[i].xy) * w * sin(uBreath);
      else p += vec2(cos(p.y*.012 - uT*1.1), sin(p.x*.010 - uT*1.4)) * w; }
    vec4 m = texture(uMap, p / WORLD); vec4 hu = texture(uHue, p / WORLD);
    float pulse = thump(uBeat - m.w*.00032); float bd = m.x, vd = m.y - 5.*pulse*step(.001,uAm.x), oe = m.z; vec2 texel = 1.3 * vec2(${TX}.) / WORLD;
    vec2 pj = p + ((vec2(vn(p*.021), vn(p*.021+40.))-.5)*70. + (h1(gl_FragCoord.xy)-.5)*22.) * smoothstep(16., 60., oe); int look = int(texelFetch(uHue, ivec2(clamp(pj, vec2(0.), WORLD-1.)/${TX}.), 0).a + .5);
    float org = smoothstep(-10., 26., oe); if(oe < 4.) look = 0;
    float big = fbm(p*.00105 + 7.), big2 = vn(p*.0017 + 31.);
    vec3 loose = mix(mix(vec3(.46,.36,.80), vec3(.80,.36,.56), smoothstep(.40,.68,big)), vec3(.24,.46,.70), smoothstep(.52,.86,big2)*.8);
    vec3 hue = mix(loose, hu.rgb / max(hu.r, max(hu.g, max(hu.b, .3))), org);

    // --- tissue: what kind, how big, how stretched ---
    float size = 62., ratio = 1.; float ang = .7; float fib = 0., macro = 0., thin = 0.;
    if(look==0){ size = 74.; ratio = 2.3; }
    if(look==2){ size = 58.; ratio = 5.2; ang = 1.2; }
    if(look==3){ size = 66.; }
    if(look==4){ size = 150.; thin = 1.; ang = 0.; }
    if(look==5||look==6){ size = 52.; ratio = 1.7; ang = 1.57; }
    if(look==7){ size = 118.; }
    if(look==9){ size = 48.; }
    if(look==10){ size = 104.; ang = 0.; }
    if(look==12){ size = 56.; ratio = .55; ang = .1; }
    float ca = cos(ang), sa = sin(ang); mat2 rot = mat2(ca, -sa, sa, ca);
    vec2 warp = (vec2(vn(p*.012+uT*.05), vn(p*.012+31.-uT*.04)) - .5) + (vec2(vn(p*.0027), vn(p*.0027+63.)) - .5) * (ratio > 2. ? 5.5 : 2.);
    vec2 q = rot * (p + warp * 26.); q.x /= ratio; q /= size;
    float e, id; vec2 cc; vor(q, e, cc, id);
    vec2 cw = cc * size; cw.x *= ratio; cw = transpose(rot) * cw - warp * 26.;
    vec4 F = texture(uField, cw / WORLD);
    float dm = clamp(F.r*1.3 - id*.28, 0., 1.), gran = F.g, scar = F.b, hot = F.a;

    float healing = gran * (1. - hot);
    float inf = smoothstep(.04, .42, dm) * (1. - healing), burst = smoothstep(.60, .74, dm);
    vec2 in2 = q - cc; float rc = length(in2);
    // infected cells swell and shiver before they go
    float ee = e + inf*(1.-burst)*(.035 + .03*sin(uT*7. + id*40. + rc*9.));
    float grow = 1. - burst;                                  // a rebuilt cell grows out from its middle
    float dq = 1. - clamp(ee*2.9, 0., 1.); float dome = sqrt(1. - dq*dq) * mix(1., smoothstep(.62, .1, rc / max(grow, .02)), step(.02, healing)*step(.03, dm));
    float wall = smoothstep(.075, .012, ee);
    float nuc = smoothstep(.17, .10, length(in2 + (h2(cc)-.5)*.16) * (look==10 ? 2.3 : look==4 ? 9. : 1.));
    float hgt = dome * (.9 + .5*inf*(1.-burst)) + nuc*.22;
    vec3 base = hue; float lum = .62 + .38*id;

    if(look==0){ float s = sin((q.y*1.25 + fbm(q*1.1)*1.5)*6.283); fib = smoothstep(-.2, 1., s); hgt = hgt*.55 + fib*.34; lum *= .75; nuc *= .7; }
    if(look==2){ float s = sin(q.x*ratio*22.); hgt += .09*s*dome; lum *= .82 + .22*s; }
    if(look==3){ vec2 g = p/190.; float ed, i2; vec2 c2; vor(g, ed, c2, i2); float r = length(g-c2); float l = sin(r*44.); hgt = .45 + l*.16*smoothstep(.06,.14,r) + smoothstep(.05,.0,ed)*.3 - smoothstep(.10,.05,r)*.8 + dome*.12; lum = .62+.2*l*.5; nuc *= .25; wall *= .3; }
    if(look==4){ hgt = 1.15*exp(-e*e*160.) + .1*vn(p*.05); lum = mix(.24, 1.1, exp(-e*e*120.)); nuc *= exp(-e*30.); wall = 0.; }
    if(look==5||look==6){ macro = sin(p.y*.021 + sin(p.x*.013)*2.2 + fbm(p*.004)*5.); hgt += macro*.5; lum *= .8+.3*macro; }
    if(look==7){ vec2 bp = mat2(.8,-.6,.6,.8)*p + 60.*vec2(fbm(p*.009), fbm(p*.009+20.)); float a = abs(vn(bp*.0135+uT*.02)-.5), b = abs(vn(mat2(.6,.8,-.8,.6)*bp*.026+11.)-.5); fib = smoothstep(.06,.0,a) + .6*smoothstep(.05,.0,b); hgt = nuc*.9 + fib*.75 + smoothstep(.3,.12,rc)*.6; lum = .3+.8*clamp(hgt,0.,1.); wall = 0.; lum += .5*fib*smoothstep(.93,1.,sin(p.x*.02+p.y*.017-uT*3.)); }
    if(look==8){ vec2 g = p/235.; float ed, i2; vec2 c2; vor(g, ed, c2, i2); float th = atan(g.y-c2.y, g.x-c2.x); macro = sin(th*22. + fbm(p*.02)*2.); hgt += macro*.22 - smoothstep(.10,.03,length(g-c2))*1.1 - smoothstep(.04,.0,ed)*.5; lum *= .85+.2*macro; }
    if(look==9){ float n = fbm(p*.0085)*9.; float t = abs(fract(n)-.5)*2.; hgt = hgt*.5 + sqrt(1.-t*t)*.95; lum *= .55+.55*sqrt(1.-t*t); }
    if(look==10){ lum *= 1.05; hgt *= 1.25; nuc *= smoothstep(.2,.05,e); }
    if(look==11){ float n = fbm(p*.006); macro = smoothstep(.56,.64,n); base = mix(base, vec3(.95,.86,1.), macro*.75); hgt += macro*.35; }
    if(look==12){ hgt = hgt*.8 + .25*sin(p.y*.05+fbm(p*.01)*4.); }

    // --- destroyed: a torn membrane round a crater, embers still cooling ---
    float rag = vn(mat2(.8,-.6,.6,.8)*q*7. + id*7. + 2.*vn(q*3.+id))*.6 + vn(mat2(.5,.87,-.87,.5)*q*15. + id*3.)*.4, ring = smoothstep(.16, .05, abs(e - .07)) * smoothstep(.35, .62, rag);
    float crater = burst * (1. - healing);
    hgt = mix(hgt, ring*.8 + rag*.18 - .35, crater);
    // --- being rebuilt: fibrin first, then collagen ---
    vec2 fp = p + 22.*vec2(vn(p*.031), vn(p*.031+50.)); float w1 = abs(vn(mat2(.8,-.6,.6,.8)*fp*.045)-.5), w2 = abs(vn(mat2(.5,.87,-.87,.5)*fp*.062 + 17.)-.5);
    float fibrin = (smoothstep(.12,.0,w1) + .6*smoothstep(.10,.0,w2)) * healing * smoothstep(.05,.45,F.r) * (.35 + .65*vn(p*.013+3.));
    hgt += fibrin * .28;
    float cg = sin(dot(p, vec2(.11,.07)) + fbm(p*.01)*6.) * .5 + .5; hgt = mix(hgt, .5 + cg*.5, scar*.55);

    // --- light it ---
    float relief = 23. * (thin>0. ? 1.3 : 1.);
    vec2 gH = vec2(dFdx(hgt), -dFdy(hgt)) * uZ * relief; vec3 N = normalize(vec3(-gH, 1.));
    vec3 L = normalize(vec3(-.55, -.72, .62)); float dif = max(dot(N, L), 0.), spec = pow(max(dot(N, normalize(L + vec3(0,0,1))), 0.), 42.);
    float rim = pow(1. - N.z, 1.6);
    float cloud = .55 + .75*fbm(p*.0016 + 4.);
    base = pow(base, vec3(1.25)); vec3 col = base * (.07 + .56*dif*lum) * cloud + base*rim*.26*lum + vec3(1.)*spec*.20;
    float fill = max(dot(N, normalize(vec3(.62,.60,.30))), 0.); col += (base*.5 + vec3(.05,.09,.16)) * fill * fill * .16;
    float sheen = pow(max(dot(N, normalize(vec3(-.30,-.42,.95))), 0.), 12.) * smoothstep(.42,.72, fbm(p*.0075 + vec2(uT*.018,-uT*.012))); col += (base*.35 + vec3(.20,.24,.30)) * sheen * .20;
    col *= .62 + .38*smoothstep(.0,.20, e);
    col += base * nuc * (.10 + .20*dif) * (1.-burst) * vec3(.75,.8,1.3);
    col *= 1. - wall*.55;
    // infection inside the cell: bacteria filling it up
    float sp = 0., spD = 0.; vec3 BN = vec3(0.,0.,1.);
    if(inf > .01 && burst < 1.) for(int k=0;k<2;k++){                 // two layers, the lower one darker and out of step
      float fk = float(k), gs = uKind < .5 ? 25. : uKind < 1.5 ? 24. : uKind < 2.5 ? 29. : 23., ka = id*6.28 + fk*1.1; mat2 kr = mat2(cos(ka), -sin(ka), sin(ka), cos(ka));
      vec2 bq = kr * (p + fk*vec2(41.,17.) + vec2(sin(uT*1.3+id*30.+fk), cos(uT*1.1+id*50.))*3.) / gs, bi = floor(bq), bo = fract(bq) - .5, hh = h2(bi + id*9. + fk*5.);
      if(h1(bi*1.7 + id + fk) > inf*(.55 + .65*vn(cw*.05 + bi*.35 + fk*9.))) continue;
      float ba = hh.x*6.283 + sin(uT*.8 + hh.y*20.)*.25; vec2 ax = vec2(cos(ba), sin(ba)); bo -= (hh - .5)*.20; float rr = 9.; vec2 nb = vec2(0.);
      if(uKind < .5){ float cnt = 1. + floor(hh.y*4.); for(int j=0;j<4;j++){ if(float(j) >= cnt) break; float ja = ba + float(j)*2.1; vec2 c1 = j==0 ? vec2(0.) : vec2(cos(ja), sin(ja))*.225; vec2 d1 = (bo - c1)/.135; float l1 = length(d1); if(l1 < rr){ rr = l1; nb = d1; } } }
      else if(uKind < 2.5){ float hl = uKind < 1.5 ? .20 : .27, wd = uKind < 1.5 ? .118 : .072, t1 = clamp(dot(bo, ax), -hl, hl); nb = (bo - ax*t1)/wd; rr = length(nb); }
      else { vec2 a1 = (bo - ax*.13)/.15, a2 = (bo + ax*.13)/.15; float l1 = length(a1), l2 = length(a2); rr = min(l1, l2); nb = l1 < l2 ? a1 : a2; }
      float on = smoothstep(1.10, .90, rr); if(k==0){ sp = on; if(on > .0) BN = vec3(transpose(kr)*nb, sqrt(max(1.-rr*rr, 0.))); } else spD = on*(1.-sp);
    }
    col = mix(col, col*vec3(1.05,.8,.62) + vec3(.015,.075,.052), inf*.62*(1.-burst));
    col *= 1. - spD*.25; col += vec3(.05,.42,.30)*spD*(1.-burst)*.8;
    col = mix(col, vec3(.16,1.,.70)*(.10 + .85*max(dot(BN, L),0.)) + pow(max(dot(BN, normalize(L+vec3(0,0,1))),0.),30.)*.5, sp*(1.-burst)*.92);
    col += vec3(1.,.42,.16) * wall * smoothstep(.40,.60,dm) * (1.-burst) * hot * (.8 + .4*sin(uT*11.+id*30.));
    vec3 dead = vec3(.15,.045,.05)*(.45+dif) + vec3(.70,.33,.22)*ring*(.2+dif*.8) + vec3(1.,.34,.10)*hot*(.05 + .13*rag*rag + .24*ring)*(.75+.25*sin(uT*2.+id*20.));
    col = mix(col, dead, crater);
    float fresh = healing * smoothstep(.02,.3,F.r); col = mix(col, vec3(.98,.42,.48)*(.06 + .72*dif)*(.55 + .6*dome) + vec3(1.,.75,.72)*spec*.25, fresh*.62);   // granulation: new cells, pink with new capillaries
    col += vec3(1.,.10,.16) * fresh * smoothstep(.09,.0,abs(vn(p*.0095 + 9.)-.5)) * .16;
    col += vec3(1.,.80,.50) * fibrin * (.05 + .20*dif);
    col = mix(col, vec3(.86,.72,.70)*(.10+.34*dif)*(.6+.5*cg), scar*.5);

    if(oe < 8.){ float la = .5 + 1.6*vn(p*.0009+4.); mat2 cr = mat2(cos(la), -sin(la), sin(la), cos(la)); vec2 cp = cr * (p + 60.*vec2(vn(p*.006), vn(p*.006+13.)));
      float b1 = abs(vn(vec2(cp.x*.0030, cp.y*.021)) - .5), b2 = abs(vn(vec2(cp.x*.0050+8., cp.y*.040+3.)) - .5), cf = smoothstep(.13,.0,b1)*.8 + smoothstep(.10,.0,b2)*.4; cf *= smoothstep(.30,.66,vn(p*.0032+17.)) * (1.-crater) * (1.-org);
      col = mix(col, mix(vec3(.92,.70,.80), hue, .35) * (.08 + .46*dif + .2*rim), clamp(cf,0.,1.)*.42); }
    if(oe > -70. && oe < 90. && bd < -10.){
      float shd = texture(uMap, (p + vec2(-20.,-28.)) / WORLD).z; col *= 1. - .58*smoothstep(-26., 22., shd)*(1.-org);
      col *= mix(1., .50 + .50*smoothstep(2., 74., oe), org);
      if(abs(oe) < 24.){ vec2 og = vec2(texture(uMap, (p+vec2(26.,0.))/WORLD).z - texture(uMap, (p-vec2(26.,0.))/WORLD).z, texture(uMap, (p+vec2(0.,26.))/WORLD).z - texture(uMap, (p-vec2(0.,26.))/WORLD).z); og /= max(length(og), .001);
        float ow = oe + 6.*(vn(p*.018)-.5), ck = clamp(ow/9.5, -1., 1.), cm = smoothstep(10.5, 7., abs(ow)); vec3 CN = normalize(vec3(-og*ck*1.15 + (vec2(vn(p*.05), vn(p*.05+5.))-.5)*.35, sqrt(max(1.-ck*ck,.02)) + .15));
        float cd = max(dot(CN, L), 0.), cs = pow(max(dot(CN, normalize(L+vec3(0,0,1))), 0.), 26.); vec3 cc3 = mix(vec3(.80,.50,.58), hue, .55) * (.80 + .25*vn(vec2(dot(p, vec2(-og.y, og.x))*.035, ow*.3)));
        col = mix(col, cc3*(.05 + .62*cd) + vec3(1.)*cs*.20, cm*(1. - .75*crater)); } }
    // --- a second, deeper layer showing between the cells ---
    vec2 pd = uCam + (p-uCam)*1.32 + 900.; float e2, i3; vec2 c3; vor(pd/96., e2, c3, i3);
    col += hue * smoothstep(.0,.35,e2) * .035 * i3 * (1. + wall*2. + crater*2.);

    // --- vessels: a round tube, shaded inside and out ---
    float L1 = texture(uMap, (p+vec2(${TX}.,0.))/WORLD).y - texture(uMap, (p-vec2(${TX}.,0.))/WORLD).y, L2 = texture(uMap, (p+vec2(0.,${TX}.))/WORLD).y - texture(uMap, (p-vec2(0.,${TX}.))/WORLD).y;
    vec2 vn2 = vec2(L1, L2); float vl = length(vn2); vn2 = vl > .001 ? vn2/vl : vec2(0.,1.); vec2 tn = vec2(-vn2.y, vn2.x);
    float dep = clamp(-vd/70., 0., 1.);
    if(vd < 26. && bd < 0.){
      col *= mix(1., .35 + .65*smoothstep(0., 60., vd), .8);
      vec3 VN = normalize(vec3(vn2 * (1. - dep), .35 + dep));
      float vdif = max(dot(-VN*vec3(1,1,-1), L), 0.);
      float sd2 = dot(vn2, vec2(.62,.78)) > 0. ? 0. : 17., al = m.w; float st = vn(vec2(al*.0065 - uT*1.3, vd*.050 + sd2)) * .6 + vn(vec2(al*.016 - uT*2.6, vd*.11 + 5. + sd2)) * .4;
      vec3 lum2 = vec3(.50,.045,.085)*(.20 + .75*vdif) * (.55+.9*st) * (1. + .45*pulse) + vec3(1.,.22,.25)*pow(1.-dep, 3.)*.16;
      lum2 = mix(lum2, lum2*vec3(.55,.40,.52), smoothstep(.15,.9,dep)*.55);                 // deeper in the middle
      if(vd < -8.) for(int k=0;k<2;k++){ float fk = float(k); vec2 g1 = vec2((al - uT*(95.+45.*fk))/(31.-6.*fk), (vd + sd2*3.)/(25.-4.*fk) + fk*.5), gi = floor(g1), h3 = h2(gi + fk*7.); vec2 go = (fract(g1) - .5 - (h3-.5)*.34) * mat2(cos(h3.x*3.), -sin(h3.x*3.), sin(h3.x*3.), cos(h3.x*3.)); go.y *= 1. + 1.5*h3.y; float gl2 = length(go)/.33;
        lum2 = mix(lum2, vec3(.44,.035,.06)*(.30 + .75*smoothstep(1.,.45,gl2)*smoothstep(.0,.55,gl2) + .25*(1.-dep)), smoothstep(1.12,.80,gl2)*step(.28,h3.x)*(.62 - .22*fk)*smoothstep(-8.,-20.,vd)); }
      lum2 += vec3(1.,.55,.50)*pow(max(dot(normalize(vec3(-vn2*(1.-dep)*.9, .55 + dep*.4)), normalize(L+vec3(0.,0.,1.))), 0.), 22.)*.13*(.6+.8*st);     // light along the wet curve of the tube
      col = mix(col, lum2, smoothstep(2., -5., vd));
      float wl = smoothstep(24., 15., vd) * smoothstep(-7., 1., vd); float wu = m.w/38. + sd2, wf = fract(wu), wq = sqrt(max(1.-pow(abs(wf-.5)*2.,6.),0.))*2.2 - 1.2 + .8*(h1(vec2(floor(wu), sd2))-.5); float wnu = smoothstep(1.,.6,length(vec2((wf-.5)*3.2, (vd-9.)/5.)));
      vec3 WN = normalize(vec3(vn2*(vd-9.)/9., .7)); float wdif = max(dot(WN, L), 0.);
      col = mix(col, vec3(.95,.36,.42)*(.13+.62*wdif)*(.88+.14*wq) + vec3(1.)*pow(wdif,14.)*.24 - vec3(.10,.06,.0)*wnu*(.3+.7*wdif), wl);
      col += vec3(.55,.05,.07) * exp(-max(vd-20.,0.)/16.) * step(18.,vd) * .10 * (1. + pulse);
    }
    // --- drug front: spreads along the vessels and soaks outwards ---
    // the front is brightest in the blood; behind it the level soaks outwards and fades until the next dose
    for(int i=0;i<4;i++){ if(uDose[i].y <= 0.) continue; float k = uDose[i].x - m.w; if(k < -700.) continue; float band = exp(-k*k/36000.) + .30*smoothstep(0.,200.,k)*exp(-max(k,0.)/3200.);
      float soak = vd < 0. ? 1.25 : exp(-vd/170.); col += vec3(.62,.28,1.) * band * soak * (.35+.65*vn(p*.02+uT)) * uDose[i].y; }
    // --- light from the bacteria themselves ---
    float ds = length(p-uSw); col += (col*.9 + .010) * vec3(.75,1.,.92) * exp(-ds*ds/62000.);
    for(int i=0;i<6;i++){ if(uB[i].z<=0.) continue; float d = length(p-uB[i].xy)/(120.+uB[i].z*2.1); col += (col*.8+.012) * vec3(.7,1.,.85) * .7 * exp(-d*d) * (.8+.2*sin(uT*1.6+float(i))); }
    // --- sepsis: vessels leak into the tissue around them, and the skin mottles ---
    if(uSep > .01){ float seep = exp(-max(vd,0.)/(60.+150.*uSep)) * smoothstep(-4., 14., vd), lace = 1. - smoothstep(.0,.16, abs(vn(p*.0075 + fbm(p*.004)*3.)-.5));
      col += vec3(.62,.05,.09) * seep * uSep * (.42 + .5*fbm(p*.02 - uT*.05)) * (1. + .5*pulse);
      col = mix(col, vec3(dot(col, vec3(.4,.45,.15))) * vec3(.92,.62,.88) + vec3(.05,.0,.035)*lace, uSep*.62*(.40 + .60*lace)); }
    // --- the edge of the body ---
    float skin = smoothstep(-46., -20., bd) * smoothstep(4., -4., bd);
    col = mix(col, mix(vec3(.95,.56,.48), vec3(1.,.86,.70), smoothstep(-24.,-8.,bd))*(.10 + .22*vn(vec2(p.x*.05+p.y*.05, bd*.2)) + .20*smoothstep(.55,1.,sin(bd*.75 + 5.*vn(p*.016) + 2.*vn(p*.06)))*smoothstep(-34.,-10.,bd)) , skin*.85);
    col += vec3(.45,.75,1.) * exp(-bd*bd/260.) * .28;
    vec3 outc = vec3(.010,.014,.032) + vec3(.02,.035,.07)*fbm(p*.002+uT*.01) + vec3(.10,.2,.34)*exp(-max(bd,0.)/90.)*.35;
    col = mix(col, outc, smoothstep(-2., 4., bd));
    // a shaft of light through the section
    float shaft = smoothstep(.45,.95, vn(vec2(dot(p, vec2(.80,-.60))*.0021 + uT*.012, dot(p, vec2(.60,.80))*.00035))); col += (col*.55 + vec3(.012,.020,.034)) * shaft * .55;
    // --- mood ---
    col = mix(col, col*vec3(1.22,.86,.82), uSick*.5);
    vec2 v = px / uRes; col *= 1. - dot(v,v)*.95; col = max(col, 0.) * .70; col = (col*(2.2*col+.16)) / (col*(1.75*col+.85)+.13); col = pow(col, vec3(.90)); float lm = dot(col, vec3(.3,.6,.1)); col = mix(vec3(lm), col, 1.10) + vec3(-.004,.0,.012)*(1.-lm);
    col += (h1(gl_FragCoord.xy + fract(uT)) - .5) * .012;
    o = vec4(col, 1.);
  }`;

  const SVS = `#version 300 es
  in vec2 q; in vec4 a0, a1, a2; in float a3; uniform vec2 uRes, uCam; uniform float uZ;
  out vec2 v; flat out vec4 A, K; flat out float P, Rt;
  void main(){
    vec2 s = a1.xy; float pad = (a1.z == 0. || a1.z == 1. || a1.z == 2.) ? 1.28 : 1.; vec2 c = q * s * pad; float cs = cos(a0.w), sn = sin(a0.w);
    vec2 w = vec2(c.x*cs - c.y*sn, c.x*sn + c.y*cs);
    vec2 r = (a0.xy - uCam) * (1. + a0.z) + w * (1. + a0.z*.9);
    gl_Position = vec4(r * uZ * 2. / uRes * vec2(1., -1.), 0., 1.);
    v = q * pad; A = a1; K = a2; P = a3; Rt = a0.w;
  }`;
  const SFS = `#version 300 es
  precision highp float; in vec2 v; flat in vec4 A, K; flat in float P, Rt; uniform float uT; out vec4 o;
  float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
  const vec3 LW = vec3(-.52,-.66,.60);
  vec3 lit(){ float c = cos(Rt), s = sin(Rt); return normalize(vec3(LW.x*c + LW.y*s, -LW.x*s + LW.y*c, LW.z)); }
  vec4 solid(vec3 N, vec3 c, float amb, float sp){ vec3 L = lit(); float d = max(dot(N,L),0.), r = pow(1.-N.z, 2.2); return vec4(c*(amb + .95*d) + c*r*.55 + vec3(1.)*pow(max(dot(N,normalize(L+vec3(0,0,1))),0.), 38.)*sp, 1.); }
  void main(){
    int k = int(A.z + .5); vec2 s = A.xy; float sd = A.w, r = length(v), a = K.a; vec4 c = vec4(0.);
    float aa = fwidth(r) * 1.2 + .001;
    if(k==0){                                                  // a bacterium: a lit capsule
      vec2 p = v * s; float R = s.y, hl = max(s.x - R, 0.); vec2 d = p - vec2(clamp(p.x, -hl, hl), 0.); float q = length(d) / R;
      float w = fwidth(q); float in1 = smoothstep(1.+w, 1.-w, q);
      vec3 N = vec3(d/R, sqrt(max(1.-q*q, 0.))); vec4 m = solid(N, K.rgb, .20, .75);
      float dna = smoothstep(.62,.2,length(vec2(p.x/max(s.x,1.)*1.15, p.y/R))) ; m.rgb += K.rgb*dna*.35 + vec3(.5,.9,1.)*dna*.10;
      if(P > .02){ vec2 g = p/3.9 + sd*7., ic = floor(g), fc = fract(g) - .5; float b = smoothstep(.46,.26,length(fc)) * step(h1(ic + 3.7), P*.8);   // beads of C3b
        m.rgb = mix(m.rgb, vec3(1.,.84,.34)*(.75 + .8*smoothstep(.3,.0,length(fc+.12))), b); }
      float halo = smoothstep(1.28,.95,q) * (1.-in1) * .13;
      c = vec4(m.rgb*in1 + K.rgb*halo, in1 + halo*.6);
    } else if(k==1||k==2){                                     // a phagocyte
      float th = atan(v.y, v.x), big = k==2 ? .17 : .11;
      float R = .90 + big*(vn(vec2(th*1.7+sd*9., uT*1.3+sd))-.5)*2. + (k==2 ? .05*sin(th*9.+uT*2.+sd) : 0.);
      if(P>0.) R += .10*max(0., cos(th));
      float q = r/R, w = fwidth(q); float in1 = smoothstep(1.+w, 1.-w, q);
      float bump = vn(v*7.+sd*13.+uT*.3)*.5; vec3 N = normalize(vec3(v*1.05 + (vec2(vn(v*6.+sd), vn(v*6.+9.+sd))-.5)*.55, sqrt(max(1.-q*q,0.))*.9+.12));
      vec4 m = solid(N, K.rgb, .16, .5); m.rgb *= .72 + bump*.55;
      float gr = smoothstep(.72,.86,vn(v*15.+sd*5.+uT*.6)); m.rgb += K.rgb*gr*.30;
      float n1; if(k==1){ vec2 a1 = vec2(-.30,-.14), a2 = vec2(.02,.20), a3 = vec2(.33,-.10); n1 = min(min(length(v-a1),length(v-a2)),length(v-a3))/.27; n1 = min(n1, abs(length(v-vec2(.02,-.38))-.52)/.10 + step(.05,v.y-.12)*0. + step(.42,abs(v.x))*9. + step(v.y,-.12)*9.); }
      else n1 = max(length(v-vec2(-.08,0.))/.46, 1.6 - length(v-vec2(-.46,.02))/.30);
      float nn = smoothstep(1.05,.85,n1); m.rgb = mix(m.rgb, vec3(.36,.12,.52)*(.45+.9*max(dot(N,lit()),0.)) + vec3(.35,.2,.5)*pow(max(1.-n1,0.),.5)*.3, nn*.85);
      if(P>.5){ float g = smoothstep(.17,.11,length(v-vec2(.42,.28))) + smoothstep(.15,.09,length(v-vec2(.18,-.50))); m.rgb = mix(m.rgb, vec3(.2,1.,.7), clamp(g,0.,1.)); }
      float halo = exp(-max(q-1.,0.)*7.)*(1.-in1)*.30*smoothstep(1.28,1.0,r);
      c = vec4(m.rgb*in1 + K.rgb*halo, in1*.96 + halo*.2);
    } else if(k==3){                                           // red cell, tumbling
      float t = .55 + .45*sin(uT*1.4 + sd*40.); vec2 p = vec2(v.x, v.y/max(t,.34)); float q = length(p), w = fwidth(q); float in1 = smoothstep(1.+w,1.-w,q);
      float hh = smoothstep(0.,.62,q)*sqrt(max(1.-q*q*.92,0.)); vec3 N = normalize(vec3(p*(q-.55)*2.1, .75)); vec4 m = solid(N, K.rgb, .20, .35); m.rgb *= .55+.6*hh; c = vec4(m.rgb, 1.)*in1*.95;
    } else if(k==4){ float g = pow(max(1.-r,0.), 2.); c = vec4(K.rgb*g, 0.);
    } else if(k==5){                                           // fibroblast: a spindle pulling itself along
      float w = (1.-v.x*v.x); w *= w; float y = v.y - .22*sin(v.x*3.+uT*1.2+sd)*(1.-abs(v.x)); float q = abs(y)/max(.62*w,.012), f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q)*step(abs(v.x),.98);
      vec3 N = normalize(vec3(v.x*.3, y/max(.62*w,.02), .7)); vec4 m = solid(N, K.rgb, .22, .4); m.rgb = mix(m.rgb, vec3(.45,.24,.55), smoothstep(.20,.13,length(vec2(v.x*.8,y*1.5)))); c = vec4(m.rgb,1.)*in1;
    } else if(k==6){ vec2 p = v; float d = min(abs(p.x) + step(0.,-p.y)*0. + step(p.y,-.05)*9., length(p-vec2(clamp(p.x,-.8,.8), -.05 - abs(clamp(p.x,-.8,.8))*.9))); d = min(d, p.y>-.05 && p.y<.9 ? abs(p.x) : 9.); float f = fwidth(p.x)*1.5; c = vec4(K.rgb,1.)*smoothstep(.17+f,.17-f,d) + vec4(K.rgb*exp(-d*6.)*.4,0.);
    } else if(k==7){ float g = exp(-pow((r-.86)/max(P,.02),2.)); c = vec4(K.rgb*g, g*.15);
    } else if(k==8){                                           // iron crystal, or a plasmid
      if(P<.5){ float th = atan(v.y,v.x)+uT*.5; float R = .62/cos(mod(th,1.0472)-.5236); float q = r/R, f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q); float fc = floor(th/1.0472); vec3 N = normalize(vec3(cos(fc*1.0472+.52-uT*.5),sin(fc*1.0472+.52-uT*.5),.8)); vec4 m = solid(q<.45?vec3(0,0,1):N, K.rgb, .3, .9); c = vec4(m.rgb*in1 + K.rgb*exp(-r*3.)*.30, in1); }
      else { float th = atan(v.y,v.x); float w1 = .70+.10*sin(th*8.+uT*2.), w2 = .70-.10*sin(th*8.+uT*2.); float f = fwidth(r); float g = smoothstep(.055+f,.055-f,abs(r-w1)) + smoothstep(.055+f,.055-f,abs(r-w2)); float rung = smoothstep(.8,1.,cos(th*24.))*step(abs(r-.7),.10*abs(sin(th*8.+uT*2.))); c = vec4(mix(K.rgb,vec3(1.),.25)*clamp(g+rung*.6,0.,1.), clamp(g,0.,1.)) + vec4(K.rgb*exp(-abs(r-.7)*8.)*.35,0.); }
    } else if(k==9){ float R = .8*(.65+.5*vn(v*2.2+sd*17.)), q = r/R, f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q); c = vec4(solid(normalize(vec3(v,max(.2,1.-q))), K.rgb, .3, .4).rgb,1.)*in1;
    } else if(k==10){                                          // a neutrophil's web of DNA
      float th = atan(v.y,v.x), g = 0.; for(int i=0;i<3;i++){ float fi = float(i); g += smoothstep(.055,.0,abs(vn(vec2(th*2.6+fi*4.+sd*9., r*3.+fi*7.))-.5)) * .55; } g += smoothstep(.05,.0,abs(vn(v*4.5+sd*21.+uT*.12)-.5))*.8; g *= smoothstep(1.,.35,r); c = vec4(K.rgb*g, g*.35);
    } else if(k==12){                                          // slime over a colony
      float R = .92 + .06*vn(vec2(atan(v.y,v.x)*2.5+sd, uT*.2)), q = r/R, f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q);
      vec3 N = normalize(vec3(v*.9 + (vec2(vn(v*5.+uT*.12+sd), vn(v*5.+8.-uT*.1))-.5)*.75, sqrt(max(1.-q*q,0.))+.25)); vec3 L = lit(); float sp = pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),46.); float rm = pow(q,5.);
      c = vec4(K.rgb*(.06+.22*max(dot(N,L),0.)+.55*rm) + vec3(1.)*sp*.55, .16+.24*rm)*in1;
    } else if(k==13){ float th = atan(v.y,v.x)+uT*.35, f = fwidth(r); float g = smoothstep(.035+f,.035-f,abs(r-.9))*step(.42,fract(th*2.546)); g += smoothstep(.10,.0,abs(r-.9))*.18; float in1 = smoothstep(.9,.0,r)*.08*(1.+sin(uT*2.5)); if(P>0.) g += smoothstep(.06+f,.06-f,abs(r-.74))*step(fract((atan(v.x,-v.y))/6.2832+.5), P)*1.3; c = vec4(K.rgb*(g+in1), g*.4);
    } else if(k==14){ float th = atan(v.y,v.x); float g = smoothstep(.14,.0,abs(r-.86)); float w = smoothstep(.09,.0,abs(vn(vec2(th*9.,r*18.)+sd)-.5)) + smoothstep(.09,.0,abs(vn(vec2(th*13.+5.,r*11.)+sd)-.5)); c = vec4(K.rgb*g*(.25+w), g*(.3+.4*w));
    } else if(k==15){ float g = smoothstep(1.,.55,r); c = vec4(K.rgb*g*(.7+.5*smoothstep(.5,.95,r)), g*.28);
    } else if(k==16){ float x = v.x*.5+.5; float y = v.y - .55*sin(x*13.-uT*17.+sd*20.)*(.25+x)*.8; float f = fwidth(v.y); float g = smoothstep(.10+f,.10-f,abs(y))*(1.-x*.75); c = vec4(K.rgb*g, g*.6); }
    else if(k==27){                                          // cracks running out through a vessel wall; P is how far
      float th = atan(v.y, v.x), n1 = vn(vec2(r*7.+sd*20., sd*9.))-.5, sp = 0., rr = P*1.02;
      for(int i=0;i<7;i++){ float a = 6.283*(float(i)/7.) + h1(vec2(float(i),sd))*.7, L2 = rr*(.55+.45*h1(vec2(sd,float(i)+3.))), d = abs(mod(th - a - n1*1.5*r + 3.1416, 6.2832) - 3.1416) * r; sp = max(sp, smoothstep(.075*(1.-r/max(L2,.01))+.02, .0, d) * step(r, L2)); }
      float core = smoothstep(.30*P,.0,r); c = vec4(mix(K.rgb, vec3(1.,.93,.80), core)*(sp*1.25 + core*.9*P) + vec3(.9,.06,.10)*exp(-r*r*5.)*P*.6, clamp(sp*.7+core*.5,0.,1.)*.8); c *= smoothstep(1.,.8,r); }
    else if(k==17){                                          // a gloved hand, fingers towards -y
      vec2 p = v; float d = 9.; const float K2 = .055;
      #define SM(b) { float h = clamp(.5 + .5*(b-d)/K2, 0., 1.); d = mix(b, d, h) - K2*h*(1.-h); }
      #define CP(A1,B1,R1) { vec2 pa = p-(A1), ba = (B1)-(A1); float hh = clamp(dot(pa,ba)/dot(ba,ba),0.,1.); float q = length(pa-ba*hh) - mix(R1, (R1)*.80, hh); SM(q) }
      vec2 pb = abs(p-vec2(.0,.30)) - vec2(.24,.20); d = length(max(pb,0.)) + min(max(pb.x,pb.y),0.) - .12;
      float w = .04*sin(uT*1.3); 
      CP(vec2(-.27,.12), vec2(-.42,-.44-w), .092) CP(vec2(-.09,.06), vec2(-.14,-.72+w), .098) CP(vec2(.10,.06), vec2(.14,-.76-w), .098) CP(vec2(.27,.12), vec2(.40,-.56+w), .092) CP(vec2(.28,.42), vec2(.66,.02), .105) CP(vec2(0.,.55), vec2(0.,1.05), .25)
      float f = fwidth(d), in1 = smoothstep(f,-f,d); float t = clamp(-d/.11,0.,1.); float z = sqrt(1.-(1.-t)*(1.-t)); vec2 g = vec2(dFdx(d), dFdy(d)) / max(f,1e-5); 
      vec2 gl2 = normalize(g + 1e-5); float cr = vn(mat2(.8,-.6,.6,.8)*v*11.+sd*7.) - .5;
      vec3 N = normalize(vec3(gl2*vec2(1.,-1.)*(1.-z), z + .15) + vec3(cr*.22, cr*.16, 0.)); vec3 L = normalize(vec3(-.52,-.66,.60)); float df = max(dot(N,L),0.), sp = pow(max(dot(N,normalize(L+vec3(0,0,1))),0.), 26.);
      vec3 b2 = K.rgb*(.16 + .85*df)*(.86+.28*vn(v*6.)) + vec3(.7,.85,1.)*sp*.45 + K.rgb*pow(1.-z,2.)*.35; b2 *= smoothstep(1.02,.62,v.y);
      c = vec4(b2, 1.) * in1 * smoothstep(1.02,.55,v.y);
    } else if(k==20){                                          // a greenbottle larva: blunt breathing end, tapering to the mouth hooks
      float x = v.x, sg = 12.5, ph = x*sg - uT*3.2*(1.-P); float w = .52*pow(clamp((1.-x)*.62,0.,1.),.42)*smoothstep(-1.,-.82,x) + .05; w *= 1. + .055*cos(ph) + .05*sin(uT*2.6+x*3.); float y = v.y - .10*sin(x*2.6+uT*1.7)*(1.-P*.7); float q = abs(y)/max(w,.01), f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q)*step(abs(x),.985);
      vec3 N = normalize(vec3(.42*sin(ph) + .25*x, clamp(y/max(w,.02),-1.,1.), sqrt(max(1.-q*q,0.))+.12)); vec4 m = solid(N, K.rgb, .20, .95); m.rgb *= .66 + .42*smoothstep(-.95,.15,cos(ph)); m.rgb = mix(m.rgb, vec3(.62,.36,.30), .30*smoothstep(.34,.0,abs(y+.02))*vn(v*vec2(9.,3.)+sd));   // the gut shows through
      float hk = smoothstep(.055,.03,length(vec2((x-.90)*.55, abs(y)-.045))); m.rgb = mix(m.rgb, vec3(.07,.03,.02), hk);
      float sp2 = length(vec2(x+.86, (abs(y)-.13)*1.3)); m.rgb = mix(m.rgb, mix(vec3(.30,.12,.05), vec3(.35,1.,.72)*(1.25+.5*sin(uT*9.)), P), smoothstep(.095,.065,sp2)); m.rgb += vec3(.2,1.,.65)*P*exp(-sp2*5.)*.9;
      c = vec4(m.rgb,1.)*in1;
    } else if(k==21){                                          // a tailed phage, legs down
      vec2 p = v; vec2 h = p - vec2(0.,-.48); float th = atan(h.y,h.x)+.5236; float R = .36/cos(mod(th,1.0472)-.5236); float q = length(h*vec2(1.,.86))/R, f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q); float fc = floor(th/1.0472)*1.0472; vec3 N = normalize(vec3(cos(fc),sin(fc),.9)); vec4 m = solid(q<.5?vec3(0,0,1):N, K.rgb, .28, .9);
      float fx = fwidth(p.x)*1.4; float tl = smoothstep(.085+fx,.085-fx,abs(p.x))*step(-.16,p.y)*step(p.y,.46); vec4 t2 = solid(vec3(clamp(p.x/.085,-1.,1.),0.,.6), K.rgb*(.65+.35*sin(p.y*70.)), .3, .5);
      vec2 a = vec2(abs(p.x), p.y); float g = 9.; for(int i=0;i<2;i++){ float kx = i==0?.52:.30; vec2 A1 = vec2(.05,.44), B1 = vec2(kx, .16+.05*sin(uT*7.+sd*9.)), C1 = vec2(kx+.12,.92); vec2 pa=a-A1, ba=B1-A1; g = min(g, length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))); pa=a-B1; ba=C1-B1; g = min(g, length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))); }
      float lg = smoothstep(.035+fx,.035-fx,g), bp = smoothstep(.06+fx,.06-fx,length(max(abs(p-vec2(0.,.48))-vec2(.15,.02),0.)));
      c = vec4(K.rgb*.8,1.)*lg; c = mix(c, t2, tl); c = mix(c, vec4(K.rgb,1.)*1., bp); c = mix(c, m, in1); c.rgb += K.rgb*exp(-length(h)*3.2)*.25*(1.-c.a);
    } else if(k==22){                                          // a scalpel, tip at the top
      vec2 p = v*vec2(.30,1.); float f = fwidth(p.y)*1.5; float t = clamp((p.y+1.)/.52,0.,1.); float bw = .085*pow(t,.55); float bl = smoothstep(f,-f, max(abs(p.x-.02*(1.-t))-bw, max(-1.-p.y, p.y+.46))); float hd = smoothstep(f,-f, length(max(abs(p-vec2(0.,.28))-vec2(.035,.72),0.))-.035);
      vec3 st = mix(vec3(.55,.62,.72), vec3(1.), smoothstep(-.02,.05,p.x)*.7) * (.55 + .5*smoothstep(.2,.8,vn(vec2(p.x*60.,p.y*5.)))); vec3 b1 = st*(.8+.6*smoothstep(.02,.0,abs(p.x-bw*.55))); float rg = .72+.28*step(.5,fract(p.y*13.))*step(-.2,p.y)*step(p.y,.35); vec3 h2 = vec3(.50,.56,.66)*rg*(.35+1.1*sqrt(max(1.-pow(p.x/.075,2.),0.)))*(1.+.5*smoothstep(.0,-.05,p.x));
      c = vec4(h2,1.)*hd; c = mix(c, vec4(b1,1.), bl); c.rgb += vec3(.6,.85,1.)*exp(-length((p-vec2(0.,-1.))*vec2(1.,1.))*16.)*.6*P;
    } else if(k==23){                                          // a giant cell: many macrophages fused, nuclei in a horseshoe
      float th = atan(v.y,v.x); float R = .88 + .10*(vn(vec2(th*2.2+sd*9., uT*1.0+sd))-.5)*2. + .045*sin(th*13.+uT*2.2) - .10*P*sin(uT*17.+th*5.); float q = r/R, f = fwidth(q); float in1 = smoothstep(1.+f,1.-f,q);
      vec3 N = normalize(vec3(v*.95 + (vec2(vn(v*7.+sd+uT*.2), vn(v*7.+9.+sd))-.5)*.62, sqrt(max(1.-q*q,0.))*.8+.16)); vec4 m = solid(N, K.rgb, .15, .55); m.rgb *= .62+.62*vn(v*9.+sd*5.+uT*.25); m.rgb += K.rgb*smoothstep(.74,.86,vn(v*17.+sd+uT*.5))*.35;
      for(int i=0;i<11;i++){ float fi = float(i), an = -2.35 + fi*.47 + 1.57*0.; vec2 ct = vec2(cos(an),sin(an))*(.58+.05*sin(fi*2.3+uT*.6)); vec2 d = v-ct; float nq = length(d*vec2(1.,1.12))/.145; float nf = fwidth(nq); vec3 NN = vec3(d/.145, sqrt(max(1.-nq*nq,0.))); vec4 n2 = solid(NN, vec3(.44,.15,.62), .25, .5); m.rgb = mix(m.rgb, n2.rgb*(.75+.5*vn(d*30.)), smoothstep(1.+nf,1.-nf,nq)*.95); }
      m.rgb = mix(m.rgb, m.rgb*vec3(1.5,.9,.4)+vec3(.20,.08,0.), P*.6); float halo = exp(-max(q-1.,0.)*7.)*(1.-in1)*.35*smoothstep(1.2,1.0,r); c = vec4(m.rgb*in1 + K.rgb*halo, in1*.97 + halo*.2);
    } else if(k==25){                                          // a plasma cell: off-centre nucleus like a clock face, pale zone beside it
      vec2 p = v*vec2(1.,1.14); float th = atan(p.y,p.x); float R = .88+.05*sin(th*3.+uT)+.04*(vn(vec2(th*3.,uT))-.5); float q = length(p)/R, f = fwidth(q), in1 = smoothstep(1.+f,1.-f,q); vec3 N = normalize(vec3(p + (vec2(vn(v*8.+sd), vn(v*8.+4.))-.5)*.35, sqrt(max(1.-q*q,0.))+.1)); vec4 m = solid(N, K.rgb, .18, .6);
      m.rgb = mix(m.rgb, m.rgb*1.15+vec3(.16,.14,.20), smoothstep(.34,.05,length(v-vec2(.06,-.02)))); m.rgb *= .85+.25*sin(length(v-vec2(-.34,.1))*46.)*smoothstep(.4,.6,length(v-vec2(-.34,.1)));
      vec2 d = v-vec2(-.34,.10); float nq = length(d)/.36, nf = fwidth(nq); vec4 n2 = solid(vec3(d/.36, sqrt(max(1.-nq*nq,0.))), vec3(.50,.17,.66), .25, .6); float ck = smoothstep(.35,.9,cos(atan(d.y,d.x)*8.))*smoothstep(.25,.7,nq); n2.rgb = mix(n2.rgb, n2.rgb*.32, ck); m.rgb = mix(m.rgb, n2.rgb, smoothstep(1.+nf,1.-nf,nq));
      float halo = exp(-max(q-1.,0.)*6.)*(1.-in1)*(.3+.5*P)*smoothstep(1.,.9,r); c = vec4(m.rgb*in1 + K.rgb*halo, in1 + halo*.2);
    } else if(k==24){                                          // a band of light (P 0), or a marked line (P 1)
      float y = abs(v.y); float g = P < .5 ? pow(1.-y,2.)*.55 + smoothstep(.06,.0,y) : smoothstep(.30,.12,y)*step(.42,fract(v.x*A.x/46.-uT*1.5)) + pow(1.-y,3.)*.30; g *= smoothstep(1.,.96,abs(v.x)); c = vec4(K.rgb*g, P < .5 ? 0. : g*.4);
    } else if(k==26){                                          // a drain, open end at the top, side holes behind it
      float x = abs(v.x), f = fwidth(v.x)*1.4; float body = smoothstep(.80+f,.80-f,x)*smoothstep(-1.,-.985,v.y); vec3 N = vec3(clamp(v.x/.8,-1.,1.),0.,sqrt(max(1.-v.x*v.x/.64,0.))); vec4 m = solid(N, K.rgb, .18, 1.); m.rgb = mix(m.rgb*.55, m.rgb*1.35, smoothstep(.50,.75,x));
      float fl = vn(vec2(v.x*4., v.y*14.-uT*5.*(1.-P))); m.rgb += vec3(.75,.42,.18)*fl*.45*smoothstep(.62,.4,x); float hl = 9.; for(int i=0;i<4;i++) hl = min(hl, length((v-vec2(i%2==0?.34:-.34, -.72+float(i)*.34))*vec2(1.,A.y/A.x))); m.rgb = mix(m.rgb, vec3(.05,.015,.02), smoothstep(.27,.20,hl)); float mo = smoothstep(.10,.0,abs(v.y+.95)); m.rgb = mix(m.rgb, vec3(1.,1.,.95), mo*.45); m.rgb = mix(m.rgb, vec3(.5,.20,.10)*(.5+fl), P*.7*step(x,.62)); c = vec4(m.rgb,1.)*body*smoothstep(1.,.75,v.y);
    } else if(k==18){                                          // a droplet, with passengers
      float q = r, f = fwidth(q), in1 = smoothstep(1.,1.-f*1.5,q); vec3 N = vec3(v, sqrt(max(1.-q*q,0.))); vec3 L = lit(); float rm = pow(q,3.5), sp = pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),50.), cau = pow(max(dot(N.xy,-L.xy),0.)*q,2.);
      float g = 0.; for(int i=0;i<3;i++){ float fi = float(i)+sd*9.; g += smoothstep(.21,.14,length(v-vec2(cos(fi*2.1),sin(fi*2.1))*.42)); }
      c = vec4(K.rgb*(.16+1.0*rm+.8*cau) + vec3(1.)*sp*.9 + vec3(.2,1.,.7)*min(g,1.)*.75*P, .16+.35*rm+.55*min(g,1.)*P)*in1;
    } else if(k==28){                                          // a membrane attack complex from above; P is how much of the ring is built
      float th = atan(v.y, v.x), fw = fwidth(r)*1.3, seg = (th + 3.1416)/6.2832, sub = .5 + .5*cos(seg*6.2832*12.); float ringw = smoothstep(.27+fw,.27-fw, abs(r-.66) + .05*(1.-sub)) * step(seg, P);
      float hole = smoothstep(.44+fw,.44-fw,r) * smoothstep(.75,1.,P); vec3 N = vec3(v/max(r,.01)*clamp((r-.66)/.27,-1.,1.), .6); float dl = max(dot(normalize(N), lit()), 0.);
      c = vec4(mix(K.rgb*(.35 + .9*dl)*(.72+.28*sub), vec3(.10,.0,.03), hole), max(ringw, hole)); c.rgb *= c.a;
    } else if(k==19){ c = vec4(0.,0.,0., pow(max(1.-r,0.),1.4)); }
    o = c * a; if(k==4||k==7) o.a = c.a * a;
    if(o.a < .002 && dot(o.rgb,o.rgb) < 1e-6) discard;
  }`;

  function make(cv) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Shader: ' + gl.getShaderInfoLog(x)); return x; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; };
    const bg = prog(BVS, BFS), sp = prog(SVS, SFS);
    // the glow: everything is drawn to a picture first, its bright parts are blurred and added back
    const PV = `#version 300 es
    in vec2 q; out vec2 t; void main(){ t = q*.5+.5; gl_Position = vec4(q,0.,1.); }`;
    const blur = prog(PV, `#version 300 es
    precision highp float; in vec2 t; uniform sampler2D uS; uniform vec2 uD; uniform float uCut; out vec4 o;
    vec3 g(vec2 p){ vec3 c = texture(uS,p).rgb; if(uCut > 0.){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(uCut, 1., l); } return c; }
    void main(){ vec3 c = g(t)*.227; for(int i=1;i<5;i++){ float f = float(i), w = i==1?.1945:i==2?.1216:i==3?.0541:.0162; c += (g(t+uD*f)+g(t-uD*f))*w; } o = vec4(c,1.); }`);
    const fin = prog(PV, `#version 300 es
    precision highp float; in vec2 t; uniform sampler2D uS, uB1, uB2; uniform vec2 uPx; uniform float uHurt, uSep; out vec4 o;
    float L(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
    void main(){
      vec3 m = texture(uS,t).rgb, a = texture(uS,t+uPx*vec2(-1,-1)*.75).rgb, b = texture(uS,t+uPx*vec2(1,-1)*.75).rgb, c = texture(uS,t+uPx*vec2(-1,1)*.75).rgb, d = texture(uS,t+uPx*vec2(1,1)*.75).rgb;
      float la=L(a), lb=L(b), lc=L(c), ld=L(d), lm=L(m), lo=min(lm,min(min(la,lb),min(lc,ld))), hi=max(lm,max(max(la,lb),max(lc,ld)));
      vec3 col = m;
      if(hi-lo > .055){ vec2 dir = vec2(-((la+lb)-(lc+ld)), (la+lc)-(lb+ld)); dir = clamp(dir/(min(abs(dir.x),abs(dir.y))+.06), -6., 6.)*uPx;   // smooth along edges
        vec3 r1 = .5*(texture(uS,t+dir*(1./3.-.5)).rgb+texture(uS,t+dir*(2./3.-.5)).rgb), r2 = r1*.5+.25*(texture(uS,t-dir*.5).rgb+texture(uS,t+dir*.5).rgb); float l2=L(r2); col = (l2<lo||l2>hi)?r1:r2; }
      vec3 g1 = texture(uB1,t).rgb, g2 = texture(uB2,t).rgb; vec3 gl = g1*.34 + g2*.46;
      col = 1. - (1.-col)*(1.-min(gl,vec3(1.))*.85);
      vec2 v = t-.5; float rim = smoothstep(.30,.72,length(v*vec2(1.,.92)));
      if(rim > .01){ float R2 = rim*(3.+7.*uSep); vec3 bz = vec3(0.); for(int i=0;i<6;i++){ float a = float(i)*1.047+.4; bz += texture(uS, t + vec2(cos(a),sin(a))*uPx*R2*(i%2==0?1.:.55)).rgb; } col = mix(col, bz/6. + gl*.35, rim*.85); }   // the lens is only sharp in the middle
      col *= mix(vec3(1.), vec3(1.05,.55,.55), uHurt*smoothstep(.25,.72,length(v)));
      o = vec4(col,1.); }`);
    const mk = u => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, f, u, w: 0, h: 0 }; };
    const FB = [3, 4, 5, 6, 7].map(mk);
    const fit = (b, w, h) => { if (b.w === w && b.h === h) return; b.w = w; b.h = h; gl.activeTexture(gl.TEXTURE0 + b.u); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0); };
    const MV = ['heart', 'lungL', 'lungR', 'gut'].map(id => M.ORGANS.find(o => o.id === id));
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vb = gl.createVertexArray(); gl.bindVertexArray(vb); let l = gl.getAttribLocation(bg.p, 'q'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const vp = [blur, fin].map(P => { const a = gl.createVertexArray(); gl.bindVertexArray(a); const k = gl.getAttribLocation(P.p, 'q'); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 2, gl.FLOAT, false, 0, 0); return a; });
    const pass = (src, dst, dx, dy, cut) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); gl.uniform1i(blur.u.uS, src.u); gl.uniform2f(blur.u.uD, dx, dy); gl.uniform1f(blur.u.uCut, cut || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const MAXI = 2600, ST = 13, data = new Float32Array(MAXI * ST), ib = gl.createBuffer();
    const vs = gl.createVertexArray(); gl.bindVertexArray(vs); l = gl.getAttribLocation(sp.p, 'q'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [['a0', 4, 0], ['a1', 4, 4], ['a2', 4, 8], ['a3', 1, 12]].forEach(([n, z, off]) => { const k = gl.getAttribLocation(sp.p, n); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, z, gl.FLOAT, false, ST * 4, off * 4); gl.vertexAttribDivisor(k, 1); });
    const tex = (unit, w, h, d, lin) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const A = new Float32Array(TW * TH * 4), H = new Float32Array(TW * TH * 4);
    for (let j = 0, k = 0; j < TH; j++) for (let i = 0; i < TW; i++, k += 4) {
      const x = (i + .5) * TX, y = (j + .5) * TX, b = M.bodyD(x, y);
      A[k] = b; A[k + 2] = -400; H[k] = .6; H[k + 1] = .42; H[k + 2] = .78;
      if (b < 60) { const v = M.vesselAt(x, y); A[k + 1] = v.d; A[k + 3] = v.dist; } else A[k + 1] = 999;
      for (const o of M.ORGANS) { const d = (1 - hyp((x - o.x) / o.rx, (y - o.y) / o.ry)) * Math.min(o.rx, o.ry); if (d > A[k + 2]) { A[k + 2] = d; if (d > -60) { H[k] = o.hue[0]; H[k + 1] = o.hue[1]; H[k + 2] = o.hue[2]; H[k + 3] = LOOKS.indexOf(o.look); } } }
    }
    tex(0, TW, TH, A, true); tex(1, TW, TH, H, true);
    const fd = new Float32Array(C.GW * C.GH * 4), ft = tex(2, C.GW, C.GH, fd, true); let fT = 0;
    let n = 0;
    const put = (kind, x, y, w, h, rot, c, a, seed, p, z) => { if (n >= MAXI) return; const k = n++ * ST; data[k] = x; data[k + 1] = y; data[k + 2] = z || 0; data[k + 3] = rot || 0; data[k + 4] = w; data[k + 5] = h; data[k + 6] = kind; data[k + 7] = seed || 0; data[k + 8] = c[0]; data[k + 9] = c[1]; data[k + 10] = c[2]; data[k + 11] = a === undefined ? 1 : a; data[k + 12] = p || 0; };
    return {
      put, gl, begin() { n = 0; },
      draw(s, V, T) {
        const w = cv.width, h = cv.height, near = C.live(s).map(b => { const o = M.NICHE[b.id]; return [o.x, o.y, Math.max(b.n, 14), hyp(o.x - V.x, o.y - V.y)]; }).sort((a, b) => a[3] - b[3]).slice(0, 6);
        if (T - fT > .1 || T < fT) { fT = T; for (let i = 0, k = 0; i < s.dmg.length; i++, k += 4) { fd[k] = s.dmg[i]; fd[k + 1] = s.gran[i]; fd[k + 2] = s.scar[i]; fd[k + 3] = s.hot[i]; } gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ft); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, C.GW, C.GH, gl.RGBA, gl.FLOAT, fd); }
        const w4 = Math.max(1, w >> 2), h4 = Math.max(1, h >> 2), wb = Math.max(1, w >> 4), hb = Math.max(1, h >> 4);
        fit(FB[0], w, h); fit(FB[1], w4, h4); fit(FB[2], w4, h4); fit(FB[3], wb, hb); fit(FB[4], wb, hb); gl.bindFramebuffer(gl.FRAMEBUFFER, FB[0].f);
        gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(bg.p); gl.bindVertexArray(vb); const u = bg.u;
        gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uCam, V.x, V.y); gl.uniform1f(u.uZ, V.z * w / V.w); gl.uniform1f(u.uT, T % 900); gl.uniform2f(u.uSw, s.sw.down > 0 ? -9999 : s.sw.x, s.sw.y);
        const ds = new Float32Array(8); s.doses.slice(-4).forEach((f, i) => { const r = C.doseAt(f).reach; if (r >= 0) { ds[i * 2] = r; ds[i * 2 + 1] = Math.max(0, 1 - r / 9500) * Math.min(1.15, .55 + C.gap(f.d) / 60); } }); gl.uniform2fv(u.uDose, ds); gl.uniform1f(u.uSick, s.sick || 0); gl.uniform1f(u.uSep, s.sep || 0);
        const B = new Float32Array(24); near.forEach((b, i) => { B[i * 4] = b[0]; B[i * 4 + 1] = b[1]; B[i * 4 + 2] = b[2]; }); gl.uniform4fv(u.uB, B);
        gl.uniform4fv(u.uMv, MV.flatMap(o => [o.x, o.y, o.rx, o.ry])); const mo = V.still ? 0 : 1; gl.uniform4f(u.uAm, .055 * mo, .030 * mo, .030 * mo, 9 * mo); gl.uniform1f(u.uBeat, V.beat || 0); gl.uniform1f(u.uBreath, V.breath || 0); gl.uniform1f(u.uKind, { saureus: 0, sepi: 0, ecoli: 1, paer: 2, spneumo: 3 }[s.org]);
        gl.uniform1i(u.uMap, 0); gl.uniform1i(u.uHue, 1); gl.uniform1i(u.uField, 2);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(sp.p); gl.bindVertexArray(vs); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * ST);
        gl.uniform2f(sp.u.uRes, w, h); gl.uniform2f(sp.u.uCam, V.x, V.y); gl.uniform1f(sp.u.uZ, V.z * w / V.w); gl.uniform1f(sp.u.uT, T % 900);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND); gl.useProgram(blur.p); gl.bindVertexArray(vp[0]);
        pass(FB[0], FB[1], 1.5 / w4, 0, .64); pass(FB[1], FB[2], 0, 1.5 / h4); pass(FB[2], FB[3], 1.6 / wb, 0); pass(FB[3], FB[4], 0, 1.6 / hb);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(fin.p); gl.bindVertexArray(vp[1]);
        gl.uniform1i(fin.u.uS, 3); gl.uniform1i(fin.u.uB1, 5); gl.uniform1i(fin.u.uB2, 7); gl.uniform2f(fin.u.uPx, 1 / w, 1 / h); gl.uniform1f(fin.u.uSep, s.sep || 0); gl.uniform1f(fin.u.uHurt, Math.max(Math.max(0, (s.sick || 0) - .5) * 1.4, Math.max(0, (s.sep || 0) - .35) * (1.0 + .35 * Math.sin((V.beat || 0) * 6.283))));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  // Without WebGL 2 the game still plays, drawn flat.
  function makeFlat(cv) {
    const g = cv.getContext('2d'), list = [], css = (c, a) => `rgba(${c.map(v => Math.min(255, Math.round(v * 255))).join()},${a})`;
    return {
      flat: true, begin() { list.length = 0; }, put(...a) { if (a[0] !== 4 && a[0] !== 15 && a[0] !== 10 && a[0] !== 19 && a[0] !== 27) list.push(a); },
      draw(s, V) {
        const k = V.z * cv.width / V.w; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#05070f'; g.fillRect(0, 0, cv.width, cv.height);
        g.setTransform(k, 0, 0, k, cv.width / 2 - V.x * k, cv.height / 2 - V.y * k); g.lineCap = 'round';
        for (const l of M.LIMBS) { g.strokeStyle = '#1c1230'; g.lineWidth = l[4] * 2; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2] + .1, l[3]); g.stroke(); }
        for (const o of M.ORGANS) { g.fillStyle = css(o.hue, .2); g.beginPath(); g.ellipse(o.x, o.y, o.rx, o.ry, 0, 0, 7); g.fill(); }
        for (const v of M.SEGS) { g.strokeStyle = '#5c0f22'; g.lineWidth = v.r * 2; g.beginPath(); g.moveTo(v.x1, v.y1); g.lineTo(v.x2, v.y2); g.stroke(); }
        for (let i = 0; i < s.dmg.length; i++) if (s.dmg[i] > .1) { g.fillStyle = s.gran[i] > .3 ? 'rgba(255,210,120,.25)' : `rgba(255,110,40,${s.dmg[i] * .35})`; g.fillRect((i % C.GW) * C.CELL, Math.floor(i / C.GW) * C.CELL, C.CELL, C.CELL); }
        for (const a of list) { g.save(); g.translate(a[1], a[2]); g.rotate(a[5]); g.beginPath(); g.ellipse(0, 0, a[3], a[4], 0, 0, 7); if (a[0] === 17) { g.fillStyle = css(a[6], a[7]); g.fillRect(-a[3] * .4, -a[4] * .1, a[3] * .8, a[4] * .9); for (let i = 0; i < 4; i++) g.fillRect(a[3] * (-.4 + i * .21), -a[4] * .7, a[3] * .16, a[4] * .7); } else if (a[0] === 24) { g.fillStyle = css(a[6], a[7] * .45); g.fillRect(-a[3], -a[4] * .4, a[3] * 2, a[4] * .8); } else if (a[0] < 20 && (a[0] === 7 || a[0] >= 12)) { g.strokeStyle = css(a[6], a[7] * .7); g.lineWidth = 3; g.stroke(); } else { g.fillStyle = css(a[6], a[7]); g.fill(); } g.restore(); }
      }
    };
  }

  // ---- cosmetic life: individual cells, debris, blood. None of it feeds back into the rules. ----
  const COL = { bug: [.20, .98, .70], neut: [1, .56, .18], mac: [.55, .62, 1], rbc: [.95, .16, .18], gold: [1, .82, .4], net: [.72, .92, 1], drug: [.72, .42, 1], bad: [1, .30, .30], blue: [.4, .72, 1], call: [1, .50, .40], pore: [1, .36, .46] };
  const ROLE = {}; for (const id in G.RogueBio.ROLES) ROLE[id] = [1, 3, 5].map(i => parseInt(G.RogueBio.ROLES[id].c.slice(i, i + 2), 16) / 255);
  function Life(rd, still) {
    let cells = [], parts = [], orgId = '', T = 0, beat = 0, breath = 0, flow = 0, way = null;
    const OUT = {}; for (const n of M.NICHES) { const e = 60, gx = M.bodyD(n.x + e, n.y) - M.bodyD(n.x - e, n.y), gy = M.bodyD(n.x, n.y + e) - M.bodyD(n.x, n.y - e), l = hyp(gx, gy) || 1; OUT[n.id] = n.way === 'urine' || n.way === 'stool' ? [.12, 1] : n.way === 'cough' ? [0, -1] : [gx / l, gy / l]; }   // which way out lies
    const FLUID = { hands: [.55, .85, 1], cough: [.62, .86, 1], urine: [1, .82, .30], stool: [.78, .62, .34] };
    // droplets leaving the body: coughs fly at the lens, the rest run out
    const drops = (e, n, v, sz) => { const o = OUT[e.id], c = FLUID[e.way]; for (let i = 0; i < (still ? Math.ceil(n / 3) : n); i++) { const a = Math.atan2(o[1], o[0]) + R(-.5, .5), q = R(.5, 1) * v; part(18, e.x + R(-40, 40), e.y + R(-40, 40), Math.cos(a) * q, Math.sin(a) * q, R(1.1, 2), sz * R(.6, 1.3), sz * R(.6, 1.3), c, .95, { p: 1, spin: R(-.6, .6), vz: e.way === 'cough' ? R(.35, 1) : .06, drag: .5, keep: 1 }); } };
    const part = (kind, x, y, vx, vy, life, w, h, c, a, o) => { if (parts.length < (still ? 90 : 480)) parts.push(Object.assign({ kind, x, y, vx, vy, t: 0, life, w, h, c, a: a === undefined ? 1 : a, rot: R(0, 6.3), spin: R(-2, 2), sd: Math.random(), grow: 0, p: 0 }, o)); };
    const ring = (x, y, r, c, life, a) => part(7, x, y, 0, 0, life || .5, r * .2, r * .2, c, a || .9, { grow: r * .8 / (life || .5), p: .09, spin: 0 });
    const spray = (x, y, n, v, c, sz, kind) => { for (let i = 0; i < (still ? n / 3 : n); i++) { const a = R(0, 6.3), q = R(.25, 1) * v; part(kind === undefined ? 9 : kind, x, y, Math.cos(a) * q, Math.sin(a) * q, R(.4, 1.1), R(.5, 1.2) * sz, R(.5, 1.2) * sz, c); } };
    const shape = s => ({ saureus: 'cluster', sepi: 'cluster', ecoli: 'rod', paer: 'rod', spneumo: 'diplo' })[s.org];
    // body dimensions on screen keep the real proportions: Pseudomonas is longer and thinner than E. coli
    const DIM = { saureus: [8, 8], sepi: [8.6, 8.6], ecoli: [15.5, 5.6], paer: [21, 4.3], spneumo: [8.4, 6.6] };
    const bug = (s, x, y, rot, sc, seed, z, tint, tag) => {
      const d = DIM[s.org], c = tint || COL.bug;
      if (shape(s) === 'diplo') { const dx = Math.cos(rot) * d[0] * .82 * sc, dy = Math.sin(rot) * d[0] * .82 * sc; if (C.has(s, 'capsule')) rd.put(12, x, y, d[0] * 2.5 * sc, d[0] * 1.9 * sc, rot, [.5, .8, 1], .55, seed, 0, z); rd.put(0, x - dx, y - dy, d[0] * sc, d[1] * sc, rot, c, 1, seed, tag, z); rd.put(0, x + dx, y + dy, d[0] * sc, d[1] * sc, rot, c, 1, seed + .3, tag, z); }
      else { if (C.has(s, 'capsule')) rd.put(12, x, y, d[0] * 1.55 * sc + 3, d[1] * 1.55 * sc + 3, rot, [.5, .8, 1], .5, seed, 0, z); rd.put(0, x, y, d[0] * sc, d[1] * sc, rot, c, 1, seed, tag, z); }
    };
    // where each cell of a colony sits, worked out once: staphylococci in clumps of every size, rods lying
    // side by side in rafts, pneumococci in short chains. Sorted so the colony fills out from the middle.
    const COLN = {}; let colOrg = '';
    function colony(s, n) {
      if (colOrg !== s.org) { colOrg = s.org; for (const k in COLN) delete COLN[k]; } if (COLN[n.id]) return COLN[n.id];
      let sd = n.x * 7 + n.y * 13; const r = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647, out = [], f = shape(s), d = DIM[s.org], ph = r() * 6.3; let c = 0;
      while (out.length < 108) {
        const at = r() * 6.283, R0 = 9.4 * Math.sqrt(out.length + 1) * (.92 + .22 * Math.sin(at * 3 + ph) + .14 * Math.sin(at * 5 + ph * 2)), cx = Math.cos(at) * R0, cy = Math.sin(at) * R0, a0 = f === 'rod' ? ph + Math.sin(cx * .022 + ph) * 1.5 + Math.cos(cy * .025) * 1.5 : r() * 6.3, m = f === 'cluster' ? 1 + Math.floor(r() * r() * 14) : f === 'rod' ? 1 + Math.floor(r() * 4) : 1 + Math.floor(r() * 3); c++;
        for (let i = 0; i < m; i++) { let x, y;
          if (f === 'cluster') { const q = d[0] * 1.55 * Math.sqrt(i), t = i * 2.4 + a0; x = Math.cos(t) * q; y = Math.sin(t) * q; }
          else if (f === 'rod') { const o = (i - (m - 1) / 2) * d[1] * 2.1, l = (r() - .5) * d[0] * .7; x = -Math.sin(a0) * o + Math.cos(a0) * l; y = Math.cos(a0) * o + Math.sin(a0) * l; }
          else { const l = (i - (m - 1) / 2) * d[0] * 3.3; x = Math.cos(a0) * l; y = Math.sin(a0 + i * .25) * l; }
          out.push({ x: cx + x, y: cy + y, a: a0 + (f === 'cluster' ? i : (r() - .5) * .24), h: r(), u: f === 'cluster' ? 1 - i / m : r(), c }); }
      }
      return COLN[n.id] = out.slice(0, 108).sort((p, q) => hyp(p.x, p.y) - hyp(q.x, q.y));
    }
    // C5a: a scent that drifts from tagged cells to whoever will answer it
    function scent(x, y, r, tx, ty) {
      const a = Math.atan2(ty - y, tx - x) + R(-.5, .5), q = R(150, 260);
      const l = R(1.3, 2.1), o = { drag: .35, spin: 0, keep: 1, z: .06 }, vx = Math.cos(a) * q, vy = Math.sin(a) * q, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      part(4, px, py, vx, vy, l, 40, 40, COL.call, .30, o); part(0, px, py, vx, vy, l, 5.5, 5.5, [1, .56, .44], 1, o);
    }
    function event(e, s) {
      const k = e.k;
      if (k === 'holed') { part(28, e.x, e.y, 0, 0, .7, 15, 15, COL.pore, 1, { p: 1, spin: .4, keep: 1, z: .09 }); spray(e.x, e.y, 9, 170, COL.bug, 5); ring(e.x, e.y, 60, COL.pore, .45, .8); return; }
      if (k === 'dose') { ring(e.x, e.y, 150, COL.drug, .8); part(4, e.x, e.y, 0, 0, .7, 190, 190, COL.drug, .8, { spin: 0 }); return; }
      if (k === 'door') { ring(e.x, e.y, 170, [1, .3, .3], .9); spray(e.x, e.y, 18, 160, COL.rbc, 8, 3); }
      else if (k === 'raid') { spray(e.x, e.y, 26, 300, COL.rbc, 8, 3); ring(e.x, e.y, 230, [1, .4, .2], .7); }
      else if (k === 'shock') { ring(s.sw.x, s.sw.y, 620, COL.bad, 1.6); ring(s.sw.x, s.sw.y, 360, [1, .5, .5], 1.1); }
      else if (k === 'duo') { ring(s.sw.x, s.sw.y, 260, COL.gold, 1); ring(s.sw.x, s.sw.y, 180, COL.bug, .8); spray(s.sw.x, s.sw.y, 26, 240, COL.gold, 6, 0); }
      else if (k === 'burst') { spray(e.x, e.y, 9, 210, [1, .55, .3], 7); spray(e.x, e.y, 6, 120, COL.bug, 5, 0); ring(e.x, e.y, 66, [1, .52, .26], .4, .42); part(4, e.x, e.y, 0, 0, .4, 84, 84, [1, .45, .18], .26, { spin: 0 }); }
      else if (k === 'pop') { const c = e.c === 'm' ? COL.mac : COL.neut; spray(e.x, e.y, e.how === 'old' ? 5 : 13, e.how === 'old' ? 60 : 230, c, 8); if (e.how !== 'old') { ring(e.x, e.y, 90, c, .5); part(4, e.x, e.y, 0, 0, .4, 110, 110, c, .6, { spin: 0 }); } }
      else if (k === 'hit') { if (e.how === 'eat') { spray(e.x, e.y, 5, 110, COL.bug, 4.5); ring(e.x, e.y, 46, [1, .8, .4], .3, .7); } else { spray(s.sw.x, s.sw.y, 16, 220, COL.bug, 6); ring(s.sw.x, s.sw.y, 150, COL.drug, .7); } }
      else if (k === 'found') { ring(e.x, e.y, 260, COL.bug, .9); ring(e.x, e.y, 160, [1, 1, 1], .6); spray(e.x, e.y, 26, 260, COL.bug, 6, 0); }
      else if (k === 'lost') { spray(e.x, e.y, 44, 280, COL.bug, 7); ring(e.x, e.y, 260, COL.bad, 1); part(4, e.x, e.y, 0, 0, .9, 330, 330, COL.bad, .6, { spin: 0 }); }
      else if (k === 'wake' || k === 'take') ring(e.x, e.y, 220, COL.bug, .8);
      else if (k === 'skill') { const c = e.id === 'toxin' ? [1, .42, .25] : e.id === 'qs' ? COL.gold : COL.bug; ring(e.x, e.y, e.r, c, .55); ring(e.x, e.y, e.r * .7, c, .7, .6); if (e.id === 'toxin') spray(e.x, e.y, 34, 460, c, 6); part(4, e.x, e.y, 0, 0, .5, e.r, e.r, c, .6, { spin: 0 }); if (e.id === 'qs') for (const b of C.live(s)) { const n = M.NICHE[b.id]; ring(n.x, n.y, 300, c, 1); } }
      else if (k === 'enter' || k === 'exit') { spray(e.x, e.y, k === 'enter' ? 34 : 16, k === 'enter' ? 300 : 190, COL.rbc, 9, 3); ring(e.x, e.y, k === 'enter' ? 190 : 120, [1, .4, .45], .5); }
      else if (k === 'pick') { const c = e.what === 'iron' ? [1, .6, .3] : COL.drug; ring(e.x, e.y, 60, c, .4); spray(e.x, e.y, 8, 130, c, 4); }
      else if (k === 'crew') { spray(e.x, e.y, 11, 170, COL.gold, 6); ring(e.x, e.y, 64, COL.gold, .4); }
      else if (k === 'gulp') { spray(e.x, e.y, 3, 60, COL.bug, 4); }
      else if (k === 'cut') { spray(e.x, e.y, 14, 160, COL.net, 4); }
      else if (k === 'care') { for (let i = 0; i < 30; i++) part(4, e.x + R(-220, 220), e.y + R(-160, 160), R(260, 520), R(-30, 30), R(.5, 1), 24, 24, [.7, .9, 1], .7); ring(e.x, e.y, 260, [.8, .95, 1], .7); }
      else if (k === 'drain') { ring(e.x, e.y, 280, [1, 1, 1], .8); spray(e.x, e.y, 36, 340, COL.gold, 8); }
      else if (k === 'swarmdead') { spray(e.x, e.y, 40, 300, COL.bug, 7); ring(e.x, e.y, 220, COL.bad, .9); }
      else if (k === 'shed') drops(e, e.way === 'cough' ? 5 : 4, 170, 15);
      else if (k === 'carrier') { ring(e.x, e.y, 250, FLUID[e.way], .9); }
      else if (k === 'board') { if (way) { way.end = 0; way.got = e.n; } drops(e, 16, 420, 24); ring(e.x, e.y, 320, COL.bug, .9); ring(e.x, e.y, 200, [1, 1, 1], .6); part(4, e.x, e.y, 0, 0, .7, 360, 360, FLUID[e.way], .8, { spin: 0 }); spray(e.x, e.y, 22, 330, COL.bug, 7, 0); }
      else if (k === 'missed') { if (way) way.end = 0; }
      else if (k === 'bosshit') { ring(e.x, e.y, 230, [1, .95, .6], .6); spray(e.x, e.y, 26, 360, COL.gold, 8); part(4, e.x, e.y, 0, 0, .5, 300, 300, [1, .85, .5], .8, { spin: 0 }); }
      else if (k === 'bossend') { for (let i = 0; i < 4; i++) part(7, e.x, e.y, 0, 0, .9 + i * .25, 40, 40, i % 2 ? COL.bug : COL.gold, .9, { grow: 420 + i * 60, p: .07, spin: 0 }); spray(e.x, e.y, 70, 620, e.won ? COL.gold : COL.net, 9); if (e.won) spray(e.x, e.y, 30, 420, COL.bug, 7, 0); part(4, e.x, e.y, 0, 0, 1.1, 620, 620, e.won ? [1, .9, .55] : COL.net, 1, { spin: 0 }); }
      else if (k === 'lyse') { spray(e.x, e.y, 20, 260, COL.bug, 6); ring(e.x, e.y, 120, COL.drug, .5); }
      else if (k === 'trap') { spray(e.x, e.y, 10, 130, COL.drug, 5); ring(e.x, e.y, 80, COL.bug, .5); }
      else if (k === 'flush') { ring(e.x, e.y, 340, [.7, .92, 1], .6); for (let i = 0; i < 30; i++) { const a = R(0, 6.3); part(18, e.x, e.y, Math.cos(a) * 620, Math.sin(a) * 620, .7, R(9, 20), R(9, 20), [.6, .85, 1], .9, { p: 0, spin: 0 }); } }
      else if (k === 'cutline') { for (let i = 0; i < 26; i++) { const u = i / 25, x = e.x1 + (e.x2 - e.x1) * u, y = e.y1 + (e.y2 - e.y1) * u; spray(x, y, 2, 150, [1, .5, .4], 6); } part(24, (e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2, 0, 0, .55, 300, 34, [.85, .95, 1], 1.6, { rot: Math.atan2(e.y2 - e.y1, e.x2 - e.x1), spin: 0, grow: .01 }); }
      else if (k === 'bleed') { spray(e.x, e.y, 60, 420, COL.rbc, 13, 3); part(4, e.x, e.y, 0, 0, 1, 330, 330, [1, .1, .14], .8, { spin: 0 }); }
      else if (k === 'wash') { ring(e.x, e.y, 190, COL.drug, .6); spray(e.x, e.y, 12, 170, COL.bug, 5); }
      else if (k === 'volley') { ring(e.x, e.y, 150, COL.gold, .35); }
      else if (k === 'hush') { for (const b of C.live(s)) if (b.lowT) { const n = M.NICHE[b.id]; ring(n.x, n.y, 180, COL.blue, .6); } }
      else if (k === 'emboli') { ring(e.x, e.y, 130, COL.rbc, .7); spray(e.x, e.y, 10, 120, COL.bug, 5, 0); }
    }
    function update(s, dt) {
      const w = s.sw;
      if (orgId !== s.org || Math.abs(w.n - cells.length) > 45) { cells = []; orgId = s.org; }
      const want = w.down > 0 ? 0 : Math.max(1, Math.round(w.n));
      while (cells.length > want) { const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0]; if (dt) spray(c.x, c.y, 3, 90, COL.bug, 4); }
      let born = 0;
      while (cells.length < want && born++ < 4) {               // new cells split from old ones
        const m = cells.length ? cells[Math.floor(Math.random() * cells.length)] : { x: w.x, y: w.y, rot: R(0, 6), g: 0 };
        cells.push({ x: m.x + R(-3, 3), y: m.y + R(-3, 3), vx: 0, vy: 0, rot: m.rot, pop: 1, sd: Math.random(), g: Math.random() < .13 ? Math.floor(R(1, 7)) : m.g || 0 }); m.pop = 1;
        if (cells.length > 3 && Math.random() < .5) ring(m.x, m.y, 26, COL.bug, .35, .7);
      }
      const cl = shape(s) === 'cluster', sp = hyp(w.vx, w.vy), Rr = 13 + 6.6 * Math.sqrt(cells.length), head = Math.atan2(w.vy, w.vx);
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i]; let tx = w.x, ty = w.y;
        if (cl) { const a = c.g * 2.4 + 1, q = Rr * .62 * (c.g ? 1 : 0); tx += Math.cos(a) * q; ty += Math.sin(a) * q; }   // staphylococci travel as uneven bunches
        else { const a = c.sd * 6.28 + T * (.35 + c.sd * .4), q = Rr * (.35 + .65 * ((c.sd * 7) % 1)); tx += Math.cos(a) * q; ty += Math.sin(a) * q; }
        let ax = (tx - c.x) * 16 - c.vx * 6, ay = (ty - c.y) * 16 - c.vy * 6;
        const need = cl ? 14.5 : 17;
        for (let j = 0; j < cells.length; j++) { if (j === i) continue; const o = cells[j], dx = c.x - o.x, dy = c.y - o.y; if (Math.abs(dx) > need || Math.abs(dy) > need) continue; const d = hyp(dx, dy) || .1; if (d < need) { const f = (need - d) * (cl ? 95 : 46); ax += dx / d * f; ay += dy / d * f; } }
        c.vx += ax * dt; c.vy += ay * dt; c.vx += (w.vx - 0) * dt * 6; c.vy += (w.vy - 0) * dt * 6;
        const v = hyp(c.vx, c.vy); if (v > 900) { c.vx *= 900 / v; c.vy *= 900 / v; }
        c.x += c.vx * dt; c.y += c.vy * dt; if (hyp(c.x - w.x, c.y - w.y) > 420) { c.x = w.x; c.y = w.y; }
        const wantR = cl ? c.rot + dt * .3 : sp > 40 ? head + Math.sin(T * 5 + c.sd * 20) * .25 : c.rot + Math.sin(T + c.sd * 9) * dt; let d = wantR - c.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); c.rot += d * Math.min(1, dt * 7); c.pop = Math.max(0, c.pop - dt * 2.4);
      }
      if (C.calls(s)) {
        const r8 = still ? .35 : 1, nearest = () => { let b = null, d = 1100; for (const c of s.cells) { if (c.t < 0) continue; const q = hyp(c.x - w.x, c.y - w.y); if (q < d) { d = q; b = c; } } return b; };
        if (w.down <= 0 && w.tag >= C.CALL && Math.random() < dt * 22 * r8 * w.tag) { const c = nearest(), a = R(0, 6.3); scent(w.x, w.y, 40, c ? c.x : w.x + Math.cos(a), c ? c.y : w.y + Math.sin(a)); }
        for (const b of C.live(s)) { const n = M.NICHE[b.id]; if (b.low || b.tag < .25 || Math.random() > dt * 9 * r8 * b.tag) continue; scent(n.x, n.y, 26 + 8 * Math.sqrt(b.n), n.vx, n.vy); }   // from a base it runs to the nearest vessel, where neutrophils climb out
      }
      for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; const dr = 1 - dt * (p.drag || 2.6); p.vx *= dr; p.vy *= dr; if (p.vz) p.z = (p.z || .03) + p.vz * dt; p.w += p.grow * dt; p.h += p.grow * dt; p.rot += p.spin * dt; }
      parts = parts.filter(p => p.t < p.life);
      T += dt; const f = beat % 1, th = Math.exp(-(((f - .14) / .065) ** 2)) + .5 * Math.exp(-(((f - .36) / .075) ** 2));
      beat += dt * (1.1 + 1.15 * Math.max(s.sick || 0, s.sep || 0)); breath += dt * (1.5 + 2 * (s.sick || 0)); flow += dt * 150 * (still ? 1 : .62 + 1.35 * th);   // a sick heart races
      // blood seeps from the crack as it opens, then pours out of the tear until it clots
      const leak = (x, y, n) => { if (Math.random() > dt * n) return; const v = M.vesselAt(x, y), a = Math.atan2(y - v.y, x - v.x) + R(-.6, .6), q = R(60, 230); part(3, x, y, Math.cos(a) * q, Math.sin(a) * q, R(.9, 2), 11, 11, COL.rbc, .9, { spin: R(-3, 3), keep: 1 }); };
      if (!still) { if (s.sw.wall > .25 && !s.sw.inV) leak(s.sw.wx, s.sw.wy, 26 * s.sw.wall); for (const h of s.holes) if (h.t > 14) leak(h.x, h.y, (h.t - 14) * 4); }
      if (s.carrier && (!way || way.id !== s.carrier.id || way.end !== undefined)) way = { id: s.carrier.id, way: s.carrier.way, t: 0 };
      if (way) { way.t += dt; if (way.end !== undefined) { way.end += dt; if (way.end > 1.5) way = null; } else if (!s.carrier) way = null; else if (way.way !== 'hands' && Math.random() < dt * 8) { const n = M.NICHE[way.id]; drops({ id: way.id, way: way.way, x: n.x, y: n.y }, 1, way.way === 'cough' ? 300 : 230, 21); } }
    }
    function scene(s, V, site) {
      const hw = V.w / V.z / 2 + 160, hh = V.h / V.z / 2 + 160, on = (x, y, m) => Math.abs(x - V.x) < hw + (m || 0) && Math.abs(y - V.y) < hh + (m || 0), w = s.sw, swim = s.org === 'ecoli' || s.org === 'paer';
      rd.begin(); V.beat = beat; V.breath = breath; V.still = still;
      const shade = (x, y, r, a) => rd.put(19, x + r * .22, y + r * .30, r, r, 0, [0, 0, 0], a);   // everything standing on the tissue throws a shadow
      // blood cells, carried along each vessel
      for (const g of M.SEGS) {
        if (!on((g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2, 60)) continue;
        const gap = 1500 / g.r, off = flow, tx = (g.x2 - g.x1) / g.L, ty = (g.y2 - g.y1) / g.L;
        for (let m = Math.ceil((g.d0 - off) / gap); m * gap + off < g.d0 + g.L; m++) { const u = m * gap + off - g.d0, h = Math.abs(Math.sin(m * 12.9898 + g.r) * 43758.5453) % 1, l = (h - .5) * 1.7 * (g.r - 15), wob = Math.sin(T * 2 + m) * 5; rd.put(3, g.x1 + tx * u - ty * (l + wob), g.y1 + ty * u + tx * (l + wob), 14, 14, h * 6.3 + T * (h - .5), COL.rbc, .5 + .5 * h, h, 0, (h - .5) * .05); }
      }
      for (const d of C.doors(s)) if (on(d.x, d.y)) { const q = .5 + .5 * Math.sin(T * 2.2 + d.x); rd.put(4, d.x, d.y, 150, 150, 0, [1, .16, .20], .42 + .2 * q); rd.put(27, d.x, d.y, 92, 92, d.a, [1, .55, .34], .95, (d.x * .37) % 1, .92, .01); rd.put(14, d.x, d.y, 60, 60, T * .04, COL.gold, .55, .7); }
      if (w.wall > .02 && !w.inV && w.down <= 0) rd.put(27, w.wx, w.wy, 60 + 75 * w.wall, 60 + 75 * w.wall, 0, [1, .72, .55], 1, .37, Math.min(1, .25 + w.wall * .8), .02);
      for (const h of s.holes) if (on(h.x, h.y)) rd.put(14, h.x, h.y, 62, 62, 0, [1, .75, .4], Math.min(1, 1.3 - h.t / 22), .3);   // platelets and fibrin plugging the tear
      for (const n of M.NICHES) { const b = s.bases[n.id]; if ((b && b.n > 0) || s.at || !on(n.x, n.y)) continue; const act = site === n.id; rd.put(4, n.x, n.y, 170, 170, 0, b && b.sleep > 0 ? COL.gold : COL.blue, act ? .5 : .22); rd.put(13, n.x, n.y, act ? 104 : 88, act ? 104 : 88, 0, b && b.ban > 0 ? [.5, .5, .6] : act ? COL.bug : COL.blue, .9, 0, act ? w.plant : 0); if (b && b.sleep > 0) for (let i = 0; i < 6; i++) bug(s, n.x + Math.cos(i * 2.4) * 9 * Math.sqrt(i), n.y + Math.sin(i * 2.4) * 9 * Math.sqrt(i), i, .8, i / 6, 0, [.45, .5, .5]); }
      for (const n of s.nets) if (on(n.x, n.y)) rd.put(10, n.x, n.y, n.r * 1.45, n.r * 1.45, n.a, COL.net, Math.min(.9, n.t / 4), (n.a * 7) % 1);
      for (const t of s.trail) if (on(t.x, t.y)) for (let i = 0; i < t.n; i++) bug(s, t.x + Math.cos(t.a + i * 2.4) * 11 * Math.sqrt(i), t.y + Math.sin(t.a + i * 2.4) * 11 * Math.sqrt(i), t.a + i, .82, (t.a + i * .3) % 1, -.02, [.16, .74, .54]);
      for (const p of s.picks) if (on(p.x, p.y)) { const y = p.y + Math.sin(T * 1.6 + p.t) * 7, c = p.k === 'iron' ? [1, .52, .24] : COL.drug; rd.put(4, p.x, y, 62, 62, 0, c, .42); rd.put(8, p.x, y, p.k === 'iron' ? 15 : 27, p.k === 'iron' ? 15 : 27, 0, c, 1, 0, p.k === 'iron' ? 0 : 1, .03); }
      for (const c of s.crew) if (on(c.x, c.y)) { const a = Math.min(1, c.t * 2, c.life * 2); if (c.k === 'p') rd.put(2, c.x, c.y, 25, 25, c.a, [.62, .8, 1], a, c.a / 7, c.eat ? 1 : 0); else shade(c.x, c.y, 40, .4), rd.put(5, c.x, c.y, 58, 17, c.a + (c.work ? Math.sin(T * 3 + c.a) * .35 : 0), [1, .84, .56], a, c.a / 7); }
      // bases: a mound of cells, highest in the middle
      for (const b of C.live(s)) {
        const n = M.NICHE[b.id]; if (!on(n.x, n.y, 150)) continue;
        const k = Math.min(96, Math.round(b.n * .95)), rr = 9.4 * Math.sqrt(k) + 14, job = C.roleOf(b), J = ROLE[job] || COL.bug, dim = b.low ? .5 : 1, tint = J.map((v, i) => (job && !b.low ? v * .92 + COL.bug[i] * .08 : COL.bug[i]) * dim + (b.low && i === 2 ? .1 : 0)), rod = shape(s) === 'rod';
        shade(n.x, n.y, rr * 1.75, .85); rd.put(4, n.x, n.y, rr * 2.4, rr * 2.4, 0, J, (job && !b.low ? .32 : .20) * dim + (s.surge > 0 ? .3 : 0));
        const P = colony(s, n); for (let i = k - 1; i >= 0; i--) { const g = P[i], h = g.h, top = Math.max(0, 1 - hyp(g.x, g.y) / rr) * .8 + g.u * .2, br = 1 + .03 * Math.sin(T * 1.8 + g.c); bug(s, n.x + g.x * br, n.y + g.y * br, g.a + Math.sin(T * .6 + g.c) * (rod ? .12 : .05), .86 + top * .34, h, top * .07, [tint[0] * (.55 + .5 * top) + top * .12, tint[1] * (.55 + .5 * top), tint[2] * (.55 + .5 * top)], b.tag); }
        if (C.holing(s, b)) for (let i = 0; i < 5; i++) { const g = P[(i * 7 + 2) % Math.max(1, k)], q = (T * .22 + i * .2) % 1; rd.put(28, n.x + g.x, n.y + g.y, 11, 11, i, COL.pore, Math.min(1, (1 - q) * 5), 0, Math.min(1, q * 1.7), .08); }
        // each role shows: toxin seeps out and stains, a decoy calls in rings, a nursery keeps pinching off new cells, a reservoir sits under a skin
        if (job === 'toxin') for (let i = 0; i < 9; i++) { const q = still ? .4 : (T * .16 + i * .111) % 1, a = i * 2.4 + n.x, r = rr * (.5 + 1.5 * q); rd.put(4, n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, 34 + 46 * q, 34 + 46 * q, 0, J, .5 * (1 - q)); rd.put(0, n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, 5, 5, 0, J, 1 - q, i / 9, 0, .05); }
        else if (job === 'decoy' && !C.worn(b)) for (let i = 0; i < (still ? 1 : 3); i++) { const q = still ? .4 : (T * .42 + i / 3) % 1, r = rr * (.9 + 2.3 * q); rd.put(7, n.x, n.y, r, r, 0, J, .8 * (1 - q), 0, .04); }
        else if (job === 'nursery') for (let i = 0; i < 6; i++) { const q = still ? .5 : (T * .5 + i * .167) % 1, a = i * 1.05 + Math.floor(T * .5 + i * .167) * 2.4, r = rr * (.86 + .4 * q); for (const d of [-1, 1]) bug(s, n.x + Math.cos(a) * r - Math.sin(a) * d * 9 * q, n.y + Math.sin(a) * r + Math.cos(a) * d * 9 * q, a + 1.57, .9 * Math.sin(3.14 * q) + .1, i / 6, .06, J, b.tag); }
        else if (job === 'reservoir') rd.put(12, n.x, n.y, rr * 1.2, rr * 1.2, 0, J, .5, n.x % 1, 0, .05);
        if (b.sh > 1) rd.put(12, n.x, n.y, rr * 1.36, rr * 1.36, 0, [.42, .86, 1], .35 + .65 * b.sh / Math.max(1, b.shMax), n.x % 1, 0, .05);
        if (b.wall > 0) rd.put(14, n.x, n.y, rr * 1.6, rr * 1.6, T * .05, COL.gold, .5 + .08 * b.wall, .5);
      }
      // the drip, and each dose on its way up the arm to the heart
      { const q = C.DRIPS[s.doc.arm].p; if (s.doc.on && on(q[0][0], q[0][1])) { rd.put(26, q[0][0] + 34, q[0][1] + 74, 17, 100, 2.72, [.62, .74, .95], .95, 0, .0, .04); rd.put(4, q[0][0], q[0][1], 60, 60, 0, COL.drug, .35); } }
      for (const f of s.doses) for (let i = 0; i < 16; i++) { const p = C.doseAt({ arm: f.arm, t: f.t - i * .035 }); if (f.t - i * .035 < 0 || p.reach >= 0) continue; const j = i * 2.4 + f.t * 9, e = 1 - i / 16; if (on(p.x, p.y)) { rd.put(4, p.x + Math.sin(j) * 16, p.y + Math.cos(j) * 16, 50 + 70 * e, 50 + 70 * e, 0, COL.drug, .20 + .55 * e); rd.put(0, p.x + Math.sin(j) * 24, p.y + Math.cos(j * 1.3) * 24, 5, 5, 0, [.82, .6, 1], .9 * e, i * .06, 0, .05); } }
      // the swarm
      if (w.down <= 0) {
        // how far the call carries: a neutrophil inside the ring will come
        if (C.calling(s) && C.sight(s) && !still) { const q = (T * .55) % 1, r = 80 + (C.sight(s) - 80) * q; rd.put(7, w.x, w.y, r, r, 0, COL.call, .55 * (1 - q), 0, .035); }
        const hid = w.sign > 0 && (s.org === 'saureus' || s.org === 'sepi'), rr = 26 + 7 * Math.sqrt(w.n);
        shade(w.x, w.y, rr * 1.55, .62); rd.put(4, w.x, w.y, rr * 3, rr * 3, 0, COL.bug, hid ? .06 : .11);
        if (swim) for (const c of cells) { const L = s.org === 'paer' ? 26 : 20, d = DIM[s.org][0] + L * .8; rd.put(16, c.x - Math.cos(c.rot) * d, c.y - Math.sin(c.rot) * d, L, 7, c.rot + Math.PI, [.5, 1, .85], .55, c.sd); }
        const tint = hid ? [.3, .55, .62] : [.24, .92, .70];
        for (const c of cells) bug(s, c.x, c.y, c.rot, 1 + c.pop * .45, c.sd, ((c.sd * 13) % 1) * .04, ((g, p) => [tint[0] * g + p * .30, tint[1] * g + p * .1, tint[2] * g + p * .2])(.56 + .40 * ((c.sd * 13) % 1), c.pop), w.tag);
        // C5b-9 assembling on the swarm
        if (w.pore > .02) for (let i = 0; i < Math.min(9, cells.length); i++) { const c = cells[(i * 5) % cells.length]; rd.put(28, c.x, c.y, 13, 13, i * 1.3 + T * .1, COL.pore, 1, 0, w.pore, .09); }
        if (hid) rd.put(s.org === 'saureus' ? 2 : 12, w.x, w.y, rr * 1.5, rr * 1.5, T * .2, s.org === 'saureus' ? COL.neut : [.42, .86, 1], .45, .2);
        if (w.tag > .55) for (let i = 0; i < 5; i++) { const a = i * 1.257 + T * .5; if (s.ab > .3) rd.put(6, w.x + Math.cos(a) * (rr + 8), w.y + Math.sin(a) * (rr + 8), 10, 11, a + 1.57, COL.gold, w.tag); }
      }
      for (const c of s.cells) { if (!on(c.x, c.y) || c.t < 0) continue; const sz = c.k === 'm' ? 44 : 31, a = Math.atan2(c.vy, c.vx), st = c.stun > 0; shade(c.x, c.y, sz * 1.6, .75); rd.put(4, c.x, c.y, sz * 2.1, sz * 2.1, 0, c.mad ? COL.bad : c.k === 'm' ? COL.mac : COL.neut, .20); rd.put(c.k === 'm' ? 2 : 1, c.x, c.y, sz, sz, a, st ? [.5, .5, .55] : c.mad ? [1, .35, .3] : c.k === 'm' ? COL.mac : COL.neut, 1, (c.id % 97) / 97, c.ate ? 1 : .3, .02); }
      for (const p of parts) { const k = 1 - p.t / p.life; rd.put(p.kind, p.x, p.y, p.w * (p.grow ? 1 : .4 + .6 * k), p.h * (p.grow ? 1 : .4 + .6 * k), p.rot, p.c, p.a * (p.keep ? Math.min(1, k * 3) : k), p.sd, p.p, p.z || .03); }
      if (way) carrier(s, w);
      if (s.boss) boss(s, w, V, shade);
      // strands of matrix between the lens and the tissue, far out of focus: they slide past faster than the scene
      if (!still) for (let i = 0; i < 5; i++) { const z = 1.5 + i * .25, h = (i * .618) % 1, sx = 3600, sy = 2700, x = ((i * 911 - V.x * z * .5) % sx + sx) % sx - sx / 2, y = ((i * 1371 - V.y * z * .5) % sy + sy) % sy - sy / 2; rd.put(19, V.x + x, V.y + y, 760, 46 + 34 * h, .5 + h * 2.2 + Math.sin(T * .1 + i) * .05, [0, 0, 0], .5); }
      // out-of-focus things drifting past the lens
      for (let i = 0; i < 9; i++) { const z = .5 + (i % 3) * .35, sx = 1500, sy = 1150, h = (i * .618) % 1, x = ((i * 419 + T * (9 + i) - V.x * z) % sx + sx) % sx - sx / 2, y = ((i * 733 - T * 6 - V.y * z) % sy + sy) % sy - sy / 2; rd.put(15, V.x + x, V.y + y, 60 + h * 90, 54 + h * 70, h * 6, i % 3 ? [.55, .22, .36] : [.2, .42, .5], .20); }
    }
    // the boss
    function boss(s, w, V, shade) {
      const b = s.boss, vis = Math.min(1, b.t / .5 + (s.meet ? 1 : 0)), red = [1, .34, .30], hit = b.hurt > 0 ? .35 : 0, lift = c => c.map(v => Math.min(1.3, v + hit));
      if (b.id === 'maggot') {
        const rest = b.st === 'rest' ? 1 : 0, aim = b.st === 'aim', sq = b.st === 'lunge' ? 1.22 : aim ? .84 : 1;
        if (aim) { const d = 385; rd.put(24, b.x + Math.cos(b.a) * d / 2, b.y + Math.sin(b.a) * d / 2, d / 2 + 60, 44, b.a, red, .95, 0, 1, 0); }
        if (rest) rd.put(13, b.x, b.y, 190, 190, 0, COL.bug, .8, 0, 1 - b.hp);
        rd.put(19, b.x + 34, b.y + 46, 215, 175, b.a, [0, 0, 0], .95); rd.put(20, b.x, b.y, 205 * sq, 118 / sq, b.a, lift([.74, .60, .38]), vis, .4, rest, .05);
      } else if (b.id === 'phage') for (const p of b.ph) {
        let tx = p.x + 1, ty = p.y; const n = M.NICHE[p.on || p.go]; if (n) { tx = n.x; ty = n.y; } else { tx = b.hx || w.x; ty = b.hy || w.y; }
        const a = Math.atan2(ty - p.y, tx - p.x) - Math.PI / 2, z = p.on ? 34 : 42, col = p.go ? [1, .50, .86] : [.72, .56, 1];
        if (p.on) rd.put(4, p.x, p.y, 70 + 26 * p.t, 70 + 26 * p.t, 0, [1, .4, .8], .3 + .12 * p.t); else shade(p.x, p.y, 44, .7);
        rd.put(4, p.x, p.y, 80, 80, 0, col, .28); rd.put(21, p.x, p.y, z, z * 1.15, a + Math.sin(T * 5 + p.a) * .12, col, vis, p.a % 1, 0, .05);
      } else if (b.id === 'drain') {
        const L = 440, fl = b.st === 'flush', a = b.dir > 0 ? -1.15 : 1.15, cx = b.x - Math.sin(a) * L * .95, cy = b.y + Math.cos(a) * L * .95;
        if (!fl) for (let i = 0; i < 22; i++) { const h = Math.abs(Math.sin(i * 12.9) * 4375) % 1, u = (T * (.45 + h * .4) + h * 7) % 1, r = 60 + (1 - u) * 480, th = h * 40 + u * 1.6; rd.put(9, b.x + Math.cos(th) * r, b.y + Math.sin(th) * r, 5 + h * 5, 5 + h * 5, th, [1, .75, .5], .75 * u, h, 0, .02); }
        else rd.put(7, b.x, b.y, 330, 330, 0, red, .5 + .4 * Math.sin(T * 16), 0, .03);
        rd.put(7, b.x, b.y, 340, 340, 0, COL.bug, .30, 0, .012); rd.put(19, cx + 50, cy + 60, 210, 420, a, [0, 0, 0], .8); rd.put(26, cx, cy, 66, L, a, lift([.80, .92, 1]), vis, .2, 1 - b.hp, .06);
      } else if (b.id === 'infusion') {
        if (b.r >= 0) for (const [d, al, p] of [[0, 1, .012], [-90, .55, .02], [-200, .3, .03]]) if (b.r + d > 0) rd.put(7, b.x, b.y, (b.r + d) / .86, (b.r + d) / .86, 0, COL.drug, al * Math.max(.25, 1 - b.r / 6000), 0, Math.min(.06, p * 1600 / Math.max(300, b.r)));
        if (b.r < 0) { const k = Math.max(0, 1 - b.tt / 3); rd.put(4, b.x, b.y, 300 + 260 * k, 300 + 260 * k, 0, COL.drug, .4 + .6 * k); }
        for (const id of ['kidL', 'kidR']) { const n = M.NICHE[id]; rd.put(13, n.x, n.y, 300, 300, 0, COL.gold, .45, 0, 1 - b.hp); rd.put(4, n.x, n.y, 330, 330, 0, COL.gold, .18 + .1 * Math.sin(T * 3)); }
      } else if (b.id === 'surgeon') {
        const m = b.st === 'mark', k = m ? 1 - b.tt / 1.75 : 0, c = Math.cos(b.a), q = Math.sin(b.a);
        if (m) { rd.put(24, b.cx, b.cy, 300, 52, b.a, red, .7 + .5 * k, 0, 1, .01); const tx = b.cx - c * 290, ty = b.cy - q * 290, h = (1 - k) * 90; rd.put(19, tx + 60 + h, ty - 190 + h + 60, 130, 300, .35, [0, 0, 0], .6); rd.put(22, tx + 118 * Math.sin(.42) * 2.5 + h * .5, ty - 118 * Math.cos(.42) * 2.5 - h, 97, 323, .42 + Math.PI, lift([1, 1, 1]), vis, .3, k, .10); }
        else if (s.meet || b.t < 4) rd.put(22, b.x + 60, b.y - 80, 97, 323, .42 + Math.PI, [1, 1, 1], vis, .3, 1, .10);
      } else if (b.id === 'giant') {
        const st = b.st === 'choke' ? 1 : 0, z = 148 * (1 + .03 * Math.sin(T * 2)); rd.put(19, b.x + 36, b.y + 50, 245, 245, 0, [0, 0, 0], .95); rd.put(4, b.x, b.y, 330, 330, 0, COL.mac, .3); rd.put(23, b.x, b.y, z, z, st ? Math.sin(T * 24) * .05 : Math.atan2(b.vy, b.vx) * .4, lift([.36, .43, .86]), vis, .37, st, .05); if (st) rd.put(13, b.x, b.y, 200, 200, 0, COL.bug, .8, 0, 1 - b.hp);
      } else if (b.id === 'plasma') {
        rd.put(7, b.x, b.y, 250, 250, 0, COL.bug, .3, 0, .012); rd.put(19, b.x + 26, b.y + 36, 175, 175, 0, [0, 0, 0], .9); rd.put(4, b.x, b.y, 280, 280, 0, [.5, .5, 1], .35); rd.put(25, b.x, b.y, 112, 112, Math.sin(T * .5) * .3, lift([.42, .42, .98]), vis, .2, Math.max(0, 1 - b.tt * 2), .05);
        for (const g of b.ig) { rd.put(4, g.x, g.y, 46, 46, 0, COL.gold, .5); rd.put(6, g.x, g.y, 21, 24, g.a - 1.57, COL.gold, Math.min(1, (6 - g.t) * 2), 0, 0, .04); }
      } else if (b.id === 'pet') {
        if (b.st === 'sweep') { rd.put(24, V.x, b.y, 2600, 300, 0, [.22, .62, .80], .55, 0, 0, 0); rd.put(24, V.x, b.y, 2600, 36, 0, [.6, .95, 1], .6, 0, 0, 0); }
        for (const e of C.live(s)) if (!e.low) { const n = M.NICHE[e.id]; rd.put(4, n.x, n.y, 260, 260, 0, [1, .62, .2], .25 + .55 * Math.exp(-Math.abs(n.y - b.y) / 420)); }   // what the scanner sees
      }
    }
    // the way out, while it is there
    function carrier(s, w) {
      const n = M.NICHE[way.id], o = OUT[way.id], c = FLUID[way.way], out = way.end === undefined ? 0 : way.end / 1.5, near = hyp(w.x - n.x, w.y - n.y) < 250, f = s.carrier ? s.carrier.fill : 0;
      if (!out) { const p = .5 + .5 * Math.sin(T * 4); rd.put(7, n.x, n.y, 250, 250, 0, near ? COL.bug : c, .35 + .3 * p, 0, .035); rd.put(13, n.x, n.y, 150, 150, 0, near ? COL.bug : c, .9, 0, f, .02); rd.put(4, n.x, n.y, 330, 330, 0, c, .16 + .10 * p); }
      if (way.way === 'hands') {                             // a gloved hand comes down, rests, and leaves with whatever is on it
        const a = 1 - Math.pow(1 - Math.min(1, way.t / 1.3), 3), e = out * out * 900, d = 165 + (1 - a) * 620 + e + Math.sin(T * 1.1) * 7, x = n.x + o[0] * d, y = n.y + o[1] * d, rot = Math.atan2(o[1], o[0]) - Math.PI / 2;
        rd.put(19, x + 46, y + 62, 300, 300, 0, [0, 0, 0], .75 * a); rd.put(17, x, y, 255, 255, rot, [.16, .36, .95], Math.min(1, a * 1.5) * (1 - out * out), .3, 0, .10);
        const g = way.got || Math.round(f * 12); for (let i = 0; i < g; i++) { const h = Math.abs(Math.sin(i * 41.3) * 9713) % 1, u = -95 + (i % 4) * 58 + h * 18, v = -172 + h * 70 + (i % 4 === 0 || i % 4 === 3 ? 40 : 0); bug(s, x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot), h * 6, 1.15, h, .12); }
      }
    }
    return { event, update, scene, get beat() { return beat; }, burstAll: s => { for (const c of cells) spray(c.x, c.y, 6, 180, COL.bug, 6); }, get cells() { return cells; } };
  }
  G.RogueRender = { make, makeFlat, Life, COL };
})(window);
