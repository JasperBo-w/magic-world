// ═══ ED —— pmar 修改版原样移植 ═══
import * as THREE from 'three';
const Uu = THREE.InstancedBufferGeometry;
const Ni = THREE.Float32BufferAttribute;
const to = THREE.InstancedBufferAttribute;
const ml = THREE.ShaderMaterial;
const La = THREE.Mesh;
const dr = THREE.Euler;
const wi = THREE.BufferAttribute;
const Dn = THREE.Vector2;
const lo = THREE.InstancedMesh;
const Wc = THREE.IcosahedronGeometry;
const kr = THREE.Group;
const On = THREE.Quaternion;
const En = THREE.MathUtils;

const sD = 22,
    cD = .42,
    lD = .7,
    uD = 100,
    dD = 220,
    fD = 4,
    pD = .8,
    mD = 3,
    hD = 14,
    gD = 2.2,
    _D = 8,
    vD = 15,
    yD = .5,
    bD = 5,
    xD = 2.2,
    SD = 18,
    CD = 30,
    wD = 16,
    TD = 9;

export function createGojo({

    air: e,
    world: t,
    fx: n,
    ruin: r,
    scene: i,
    heard: a

}) {

    let o = (e = 0, t = 0, n = 0) => new THREE.Vector3(e, t, n),
        s = n.rnd,
        c = e.uniforms,
        // The old gojo transplant used the previous purple module as a small
        // bloom/flash helper. Keep that contract local so the playable Hollow
        // Purple can own its camera, hands and flight state without collisions.
        l = {
            white: 0,
            shake: 0,
            fov: 0,
            _life: 0,
            _duration: 0,
            bloom(_point, duration = 1) {
                this._duration = Math.max(0.01, duration);
                this._life = Math.max(this._life, this._duration);
                this.white = 1;
                this.shake = 1.35;
                this.fov = 1.1;
            },
            clear() {
                this.white = 0;
                this.shake = 0;
                this.fov = 0;
                this._life = 0;
                this._duration = 0;
            },
            update(_time, dt) {
                this._life = Math.max(0, this._life - dt);
                const k = this._life > 0 && this._duration > 0
                    ? this._life / this._duration
                    : 0;
                this.white = k;
                this.shake *= Math.exp(-dt * 3.2);
                this.fov *= Math.exp(-dt * 3.8);
            },
        },
        u = new Wc(1, 4),
        d = (e, t, n) => new THREE.ShaderMaterial({
            transparent: !0,
            depthWrite: !1,
            blending: 2,
            side: +!!n,
            uniforms: {
                uNow: c.uNow,
                uCore: {
                    value: o(...e)
                },
                uRim: {
                    value: o(...t)
                },
                uOn: {
                    value: 0
                }
            },
            vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vR;
      void main() { vL = position; vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vR = length(modelMatrix[0].xyz); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
            fragmentShader: `uniform float uNow; uniform vec3 uCore; uniform vec3 uRim; uniform float uOn; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vR;
      void main() {
        float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        ${n?`gl_FragColor = vec4(uRim * pow(f, 3.0) * 0.6 * uOn * smoothstep(0.6, 1.05, distance(cameraPosition, vC) / vR), 1.0);`:`
        float n = 0.5 + 0.5 * sin(vL.x * 7.0 + uNow * 9.0) * sin(vL.y * 6.0 - uNow * 7.0) * sin(vL.z * 8.0 + uNow * 5.0);
        vec3 c = mix(uRim, uCore, smoothstep(0.25, 0.95, f + 0.3 * (n - 0.5)));
        gl_FragColor = vec4(c * (0.35 + 0.65 * f) * uOn * mix(0.12, 1.0, smoothstep(1.15, 2.6, distance(cameraPosition, vC) / vR)), 1.0);`}
      }`
        }),
        f = (e, t) => {
            let n = new kr,
                r = new THREE.Mesh(u, d(e, t, !1)),
                a = new THREE.Mesh(u, d(e, t, !0));
            return a.scale.setScalar(2.2), r.renderOrder = 10, a.renderOrder = 9, n.add(r, a), n.visible = !1, n.frustumCulled = r.frustumCulled = a.frustumCulled = !1, i.add(n), {
                set(e, t, i) {
                    n.visible = i > .004, n.visible && (n.position.copy(e), n.scale.setScalar(t), r.material.uniforms.uOn.value = i, a.material.uniforms.uOn.value = i)
                }
            }
        },
        p = f([2.2, 3.2, 4.6], [.1, .3, 2.8]),
        m = [0, 1, 2, 3].map(() => f([4.6, 2.4, 2], [3, .1, .06])),
        h = {
            rival: null,
            bolts: null,
            target: null,
            sigils: null
        },
        g = {
            on: !1,
            p: o(),
            t: 0,
            path: null,
            s: 0,
            born: 0
        },
        _ = [],
        v = [],
        y = !1,
        b = 0,
        x = 0,
        S = 0,
        C = 0,
        w = 0,
        T = 0,
        E = 0,
        D = 0,
        O = 1,
        k = 0,
        A = o(),
        j = o(),
        M = o(),
        N = o(0, 1, 0),
        P = {
            x: 0,
            y: -999,
            z: 0,
            r: 1,
            c: [1, 1, 1],
            power: 0
        };

    function F(e, t, n = .5) {
        A.copy(e), S = 1, C = t, w = t * n
    }

    function I(e, t) {
        g.on = !1, g.path = null, p.set(e, 0, 0), F(e, .22, .45), T = .45, E = 2.4, D = -12, k = .18, a?.(`purple`, {
            what: `merge`
        }), h.sigils?.add(e, t, 7, [2.4, .9, 3.4], {
            life: .9,
            spin: 3
        }), h.sigils?.add(o().copy(e).setY(e.y - 2), N, 11, [1.8, .6, 2.8], {
            life: 1.2,
            spin: -1.5
        }), r?.blast(e, 16, 3.2);
        let i = h.rival;
        if (i?.present) {
            j.copy(i.feet).setY(i.feet.y + 1.1).sub(e);
            let t = j.length();
            t < 24 && (j.normalize().multiplyScalar(36 * (1 - t / 24) + 8), j.y = Math.max(j.y, 10), i.knock(j), i.warded?.(t < 10 ? 50 : 25, `bloom`, 1))
        }
        for (let t = 0; t < 260; t++) {
            let t = Math.random() * 6.283,
                r = Math.acos(2 * Math.random() - 1),
                i = 10 + 40 * Math.random();
            n.spawn({
                kind: 1,
                x: e.x,
                y: e.y,
                z: e.z,
                vx: Math.sin(r) * Math.cos(t) * i,
                vy: Math.cos(r) * i,
                vz: Math.sin(r) * Math.sin(t) * i,
                life: .4 + .6 * Math.random(),
                size: [.12, .03],
                colour: Math.random() < .33 ? [.5, .6, 1] : Math.random() < .5 ? [1, .3, .2] : [.85, .5, 1],
                drag: 1.2
            })
        }
        for (let t = 0; t < 18; t++) n.spawn({
            kind: 2,
            x: e.x + s(3),
            y: e.y + s(2),
            z: e.z + s(3),
            vx: s(6),
            vy: 2 + 4 * Math.random(),
            vz: s(6),
            life: 2 + Math.random(),
            size: [2, 6],
            colour: [.3, .15, .4],
            alpha: .35,
            drag: 1
        });
        n.spawn({
            kind: 6,
            x: e.x,
            y: e.y,
            z: e.z,
            life: .5,
            size: [2, 9],
            colour: [.85, .55, 1],
            alpha: .4
        }), l.bloom(e, TD)
    }

    function L(e, t, n) {
        for (let r of h.bolts?.() ?? [])
            for (let i of r) {
                M.copy(i.p).sub(e);
                let r = M.length();
                r < t && n(i, M, r)
            }
    }
    let R = {
        hollow: l,
        light: P,
        set rival(e) {
            h.rival = e
        },
        set target(e) {
            h.target = e
        },
        set sigils(e) {
            h.sigils = e
        },
        set bolts(e) {
            h.bolts = e
        },
        sink(e) {
            if (!g.on) return null;
            let t = e.distanceTo(g.p);
            return t < CD ? {
                at: g.p,
                r: 2.6,
                d: t
            } : null
        },
        get blueOpen() {
            return g.on
        },
        get blueAt() {
            return g.p
        },
        keepBlue() {
            g.on && (g.t = Math.min(g.t, 1))
        },
        get tracing() {
            return v.length > 0
        },
        red(e, i) {
            if (b > 0) return !1;
            b = lD;
            let s = i.clone().normalize();
            if (F(j.copy(e).addScaledVector(s, 5), .12, .5), T = Math.max(T, .35), E = Math.max(E, 1.3), D = Math.min(D, -7), a?.(`gojo`, {
                    what: `red`
                }), h.sigils?.add(o().copy(e).addScaledVector(s, 1.6), s, .95, [3.2, .35, .25], {
                    life: .5,
                    spin: 6
                }), h.sigils?.add(o().copy(e).addScaledVector(s, 3.4), s, 1.8, [2.6, .3, .2], {
                    life: .45,
                    spin: -4
                }), r?.cone(e, s, cD, sD, 2.6), t.digs) {
                let n = [];
                for (let r = 3; r <= sD; r += 1.5) {
                    let i = e.x + s.x * r,
                        a = e.z + s.z * r,
                        o = e.y + s.y * r,
                        c = t.ground(i, a),
                        l = Math.tan(cD) * r;
                    o - c < l * .9 && c > t.water && n.push([i, a, l, o - c])
                }
                if (n.length >= 2) {
                    t.gash(n.map(e => [e[0], e[1]]), Math.min(3.5, .9 + n[n.length >> 1][2] * .35), 1.4, {
                        lip: .35,
                        small: 2
                    });
                    let e = n[n.length - 1];
                    r?.heave?.(e[0], e[1], 3, {
                        sods: 8,
                        clods: 20,
                        power: 1.1
                    })
                }
            }
            let c = h.rival;
            if (c?.present) {
                j.copy(c.feet).setY(c.feet.y + 1.1).sub(e);
                let t = j.length();
                if (t < sD && j.normalize().dot(s) > Math.cos(.5)) {
                    let e = 1 - t / sD;
                    j.copy(s).multiplyScalar(18 + 26 * e), j.y = Math.max(j.y, 7 + 6 * e), c.knock(j), c.warded?.(22, `red`, .5)
                }
            }
            L(e, sD, (e, t, n) => {
                t.normalize().dot(s) > Math.cos(cD) && e.v.copy(t).multiplyScalar(45)
            }), g.on && (j.copy(g.p).sub(e), j.length() < 24.2 && j.normalize().dot(s) > Math.cos(.52) && I(g.p.clone(), s));
            for (let t = 0; t < 260; t++) {
                let r = Math.random() * 6.283,
                    i = Math.sqrt(Math.random()) * Math.tan(cD),
                    a = 30 + 40 * Math.random();
                j.set(Math.cos(r) * i, Math.sin(r) * i, -1).normalize();
                let c = new On().setFromUnitVectors(o(0, 0, -1), s);
                j.applyQuaternion(c);
                let l = .8 + 2 * Math.random();
                n.spawn({
                    kind: t % 3 ? 1 : 5,
                    x: e.x + s.x * l,
                    y: e.y - .2 + s.y * l,
                    z: e.z + s.z * l,
                    vx: j.x * a,
                    vy: j.y * a,
                    vz: j.z * a,
                    life: .25 + .3 * Math.random(),
                    size: t % 3 ? [.1, .025] : [.03, .03],
                    colour: Math.random() < .6 ? [1, .2, .12] : [1, .75, .6],
                    drag: 2.5,
                    rot: 20
                })
            }
            for (let t = 1; t <= 5; t++) n.spawn({
                kind: 6,
                x: e.x + s.x * t * 3.5,
                y: e.y - .2 + s.y * t * 3.5,
                z: e.z + s.z * t * 3.5,
                vx: s.x * 20,
                vy: s.y * 20,
                vz: s.z * 20,
                life: .2,
                size: [.8 * t, 1.6 * t],
                colour: [1, .25, .15],
                alpha: .5
            });
            return Object.assign(P, {
                x: e.x + s.x * 4,
                y: e.y + s.y * 4,
                z: e.z + s.z * 4,
                r: 20,
                c: [3, .6, .4],
                power: 1
            }), !0
        },
        shoot(e, t) {
            if (x > 0 || _.length >= m.length) return !1;
            x = pD;
            let r = t.clone().normalize(),
                i = !!h.target?.();
            if (i) {
                let e = o().crossVectors(r, N);
                e.lengthSq() < 1e-6 && e.set(1, 0, 0), e.normalize().applyAxisAngle(r, Math.random() * Math.PI * 2), e.y < 0 && (e.y = -e.y), r.addScaledVector(e, Math.tan(.25 + .35 * Math.random())).normalize()
            }
            _.push({
                p: e.clone(),
                v: r,
                went: 0,
                t: 0,
                lock: i
            }), a?.(`gojo`, {
                what: `shot`
            }), h.sigils?.add(o().copy(e).addScaledVector(t, .5), t, .55, [3.2, .35, .25], {
                life: .4,
                spin: 7
            }), E = Math.max(E, .35);
            for (let r = 0; r < 30; r++) n.spawn({
                kind: 1,
                x: e.x,
                y: e.y,
                z: e.z,
                vx: t.x * 10 + s(5),
                vy: t.y * 10 + s(5),
                vz: t.z * 10 + s(5),
                life: .25,
                size: [.06, .02],
                colour: [1, .3, .2],
                drag: 3
            });
            return !0
        },
        blue(e) {
            g.on = !0, g.p.copy(e), g.t = 0, g.path = null, a?.(`gojo`, {
                what: `blue`
            }), h.sigils?.add(o().copy(e).setY(e.y - xD), N, xD * 1.9, [.35, .8, 3.2], {
                life: bD,
                spin: 1.4,
                follow: () => g.on ? M.copy(g.p).setY(g.p.y - xD) : null
            }), h.sigils?.add(e, o(.3, .2, 1), xD * 1.5, [.3, .6, 2.6], {
                life: bD,
                spin: -2,
                follow: () => g.on ? M.copy(g.p) : null
            });
            for (let t = 0; t < 50; t++) n.spawn({
                kind: 3,
                x: e.x + s(3),
                y: e.y + s(3),
                z: e.z + s(3),
                vx: 0,
                vy: 0,
                vz: 0,
                life: .4,
                size: [.08, .02],
                colour: [.4, .7, 1]
            })
        },
        trace(e, t) {
            y = !0, e ? (!v.length || v[v.length - 1].distanceTo(t) > .7) && v.push(t.clone()) : (v.length >= 2 && (g.on || R.blue(v[0]), g.path = v.slice(), g.s = 0, g.t = 0, a?.(`gojo`, {
                what: `go`
            })), v.length = 0)
        },
        get ink() {
            return S
        },
        get struck() {
            return A
        },
        get white() {
            return Math.max(T, l.white)
        },
        get shake() {
            return E + l.shake * .6
        },
        get fov() {
            return D + l.fov
        },
        get pace() {
            return O
        },
        clear() {
            g.on = !1, g.path = null, _.length = 0, v.length = 0, l.clear(), p.set(g.p, 0, 0);
            for (let e of m) e.set(g.p, 0, 0);
            S = 0, C = 0, T = 0, E = 0, D = 0, O = 1, k = 0, P.power = 0
        },
        // 和别的法术一样有个 cancel：切法术/重置时被调用。没有它，旧调用点会抛「cancel is not a function」，
        // 每帧 tick 断掉，声音卡在最后一帧、后续法术全失效。
        cancel() { this.clear() },
        update(e, i, u) {
            if (b = Math.max(0, b - i), x = Math.max(0, x - i), T = Math.max(0, T - i * 2.4), E = Math.max(0, E - i * 3), D += (0 - D) * Math.min(1, i * 4), P.power = Math.max(0, P.power - i * 4), C > 0 ? (C -= i, S = C > w ? 1 : C > 0 ? -1 : 0) : S = 0, k > 0 ? (k -= i, O = .05) : O = 1, l.update(e, i, u), y || (v.length = 0), y = !1, v.length) {
                let e = Math.min(40, v.length * 2);
                for (let t = 0; t < e; t++) {
                    let e = Math.random() * (v.length - 1),
                        t = v[Math.floor(e)],
                        r = v[Math.min(v.length - 1, Math.floor(e) + 1)];
                    j.copy(t).lerp(r, e % 1), n.spawn({
                        kind: 3,
                        x: j.x,
                        y: j.y,
                        z: j.z,
                        life: .08,
                        size: [.09, .03],
                        colour: [.35, .65, 1]
                    })
                }
            }
            for (let i = _.length - 1; i >= 0; i--) {
                let l = _[i],
                    d = uD * e,
                    f = l.p.clone(),
                    p = null;
                l.t += e;
                let v = h.rival,
                    y = g.on && g.p.distanceTo(l.p) < CD ? g.p : l.lock && v?.present ? j.copy(v.feet).setY(v.feet.y + 1.1) : null;
                if (y && e > 0) {
                    let t = M.copy(y).sub(l.p),
                        n = t.length();
                    t.normalize();
                    let r = Math.acos(En.clamp(l.v.dot(t), -1, 1)),
                        i = y === g.p ? 9 * e : l.t > gD || n < _D ? Math.PI : (mD + hD * l.t) * e;
                    if (r > 1e-4) {
                        let e = o().crossVectors(l.v, t);
                        e.lengthSq() < 1e-10 && e.set(0, 1, 0), l.v.applyAxisAngle(e.normalize(), Math.min(r, i)).normalize()
                    }
                }
                if (d > 0) {
                    let e = t.aim(f, l.v, d),
                        n = r ? r.ray(f, l.v, e.dist) : null;
                    n === null ? !e.none && e.dist < d && (p = e.point.clone()) : p = f.clone().addScaledVector(l.v, n);
                    let a = p ?? f.clone().addScaledVector(l.v, d);
                    if (g.on) {
                        let e = En.clamp(j.copy(g.p).sub(f).dot(l.v) / Math.max(1e-4, a.distanceTo(f)), 0, 1);
                        if (M.copy(f).lerp(a, e).distanceTo(g.p) < 3.4000000000000004) {
                            I(g.p.clone(), l.v), m[i].set(l.p, 0, 0), _.splice(i, 1);
                            continue
                        }
                    }
                    let o = h.rival;
                    if (!p && o?.present) {
                        j.copy(o.feet).setY(o.feet.y + 1.1);
                        let e = En.clamp(M.copy(j).sub(f).dot(l.v) / d, 0, 1);
                        M.copy(f).lerp(a, e).distanceTo(j) < 1.4 && (p = M.clone())
                    }
                    l.p.copy(p ?? a), l.went += d
                }
                m[i].set(l.p, .32 * (1 + .15 * Math.sin(c.uNow.value * 60)), 1);
                let b = 120 * e;
                for (let e = Math.floor(b) + +(Math.random() < b % 1); e > 0; e--) n.spawn({
                    kind: 1,
                    x: l.p.x - l.v.x * d * Math.random(),
                    y: l.p.y - l.v.y * d * Math.random(),
                    z: l.p.z - l.v.z * d * Math.random(),
                    vx: s(3),
                    vy: s(3),
                    vz: s(3),
                    life: .2 + .2 * Math.random(),
                    size: [.07, .02],
                    colour: Math.random() < .5 ? [1, .2, .1] : [1, .7, .5],
                    drag: 2
                });
                if (Object.assign(P, {
                        x: l.p.x,
                        y: l.p.y,
                        z: l.p.z,
                        r: 8,
                        c: [3, .5, .3],
                        power: Math.max(P.power, .7)
                    }), p || l.went >= dD) {
                    let e = l.p;
                    F(e, .1, .5), T = Math.max(T, .3), E = Math.max(E, .4 + 1.2 * Math.max(0, 1 - e.distanceTo(u) / 40)), a?.(`gojo`, {
                        what: `burst`,
                        p: e.clone()
                    }), r?.blast(e, fD, 2.2), t.digs && e.y < t.ground(e.x, e.z) + 2.5 && t.ground(e.x, e.z) > t.water && (t.dig(e.x, e.z, 3.2, 2), r?.heave?.(e.x, e.z, 3.2, {
                        sods: 8,
                        clods: 18,
                        power: 1
                    }));
                    let c = o().copy(e).addScaledVector(l.v, -1.5);
                    r?.cone(c, l.v, yD, vD, 2.6);
                    let d = h.rival;
                    if (d?.present) {
                        j.copy(d.feet).setY(d.feet.y + 1.1).sub(c);
                        let e = j.length();
                        if (e < 3.5 || e < vD && j.normalize().dot(l.v) > Math.cos(.6)) {
                            let t = 1 - Math.min(1, e / vD);
                            j.copy(l.v).multiplyScalar(20 + 24 * t), j.y = Math.max(j.y, 7 + 6 * t), d.knock(j), d.warded?.(18, `redshot`, .3)
                        }
                    }
                    for (let t = 0; t < 140; t++) {
                        let r = Math.random() * 6.283,
                            i = Math.sqrt(Math.random()) * Math.tan(yD),
                            a = 25 + 35 * Math.random();
                        j.set(Math.cos(r) * i, Math.sin(r) * i, -1).normalize().applyQuaternion(new On().setFromUnitVectors(o(0, 0, -1), l.v)), n.spawn({
                            kind: t % 3 ? 1 : 5,
                            x: e.x,
                            y: e.y,
                            z: e.z,
                            vx: j.x * a,
                            vy: j.y * a,
                            vz: j.z * a,
                            life: .25 + .25 * Math.random(),
                            size: t % 3 ? [.1, .025] : [.03, .03],
                            colour: Math.random() < .6 ? [1, .2, .12] : [1, .75, .6],
                            drag: 2.5,
                            rot: 20
                        })
                    }
                    L(e, fD, (e, t) => e.v.copy(t.normalize()).multiplyScalar(40));
                    for (let t = 0; t < 160; t++) {
                        let t = Math.random() * 6.283,
                            r = Math.acos(2 * Math.random() - 1),
                            i = 8 + 26 * Math.random();
                        n.spawn({
                            kind: 1,
                            x: e.x,
                            y: e.y,
                            z: e.z,
                            vx: Math.sin(r) * Math.cos(t) * i,
                            vy: Math.cos(r) * i,
                            vz: Math.sin(r) * Math.sin(t) * i,
                            life: .3 + .4 * Math.random(),
                            size: [.1, .025],
                            colour: Math.random() < .6 ? [1, .2, .12] : [1, .8, .6],
                            drag: 1.5
                        })
                    }
                    for (let t = 0; t < 8; t++) n.spawn({
                        kind: 2,
                        x: e.x + s(1.5),
                        y: e.y + s(1),
                        z: e.z + s(1.5),
                        vx: s(4),
                        vy: 1 + 2 * Math.random(),
                        vz: s(4),
                        life: 1.5 + Math.random(),
                        size: [1, 4],
                        colour: [.35, .2, .2],
                        alpha: .3,
                        drag: 1
                    });
                    n.spawn({
                        kind: 6,
                        x: e.x,
                        y: e.y,
                        z: e.z,
                        life: .3,
                        size: [1, 9],
                        colour: [1, .3, .2],
                        alpha: .9
                    }), Object.assign(P, {
                        x: e.x,
                        y: e.y,
                        z: e.z,
                        r: 24,
                        c: [3, .6, .4],
                        power: 1
                    }), m[i].set(e, 0, 0), _.splice(i, 1)
                }
            }
            for (let e = _.length; e < m.length; e++) m[e].set(g.p, 0, 0);
            if (g.on) {
                if (g.t += e, g.path) {
                    g.s += wD * e;
                    let t = g.s,
                        n = 0;
                    for (; n < g.path.length - 1; n++) {
                        let e = g.path[n].distanceTo(g.path[n + 1]);
                        if (t <= e) break;
                        t -= e
                    }
                    n >= g.path.length - 1 ? (g.p.copy(g.path[g.path.length - 1]), g.path = null) : g.p.copy(g.path[n]).lerp(g.path[n + 1], t / Math.max(1e-4, g.path[n].distanceTo(g.path[n + 1])))
                }
                let o = g.p,
                    l = g.t / bD,
                    u = Math.min(1, g.t / .25) * (l > .92 ? (1 - l) / .08 : 1);
                if (p.set(o, xD * (.6 + .4 * u) * (1 + .08 * Math.sin(c.uNow.value * 30)), u), e > 0 && r?.orbit(o, N, SD, xD * 1.4, 0, e), e > 0 && (g.digT = (g.digT ?? 0) - e) <= 0) {
                    g.digT = .3;
                    let e = t.ground(o.x, o.z);
                    o.y - e < 6.2 && e > t.water && t.chip?.(o.x + s(1.5), o.z + s(1.5), 2.6, .7, {
                        lip: .05,
                        rays: 0
                    }) && r?.heave?.(o.x, o.z, 3, {
                        sods: 3,
                        clods: 8,
                        power: .5,
                        up: 2.2
                    })
                }
                L(o, CD, (t, n, r) => {
                    t.v.addScaledVector(n.normalize(), -(60 + 140 * (1 - r / CD)) * e), t.v.multiplyScalar(Math.exp(-e * 1.5)), r < 2.8000000000000003 && (t.life = 99)
                });
                let d = h.rival;
                if (d?.present && e > 0) {
                    j.copy(o).sub(d.feet).setY(o.y - d.feet.y - 1);
                    let t = j.length();
                    t < CD && t > 1.2 && d.pull(j.normalize().multiplyScalar(14 * (1 - t / CD) + 3), e), t < 5.2 && d.warded?.(3, `blue`, .5)
                }
                let f = 90 * i;
                for (let e = Math.floor(f) + +(Math.random() < f % 1); e > 0; e--) {
                    let e = Math.random() * 6.283,
                        t = Math.acos(2 * Math.random() - 1),
                        r = 2 + 4 * Math.random(),
                        i = .35,
                        a = Math.sin(t) * Math.cos(e) * r,
                        s = Math.cos(t) * r,
                        c = Math.sin(t) * Math.sin(e) * r;
                    n.spawn({
                        kind: Math.random() < .3 ? 5 : 3,
                        x: o.x + a,
                        y: o.y + s,
                        z: o.z + c,
                        vx: -a / i,
                        vy: -s / i,
                        vz: -c / i,
                        life: i,
                        size: [.06, .02],
                        colour: Math.random() < .5 ? [.3, .6, 1] : [.8, .92, 1],
                        rot: 18
                    })
                }
                if (Math.random() < 6 * i && n.spawn({
                        kind: 6,
                        x: o.x,
                        y: o.y,
                        z: o.z,
                        life: .3,
                        size: [xD * 6, xD * 2],
                        colour: [.2, .45, 1],
                        alpha: .4
                    }), Object.assign(P, {
                        x: o.x,
                        y: o.y,
                        z: o.z,
                        r: 14,
                        c: [.4, .8, 3],
                        power: Math.max(P.power, .9 * u)
                    }), g.t >= bD) {
                    g.on = !1, p.set(o, 0, 0), r?.fling(o, 10), a?.(`gojo`, {
                        what: `shut`
                    });
                    for (let e = 0; e < 60; e++) n.spawn({
                        kind: 3,
                        x: o.x,
                        y: o.y,
                        z: o.z,
                        vx: s(8),
                        vy: s(8),
                        vz: s(8),
                        life: .4,
                        size: [.08, .02],
                        colour: [.4, .7, 1],
                        drag: 2
                    })
                }
            }
        }
    };
    return R

}
