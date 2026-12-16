// ═══ zD —— pmar 修改版原样移植（模块体零修改，依赖经 THREE 注入） ═══
import * as THREE from 'three';

export function createzD({

    scene: e,
    world: t,
    ruin: n,
    fx: r,
    camera: i,
    heard: a
,
    __deps
}) {
    const $ = THREE.Vector3;
    const ys = THREE.ConeGeometry;
    const gl = THREE.MeshStandardMaterial;
    const La = THREE.Mesh;
    const Uu = THREE.InstancedBufferGeometry;
    const Ni = THREE.Float32BufferAttribute;
    const to = THREE.InstancedBufferAttribute;
    const yt = THREE.DynamicDrawUsage;
    const ml = THREE.ShaderMaterial;
    const z = THREE.ByteType;
    const at = THREE.RGBDepthPacking;
    const En = THREE.MathUtils;

    scene: e,
    world: t,
    ruin: n,
    fx: r,
    camera: i,
    heard: a
}) {
    let o = (e = 0, t = 0, n = 0) => new $(e, t, n),
        s = r.rnd,
        c = new ys(RD, LD, 6, 1);
    c.translate(0, LD / 2, 0);
    let l = new gl({
            color: `#7d6c58`,
            roughness: .95,
            flatShading: !0
        }),
        u = Array.from({
            length: 16
        }, () => {
            let t = new La(c, l);
            return t.visible = !1, t.castShadow = !0, e?.add(t), t
        }),
        d = 0,
        f = o(0, 1, 0),
        p = e => {
            e.spike && (e.spike.position.copy(e.head), e.spike.quaternion.setFromUnitVectors(f, e.v), e.spike.visible = !0)
        },
        m = new Uu;
    m.setAttribute(`position`, new Ni([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)), m.setIndex([0, 2, 1, 0, 3, 2]);
    let h = new to(new Float32Array(64), 4),
        g = new to(new Float32Array(48), 3);
    for (let e of [h, g]) e.setUsage(yt);
    m.setAttribute(`aC`, h), m.setAttribute(`aS`, g), m.instanceCount = 16;
    let _ = new ml({
            transparent: !0,
            depthWrite: !1,
            blending: 2,
            side: 2,
            uniforms: {
                uNow: {
                    value: 0
                }
            },
            vertexShader: `
      attribute vec4 aC; attribute vec3 aS; uniform float uNow; varying vec2 vP; varying vec3 vS; varying float vAge;
      void main() {
        // (aC: where, and how big; aS: when it was written, when it broke (or -99), its seed)
        vP = position.xz; vS = aS; vAge = uNow - aS.x;
        float grow = smoothstep(0.0, 0.18, vAge);
        vec3 p = aC.xyz + vec3(position.x, 0.0, position.z) * aC.w * mix(0.4, 1.0, grow);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
            fragmentShader: `
      uniform float uNow; varying vec2 vP; varying vec3 vS; varying float vAge;
      float hash(float x) { return fract(sin(x * 91.7 + vS.z) * 43758.5); }
      void main() {
        if (vS.x < -50.0) discard;
        float r = length(vP), a = atan(vP.y, vP.x);
        if (r > 1.0) discard;
        // rings, an outer band of runes, spokes, a square turned within: drawn in light
        float ring = 1.0 - smoothstep(0.0, 0.025, abs(r - 0.95)) + 1.0 - smoothstep(0.0, 0.02, abs(r - 0.72)) + 1.0 - smoothstep(0.0, 0.02, abs(r - 0.3));
        float slot = floor((a + 3.14159) / 6.28318 * 28.0), u = fract((a + 3.14159) / 6.28318 * 28.0);
        float rune = step(0.78, r) * step(r, 0.9) * step(0.2, u) * step(u, 0.8) * step(0.45, hash(slot)) * (1.0 - step(0.35, abs(fract((r - 0.78) / 0.12 * (1.0 + floor(hash(slot + 9.0) * 3.0))) - 0.5) * 2.0 - 0.6));
        float spoke = (1.0 - smoothstep(0.0, 0.03, abs(fract((a + uNow * 0.3) / 6.28318 * 6.0) - 0.5) * 2.0 * r * 3.0)) * step(0.3, r) * step(r, 0.72);
        vec2 q = mat2(cos(uNow * 0.4), -sin(uNow * 0.4), sin(uNow * 0.4), cos(uNow * 0.4)) * vP;
        float sq = (1.0 - smoothstep(0.0, 0.02, abs(max(abs(q.x), abs(q.y)) - 0.5))) * step(r, 0.72);
        float m = clamp(ring + rune + spoke * 0.6 + sq, 0.0, 1.5);
        float on = smoothstep(0.0, 0.18, vAge);
        // (as its pillar breaks out of it, it flares and goes out)
        float gone = vS.y > -50.0 ? clamp((uNow - vS.y) / 0.6, 0.0, 1.0) : 0.0, flare = vS.y > -50.0 ? exp(-(uNow - vS.y) * 6.0) : 0.0;
        vec3 col = vec3(1.6, 0.9, 0.35) * m * (1.0 + 2.5 * flare) + vec3(0.6, 0.3, 0.1) * (1.0 - r) * 0.25;
        gl_FragColor = vec4(col * on * (1.0 - gone), 1.0);
      }`
        }),
        v = new La(m, _);
    v.frustumCulled = !1, v.renderOrder = 6, e.add(v), g.array.fill(-99), g.needsUpdate = !0;
    let y = {
            rival: null,
            block: null,
            impact: null
        },
        b = [],
        x = [],
        S = `idle`,
        C = 0,
        w = 0,
        T = 0,
        E = 0,
        D = o(),
        O = o(),
        k = o();

    function A(e) {
        h.array.set([e.p.x, e.p.y, e.p.z, DD], e.i * 4), g.array.set([e.born, e.broke, e.seed], e.i * 3), h.needsUpdate = g.needsUpdate = !0
    }

    function j(e, n) {
        let r = t.aim(e, n, 60);
        return r.none || r.dist > 60 ? null : o(r.point.x, Math.max(t.ground(r.point.x, r.point.z), t.water) + .08, r.point.z)
    }
    let M = e => {
        let t = y.rival;
        return t?.present ? e.set(t.feet.x, t.feet.y + 1.1, t.feet.z) : e.copy(D)
    };

    function N(e) {
        e.broke = C, A(e), a?.(`golem`, {
            what: `step`,
            x: e.p.x,
            z: e.p.z
        }), T = Math.max(T, .5), n?.heave(e.p.x, e.p.z, 2.2, {
            sods: 4,
            clods: 10,
            power: .45
        });
        for (let t = 0; t < 30; t++) r.spawn({
            kind: 2,
            x: e.p.x + s(1.6),
            y: e.p.y + .3,
            z: e.p.z + s(1.6),
            vx: s(3),
            vy: 1 + 3 * Math.random(),
            vz: s(3),
            life: 1.2 + Math.random(),
            size: [.6, 2.4],
            colour: [.55, .45, .36],
            alpha: .35,
            drag: 1
        });
        x.push({
            head: e.p.clone().setY(e.p.y - .15),
            v: o(0, 1, 0),
            t: 0,
            since: 0,
            segs: [],
            done: !1,
            broken: -1,
            spike: u[d++ % u.length]
        })
    }

    function P(e) {
        e.done = !0;
        let t = e.head;
        if (a?.(`golem`, {
                what: `slam`,
                x: t.x,
                z: t.z
            }), T = Math.max(T, .9 * Math.max(.3, 1 - t.distanceTo(i.position) / 50)), n?.touches(t, 1.2)) {
            n.blast(t, 2.2, 1.6);
            for (let t of e.segs) n.keep(t.k)
        }
        let c = y.rival;
        c?.present && t.distanceTo(O.set(c.feet.x, c.feet.y + 1.1, c.feet.z)) < 3 && !y.block?.(o().copy(t).addScaledVector(e.v, -3), t) && (k.copy(e.v).multiplyScalar(22), k.y = Math.max(k.y, 8), c.knock(k), c.warded?.(8), y.impact?.(t.clone()));
        for (let n = 0; n < 40; n++) r.spawn({
            kind: 1,
            x: t.x,
            y: t.y,
            z: t.z,
            vx: e.v.x * 6 + s(7),
            vy: 2 + s(6),
            vz: e.v.z * 6 + s(7),
            life: .4 + .4 * Math.random(),
            size: [.08, .02],
            colour: [1, .75, .4],
            grav: -9,
            drag: 1
        });
        for (let e = 0; e < 10; e++) r.spawn({
            kind: 2,
            x: t.x + s(1),
            y: t.y,
            z: t.z + s(1),
            vx: s(3),
            vy: 1 + 2 * Math.random(),
            vz: s(3),
            life: 1.5 + Math.random(),
            size: [.8, 2.6],
            colour: [.55, .47, .4],
            alpha: .35,
            drag: 1
        })
    }
    let F = {
        get phase() {
            return S
        },
        get drawing() {
            return S === `draw`
        },
        get charge() {
            return b.filter(e => e.broke < -50).length / kD
        },
        get shake() {
            return T
        },
        get pillars() {
            return x.map(e => ({
                head: e.head.clone(),
                segs: e.segs.length,
                done: e.done,
                broken: e.broken,
                mid: e.segs.length ? e.head.clone().addScaledVector(e.v, -2.4 * e.segs.length * .5) : null
            }))
        },
        set rival(e) {
            y.rival = e
        },
        set block(e) {
            y.block = e
        },
        set impact(e) {
            y.impact = e
        },
        circleAt(e) {
            let n = o(e.x, Math.max(t.ground(e.x, e.z), t.water) + .08, e.z),
                r = {
                    i: w++ % 16,
                    p: n,
                    born: C,
                    broke: -99,
                    seed: Math.random() * 50,
                    at: 0
                };
            b.push(r), A(r), a?.(`colossus`, {
                what: `write`
            })
        },
        loose() {
            b.filter(e => e.broke < -50 && !e.waiting).forEach((e, t) => {
                e.at = C + t * ID, e.waiting = !0
            })
        },
        hold(e, t, n) {
            if (e && S === `idle` && E <= 0 && (S = `draw`, a?.(`colossus`, {
                    what: `begin`
                })), S !== `draw`) return;
            let i = j(t, n);
            if (i) {
                D.copy(i);
                let e = b.filter(e => e.broke < -50);
                if (e.length < kD && !e.some(e => e.p.distanceTo(i) < OD)) {
                    let e = {
                        i: w++ % 16,
                        p: i,
                        born: C,
                        broke: -99,
                        seed: Math.random() * 50,
                        at: 0
                    };
                    b.push(e), A(e), a?.(`colossus`, {
                        what: `write`
                    });
                    for (let e = 0; e < 16; e++) r.spawn({
                        kind: 3,
                        x: i.x + s(DD),
                        y: i.y + .1,
                        z: i.z + s(DD),
                        vy: .6 + Math.random(),
                        life: .5,
                        size: [.08, .02],
                        colour: [1, .7, .35]
                    })
                }
            }
            e || (S = `idle`, E = .3, b.filter(e => e.broke < -50).forEach((e, t) => {
                e.at = C + t * ID, e.waiting = !0
            }))
        },
        cancel() {
            S === `draw` && F.hold(!1, i.position, i.getWorldDirection(O))
        },
        clear() {
            S = `idle`, b.length = 0, x.length = 0;
            for (let e of u) e.visible = !1;
            g.array.fill(-99), g.needsUpdate = !0
        },
        update(e, i) {
            C += i, _.uniforms.uNow.value = C, T = Math.max(0, T - i * 2.5), E = Math.max(0, E - i);
            for (let e of b) e.waiting && C >= e.at && (e.waiting = !1, N(e));
            for (let e = b.length - 1; e >= 0; e--) b[e].broke > -50 && C - b[e].broke > 1 && (g.array[b[e].i * 3] = -99, g.needsUpdate = !0, b.splice(e, 1));
            for (let i = x.length - 1; i >= 0; i--) {
                let a = x[i];
                if (a.broken < 0) {
                    for (let e = 0; e < a.segs.length; e++)
                        if (!(!a.done && C - (a.smashT ?? -9) < .4 && e >= a.segs.length - 2) && n?.loose(a.segs[e].k)) {
                            a.broken = e;
                            for (let e = 0; e < a.segs.length; e++) n.drop(a.segs[e].k);
                            if (a.spike) {
                                a.spike.visible = !1;
                                for (let e = 0; e < 14; e++) r.spawn({
                                    kind: 2,
                                    x: a.head.x + s(1),
                                    y: a.head.y + s(1),
                                    z: a.head.z + s(1),
                                    vx: s(3),
                                    vy: s(3),
                                    vz: s(3),
                                    life: 1.2,
                                    size: [.6, 2],
                                    colour: [.5, .43, .36],
                                    alpha: .35,
                                    drag: 1
                                })
                            }
                            break
                        }
                }
                if (a.broken >= 0) {
                    x.splice(i, 1);
                    continue
                }
                if (a.done || e <= 0) continue;
                a.t += e;
                let c = M(O),
                    l = k.copy(c).sub(a.head),
                    u = l.length();
                if (l.normalize(), a.t > .12) {
                    let t = Math.acos(En.clamp(a.v.dot(l), -1, 1)),
                        n = (jD + MD * a.t) * e * (u < 6 ? 3 : 1);
                    if (t > 1e-4) {
                        let e = o().crossVectors(a.v, l);
                        e.lengthSq() < 1e-10 && e.set(1, 0, 0), a.v.applyAxisAngle(e.normalize(), Math.min(t, n)).normalize()
                    }
                }
                let d = Math.min(AD * e, u);
                a.head.addScaledVector(a.v, d);
                let f = Math.max(t.ground(a.head.x, a.head.z), t.water) + .4;
                if (a.head.y < f && a.t > .3 && (a.head.y = f, a.v.y < 0 && (a.v.y = 0, a.v.normalize())), n?.touches(a.head, 1.2)) {
                    a.smashT = C, n.blast(a.head, 2.6, 1.6);
                    for (let e of a.segs) n.keep(e.k)
                }
                for (a.since += d; a.since >= ND && a.segs.length < PD;) {
                    a.since -= ND;
                    let e = a.head.clone().addScaledVector(a.v, -a.since).clone().addScaledVector(a.v, -2.4 / 2),
                        t = n ? n.rock(e, a.v, a.segs.length > 0) : -1;
                    t >= 0 && a.segs.push({
                        k: t
                    }), Math.random() < .5 && r.spawn({
                        kind: 2,
                        x: e.x + s(.5),
                        y: e.y,
                        z: e.z + s(.5),
                        vx: s(1),
                        vy: .5,
                        vz: s(1),
                        life: 1,
                        size: [.4, 1.4],
                        colour: [.55, .47, .4],
                        alpha: .25,
                        drag: 1
                    })
                }
                for (let e = 0; e < 3; e++) r.spawn({
                    kind: 1,
                    x: a.head.x + s(.5),
                    y: a.head.y + s(.5),
                    z: a.head.z + s(.5),
                    vx: s(3),
                    vy: s(3),
                    vz: s(3),
                    life: .3,
                    size: [.06, .02],
                    colour: [1, .7, .35],
                    grav: -6,
                    drag: 1
                });
                p(a), (u <= FD || a.segs.length >= PD) && P(a)
            }
        }
    };
    return F
}
