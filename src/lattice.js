// ═══ qk —— pmar 修改版原样移植 ═══
import * as THREE from 'three';
const ml = THREE.ShaderMaterial;
const La = THREE.Mesh;
const Uu = THREE.InstancedBufferGeometry;
const Ni = THREE.Float32BufferAttribute;
const to = THREE.InstancedBufferAttribute;

const Hk = 10,
    Uk = 17,
    Wk = 60,
    Gk = 90,
    Kk = .45;

export function createLattice({

    scene: e,
    world: t,
    ruin: n,
    fx: r,
    heard: i

}) {

    let a = (e = 0, t = 0, n = 0) => new THREE.Vector3(e, t, n),
        o = r.rnd,
        s = new Uu;
    s.setAttribute(`position`, new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)), s.setIndex([0, 1, 2, 0, 2, 3]);
    let c = new THREE.InstancedBufferAttribute(new Float32Array(816), 3),
        l = new THREE.InstancedBufferAttribute(new Float32Array(816), 3),
        u = new THREE.InstancedBufferAttribute(new Float32Array(544), 2);
    for (let e of [c, l, u]) e.setUsage(THREE.DynamicDrawUsage);
    s.setAttribute(`aA`, c), s.setAttribute(`aB`, l), s.setAttribute(`aO`, u), s.instanceCount = 272;
    let d = new THREE.Mesh(s, new THREE.ShaderMaterial({
        transparent: !0,
        depthWrite: !1,
        blending: 2,
        side: 2,
        vertexShader: `
      attribute vec3 aA; attribute vec3 aB; attribute vec2 aO; varying float vY; varying float vOn; varying float vX; varying float vRed;
      void main() {
        vec3 p = mix(aA, aB, position.x);
        vec3 across = normalize(cross(aB - aA + 1e-4, cameraPosition - p));
        float w = 0.025 + 0.0025 * distance(cameraPosition, p);
        p += across * position.y * w * 2.5 * aO.x;
        vY = position.y; vOn = aO.x; vX = position.x; vRed = aO.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
        fragmentShader: `
      varying float vY; varying float vOn; varying float vX; varying float vRed;
      void main() {
        float k = 1.0 - abs(vY); if (vOn <= 0.0 || k <= 0.0) discard;
        float ends = smoothstep(0.0, 0.06, vX) * smoothstep(1.0, 0.94, vX);
        vec3 glow = mix(vec3(1.4, 1.0, 0.45), vec3(1.6, 0.12, 0.08), vRed);
        gl_FragColor = vec4((glow * k * k + vec3(3.4, 3.2, 3.0) * pow(k, 9.0)) * ends * vOn, 1.0);
      }`
    }));
    d.frustumCulled = !1, d.renderOrder = 12, e.add(d);
    let f = [],
        p = 0,
        m = 0,
        h = a(),
        g = a(),
        _ = a(),
        v = a();

    function y(e, t, n) {
        let r = h.copy(e.o).addScaledVector(e.d, t),
            i = Hk / 2,
            o = 0;
        for (let t = 0; t < Uk; t++) {
            let s = (t / 16 - .5) * Hk;
            n[o++] = [a().copy(r).addScaledVector(e.u, s).addScaledVector(e.r, -5), a().copy(r).addScaledVector(e.u, s).addScaledVector(e.r, i)], n[o++] = [a().copy(r).addScaledVector(e.r, s).addScaledVector(e.u, -5), a().copy(r).addScaledVector(e.r, s).addScaledVector(e.u, i)]
        }
        return n
    }
    return {
        get shake() {
            return m
        },
        get count() {
            return f.length
        },
        within(e, t, n, r = .9) {
            let i = h.copy(e).sub(t);
            return Math.abs(i.dot(n.d)) < r && Math.abs(i.dot(n.r)) < Hk / 2 && Math.abs(i.dot(n.u)) < Hk / 2
        },
        fire(e, t, n, {
            red: r = !1,
            owner: o = `them`,
            passed: s = null
        } = {}) {
            let c = t.clone().normalize(),
                l = a().crossVectors(c, n).normalize(),
                u = a().crossVectors(l, c).normalize(),
                d = (Math.random() - .5) * .6;
            l.applyAxisAngle(c, d), u.applyAxisAngle(c, d);
            let h = p;
            p = (p + 34) % 272, f.push({
                o: e.clone().addScaledVector(c, 1.2).addScaledVector(u, Hk / 2 - 1.5),
                d: c,
                r: l,
                u,
                s: 0,
                base: h,
                red: +!!r,
                owner: o,
                passed: s,
                gashAt: 0,
                gone: !1
            }), i?.(`cleave`, {
                what: `release`,
                span: .5
            }), i?.(`grid`, {
                what: `fire`
            }), m = Math.max(m, .25)
        },
        clear() {
            f.length = 0, u.array.fill(0), u.needsUpdate = !0
        },
        cancel() { this.clear() },
        update(e) {
            m = Math.max(0, m - e * 3);
            let i = [];
            for (let a = f.length - 1; a >= 0; a--) {
                let s = f[a],
                    d = s.s;
                s.s = Math.min(Gk, s.s + Wk * e);
                let p = Math.max(1, Math.ceil((s.s - d) / .9)),
                    m = 0;
                for (let e = 1; e <= p; e++) {
                    let r = d + (s.s - d) * e / p;
                    y(s, r, i), n?.lattice(g.copy(s.o).addScaledVector(s.d, r), s.d, s.r, s.u, Hk / 2, Kk + (s.s - d) / p / 2, Hk / 16, 4);
                    let a = i[0],
                        o = _.copy(a[0]).lerp(a[1], .5),
                        c = t.ground(o.x, o.z),
                        l = i[32],
                        u = v.copy(l[0]).lerp(l[1], .5);
                    u.y < t.ground(u.x, u.z) && m++, t.digs && o.y < c + .25 && r - s.gashAt > 3 && c > t.water && (s.gashAt = r, t.gash([
                        [a[0].x, a[0].z],
                        [a[1].x, a[1].z]
                    ], .2, .35, {
                        lip: .05,
                        small: 2
                    })), s.passed?.(g.copy(s.o).addScaledVector(s.d, r), s)
                }
                for (let e = 0; e < i.length; e++) {
                    let t = s.base + e,
                        [n, a] = i[e],
                        d = 1 - Math.max(0, (s.s - Gk * .85) / (Gk * .15));
                    c.array.set([n.x, n.y, n.z], t * 3), l.array.set([a.x, a.y, a.z], t * 3), u.array.set([d, s.red], t * 2), Math.random() < .06 && (g.copy(n).lerp(a, Math.random()), r.spawn({
                        kind: 1,
                        x: g.x,
                        y: g.y,
                        z: g.z,
                        vx: s.d.x * 20 + o(3),
                        vy: o(3),
                        vz: s.d.z * 20 + o(3),
                        life: .2,
                        size: [.06, .015],
                        colour: s.red ? [1, .25, .15] : [1, .9, .6],
                        drag: 2
                    }))
                }
                if (c.needsUpdate = l.needsUpdate = u.needsUpdate = !0, s.s >= Gk || m >= p) {
                    for (let e = 0; e < 34; e++) u.array[(s.base + e) * 2] = 0;
                    u.needsUpdate = !0, f.splice(a, 1)
                }
            }
        }
    }

}
